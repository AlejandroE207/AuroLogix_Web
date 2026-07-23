import {
  Component, OnInit, OnDestroy,
  signal, computed, inject
} from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Subject, debounceTime, distinctUntilChanged, switchMap, takeUntil, of, combineLatest } from 'rxjs';
import { DashboardService } from '../../../core/services/dashboard.service';
import { PageTitleService } from '../../../core/services/page-title.service';
import { Posicion, AlertaEstado } from '../../../core/models/dashboard.model';

interface ParsedPos {
  rack: string;
  piso: number | null;
  nivel: number;
  pos: number;
  raw: Posicion;
}

interface PositionGroup extends ParsedPos {
  items: Posicion[];
  count: number;
}

interface RackGroup { name: string; niveles: Map<number, PositionGroup[]>; nivelNums: number[]; }

@Component({
  selector: 'app-warehouse-map',
  standalone: true,
  imports: [DatePipe, DecimalPipe, ReactiveFormsModule],
  templateUrl: './warehouse-map.component.html'
})
export class WarehouseMapComponent implements OnInit, OnDestroy {
  private dashSvc  = inject(DashboardService);
  private titleSvc = inject(PageTitleService);
  private fb       = inject(FormBuilder);
  private destroy$ = new Subject<void>();

  // ── Estado general del mapa ───────────────────────────────────────────────
  positions = signal<Posicion[]>([]);
  loading   = signal(true);
  selected  = signal<PositionGroup | null>(null);

  // ── Estado de búsqueda ───────────────────────────────────────────────────
  searching      = signal(false);
  hasSearched    = signal(false);         // true después del primer intento
  searchResults  = signal<Posicion[]>([]); // posiciones devueltas por el endpoint
  searchCount    = computed(() => this.searchResults().length);

  /** Ubicaciones resaltadas — Set para lookup O(1) */
  highlightedCodes = computed(() =>
    new Set(this.searchResults().map(p => p.cod_posicion))
  );

  /** Hay una búsqueda activa (se ejecutó al menos una vez con texto) */
  searchActive = computed(() => this.hasSearched());

  searchForm = this.fb.group({
    item: [''],
    lote: ['']
  });

  // Subject que dispara cada vez que cambia item o lote
  private searchTrigger$ = new Subject<{ item: string; lote: string }>();

  // ── Estructura del mapa ──────────────────────────────────────────────────
  racks = computed<RackGroup[]>(() => {
    const grouped = new Map<string, Posicion[]>();
    this.positions().forEach(p => {
      const key = p.cod_posicion ?? '';
      if (!key) return;
      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key)!.push(p);
    });

    const map = new Map<string, PositionGroup[]>();
    grouped.forEach((items, code) => {
      const parsed = this.parsePositionCode(code, items[0]);
      if (!map.has(parsed.rack)) map.set(parsed.rack, []);
      map.get(parsed.rack)!.push({ ...parsed, items, count: items.length });
    });

    const groups: RackGroup[] = [];
    map.forEach((arr, name) => {
      const nivelNums = [...new Set(arr.map(p => p.nivel))].sort((a, b) => a - b);
      const niveles   = new Map<number, PositionGroup[]>();
      nivelNums.forEach(n =>
        niveles.set(
          n,
          arr
            .filter(p => p.nivel === n)
            .sort((a, b) => a.piso === b.piso ? a.pos - b.pos : (a.piso ?? 0) - (b.piso ?? 0))
        )
      );
      groups.push({ name, niveles, nivelNums });
    });
    return groups.sort((a, b) => a.name.localeCompare(b.name));
  });

  summary = computed(() => {
    const all = this.positions();
    const unique = new Map<string, Posicion>();
    all.forEach(p => {
      const key = p.cod_posicion ?? `id:${p.posicion_id}`;
      if (!unique.has(key)) unique.set(key, p);
    });
    const values = [...unique.values()];
    return {
      total:       values.length,
      ocupadas:    values.filter(p => p.posicion_estado === 'ocupado').length,
      disponibles: values.filter(p => p.posicion_estado === 'disponible').length,
      alertas:     values.filter(p => p.estado_alerta).length
    };
  });

  ocupPct = computed(() => {
    const s = this.summary();
    return s.total ? ((s.ocupadas / s.total) * 100).toFixed(1) : '0.0';
  });

  legends = [
    { label: 'Libre',      bg: '#E8F5E9', border: '1px solid #A5D6A7' },
    { label: 'Ocupado',    bg: '#0D2B6E' },
    { label: 'Deshabilitado',  bg: '#9E9E9E' },
    { label: 'Vencido',    bg: '#E63946' },
    { label: 'Crítico',    bg: '#F97316' },
    { label: 'Leve',       bg: '#F5B800' },
    { label: 'Resaltado',  bg: '#2EC4C4', border: '2px solid #0a8f8f', searchOnly: true }
  ];

  // ── Lifecycle ────────────────────────────────────────────────────────────
  ngOnInit() {
    this.titleSvc.set('Mapa de Bodega', 'Vista en planta — todas las posiciones');

    // Carga inicial de todas las posiciones
    this.dashSvc.getAllPositions().subscribe({
      next: d => { this.positions.set(d); this.loading.set(false); },
      error: () => this.loading.set(false)
    });

    // Pipeline de búsqueda: debounce → llamada al API
    this.searchTrigger$.pipe(
      debounceTime(350),
      distinctUntilChanged((a, b) => a.item === b.item && a.lote === b.lote),
      switchMap(({ item, lote }) => {
        // Si ambos vacíos → limpiar sin llamar al API
        if (!item.trim() && !lote.trim()) {
          return of(null);
        }
        this.searching.set(true);
        return this.dashSvc.getPositionsByItem(item, lote);
      }),
      takeUntil(this.destroy$)
    ).subscribe({
      next: data => {
        if (data === null) {
          // Reset búsqueda
          this.searchResults.set([]);
          this.hasSearched.set(false);
        } else {
          this.searchResults.set(data);
          this.hasSearched.set(true);
        }
        this.searching.set(false);
      },
      error: () => {
        this.searching.set(false);
        this.hasSearched.set(true);
        this.searchResults.set([]);
      }
    });

    // Escuchar cambios en el formulario
    this.searchForm.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(v => {
        this.searchTrigger$.next({
          item: v.item ?? '',
          lote: v.lote ?? ''
        });
      });
  }

  ngOnDestroy() { this.destroy$.next(); this.destroy$.complete(); }

  // ── Métodos de búsqueda ──────────────────────────────────────────────────
  clearSearch() {
    this.searchForm.reset({ item: '', lote: '' }, { emitEvent: false });
    this.searchResults.set([]);
    this.hasSearched.set(false);
  }

  parsePositionCode(code: string, fallback: Posicion): ParsedPos {
    const parts = (code ?? '').split('-').filter(Boolean);
    const rack = parts[0] ?? code ?? 'R?';
    const floorToken = parts.length > 3 ? parts[1] : null;
    const nivelToken = parts.length > 3 ? parts[2] : parts[1];
    const posToken = parts.length > 3 ? parts[parts.length - 1] : parts[2];

    const parseNumber = (value?: string | null): number => {
      const match = value?.match(/\d+/);
      return match ? parseInt(match[0], 10) : 0;
    };

    return {
      rack,
      piso: floorToken ? parseNumber(floorToken) : (fallback.bodega ?? null),
      nivel: parseNumber(nivelToken),
      pos: parseNumber(posToken),
      raw: fallback
    };
  }

  // ── Clases de posición con lógica de resaltado ───────────────────────────
  posClass(p: PositionGroup): string {
    const base   = 'w-3.5 h-3.5 rounded-sm cursor-pointer transition-all duration-150 relative';
    const active = this.searchActive();
    const highlighted = active && this.highlightedCodes().has(p.raw.cod_posicion);
    const dimmed      = active && !highlighted;

    const isBlocked = p.raw.posicion_estado === 'deshabilitado' || p.raw.estado === 3;

    // Color base según estado del inventario
    let color: string;
    if (isBlocked) {
      color = 'bg-[#9E9E9E] border border-[#B91C1C]';
    } else if (p.raw.posicion_estado === 'disponible') {
      color = 'bg-emerald-100 border border-emerald-200';
    } else {
      switch (p.raw.estado_alerta) {
        case 'vencido': color = 'bg-[#E63946]'; break;
        case 'critico': color = 'bg-orange-500'; break;
        case 'leve':    color = 'bg-[#F5B800]'; break;
        default:        color = 'bg-[#0D2B6E]'; break;
      }
    }

    if (highlighted) {
      // Resaltado: teal vibrante con ring y ligera escala
      return `${base} bg-[#2EC4C4] ring-2 ring-[#0a8f8f] ring-offset-1 scale-110 z-10 shadow-md`;
    }
    if (dimmed) {
      // No coincide con búsqueda: muy apagado
      return `${base} ${color} opacity-15`;
    }
    // Sin búsqueda activa: comportamiento normal con hover
    return `${base} ${color} hover:scale-125 hover:z-10`;
  }

  // ── Selección de posición ────────────────────────────────────────────────
  selectPos(p: PositionGroup) { this.selected.set(p); }
  clearSel()              { this.selected.set(null);  }


  /** Cuenta cuántas posiciones de un rack coinciden con la búsqueda actual */
  countRackHits(rack: RackGroup): number {
    const codes = this.highlightedCodes();
    let count = 0;
    rack.nivelNums.forEach(n => {
      rack.niveles.get(n)?.forEach(p => {
        if (codes.has(p.raw.cod_posicion)) count++;
      });
    });
    return count;
  }

  positionTitle(p: PositionGroup): string {
    const floor = p.piso !== null ? `Piso ${p.piso}` : 'Piso N/D';
    const itemText = p.count === 1 ? '1 ítem asignado' : `${p.count} ítems asignados`;
    return `${p.raw.cod_posicion} • ${floor} • ${itemText}`;
  }

  alertBadge(e: AlertaEstado): string {
    const m: Record<string, string> = {
      vencido: 'bg-red-100 text-red-700',
      critico: 'bg-orange-100 text-orange-700',
      leve:    'bg-yellow-100 text-yellow-700'
    };
    return m[e ?? ''] ?? 'bg-emerald-100 text-emerald-700';
  }

  alertLabel(e: AlertaEstado): string {
    const m: Record<string, string> = { vencido: 'Vencido', critico: 'Crítico', leve: 'Leve' };
    return m[e ?? ''] ?? 'Normal';
  }
}
