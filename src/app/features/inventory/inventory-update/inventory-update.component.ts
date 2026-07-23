import {
  Component, OnInit, OnDestroy,
  signal, computed, inject
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { Subject, takeUntil } from 'rxjs';
import { DashboardService }       from '../../../core/services/dashboard.service';
import { InventoryUpdateService } from '../../../core/services/inventory-update.service';
import { PageTitleService }       from '../../../core/services/page-title.service';
import { Posicion }               from '../../../core/models/dashboard.model';
import {
  PositionInventoryItem,
  UpdateInventoryRequest,
  DeleteInventoryRequest
} from '../../../core/models/inventory-update.model';

interface ParsedPos { rack: string; nivel: number; pos: number; raw: Posicion; }
interface RackGroup  { name: string; niveles: Map<number, ParsedPos[]>; nivelNums: number[]; }

@Component({
  selector: 'app-inventory-update',
  standalone: true,
  imports: [ReactiveFormsModule, DatePipe],
  templateUrl: './inventory-update.component.html'
})
export class InventoryUpdateComponent implements OnInit, OnDestroy {
  private dashSvc  = inject(DashboardService);
  private invSvc   = inject(InventoryUpdateService);
  private titleSvc = inject(PageTitleService);
  private fb       = inject(FormBuilder);
  private destroy$ = new Subject<void>();

  positions   = signal<Posicion[]>([]);
  loadingMap  = signal(true);
  selectedPos = signal<Posicion | null>(null);

  posItems     = signal<PositionInventoryItem[]>([]);
  loadingItems = signal(false);

  updateItem = signal<PositionInventoryItem | null>(null);
  deleteItem = signal<PositionInventoryItem | null>(null);
  submitting = signal(false);

  actionResult = signal<{ ok: boolean; msg: string } | null>(null);
  private resultTimer?: ReturnType<typeof setTimeout>;

  updateForm = this.fb.group({
    lote:              ['', Validators.required],
    cantidad:          [0,  [Validators.required, Validators.min(0.001)]],
    fecha_vencimiento: ['', Validators.required],
    motivo:            ['', Validators.required]
  });

  deleteForm = this.fb.group({
    motivo: ['', Validators.required]
  });

  racks = computed<RackGroup[]>(() => {
    const map = new Map<string, ParsedPos[]>();
    this.positions().forEach(p => {
      const parts = (p.cod_posicion ?? '').split('-');
      if (parts.length < 3) return;
      const rack  = parts[0];
      const nivel = parseInt(parts[1].substring(1), 10);
      const pos   = parseInt(parts[2].substring(1), 10);
      if (!map.has(rack)) map.set(rack, []);
      map.get(rack)!.push({ rack, nivel, pos, raw: p });
    });
    const groups: RackGroup[] = [];
    map.forEach((arr, name) => {
      const nivelNums = [...new Set(arr.map(p => p.nivel))].sort((a, b) => a - b);
      const niveles   = new Map<number, ParsedPos[]>();
      nivelNums.forEach(n =>
        niveles.set(n, arr.filter(p => p.nivel === n).sort((a, b) => a.pos - b.pos))
      );
      groups.push({ name, niveles, nivelNums });
    });
    return groups.sort((a, b) => a.name.localeCompare(b.name));
  });

  legends = [
    { label: 'Libre',        bg: '#E8F5E9', border: '1px solid #A5D6A7' },
    { label: 'Ocupado',      bg: '#0D2B6E' },
    { label: 'Vencido',      bg: '#E63946' },
    { label: 'Crítico',      bg: '#F97316' },
    { label: 'Leve',         bg: '#F5B800' },
    { label: 'Seleccionado', bg: '#2EC4C4', border: '2px solid #0A8F8F' }
  ];

  ngOnInit() {
    this.titleSvc.set('Ajuste de Inventario', 'Actualiza o elimina productos en posiciones');
    this.dashSvc.getAllPositions().subscribe({
      next: d  => { this.positions.set(d); this.loadingMap.set(false); },
      error: () =>   this.loadingMap.set(false)
    });
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
    clearTimeout(this.resultTimer);
  }

  selectPos(p: ParsedPos) {
    if (this.selectedPos()?.posicion_id === p.raw.posicion_id) return;
    this.selectedPos.set(p.raw);
    this.posItems.set([]);
    this.loadingItems.set(true);
    this.actionResult.set(null);

    this.invSvc.getPositionInventory(p.raw.posicion_id).subscribe({
      next:  items => { this.posItems.set(items); this.loadingItems.set(false); },
      error: ()    => { this.posItems.set([]);    this.loadingItems.set(false); }
    });
  }

  clearSelection() { this.selectedPos.set(null); this.posItems.set([]); }

  posClass(p: ParsedPos): string {
    const base     = 'w-3.5 h-3.5 rounded-sm cursor-pointer transition-all duration-150 relative flex-shrink-0';
    const selected = this.selectedPos()?.posicion_id === p.raw.posicion_id;

    let color: string;
    if (p.raw.posicion_estado === 'disponible') {
      color = 'bg-emerald-100 border border-emerald-200';
    } else {
      switch (p.raw.estado_alerta) {
        case 'vencido': color = 'bg-[#E63946]'; break;
        case 'critico': color = 'bg-orange-500'; break;
        case 'leve':    color = 'bg-[#F5B800]'; break;
        default:        color = 'bg-[#0D2B6E]'; break;
      }
    }

    if (selected) return `${base} ${color} ring-2 ring-[#2EC4C4] ring-offset-1 scale-125 z-10 shadow-sm`;
    return `${base} ${color} hover:scale-125 hover:z-10`;
  }

  openUpdate(item: PositionInventoryItem) {
    this.updateItem.set(item);
    this.updateForm.reset({
      lote:              item.lote,
      cantidad:          item.cantidad,
      fecha_vencimiento: item.fecha_vencimiento ? item.fecha_vencimiento.split('T')[0] : '',
      motivo:            ''
    });
  }

  closeUpdate() { this.updateItem.set(null); this.updateForm.reset(); }

  submitUpdate() {
    if (this.updateForm.invalid) { this.updateForm.markAllAsTouched(); return; }
    const item = this.updateItem()!;
    this.submitting.set(true);

    const body: UpdateInventoryRequest = {
      id_inventario:     item.id,
      id_item:           item.id_item,
      lote:              this.updateForm.value.lote!,
      cantidad:          +this.updateForm.value.cantidad!,
      // Es una fecha calendario, no un instante: agregar UTC puede moverla al dia anterior.
      fecha_vencimiento: this.updateForm.value.fecha_vencimiento!,
      motivo:            this.updateForm.value.motivo!
    };

    this.invSvc.updatePositionInventory(body).subscribe({
      next: res => {
        this.submitting.set(false);
        this.closeUpdate();
        this.toast(true, res.message);
        this.reloadAll();
      },
      error: err => {
        this.submitting.set(false);
        this.toast(false, err.error?.message || 'Error al actualizar el inventario');
      }
    });
  }

  openDelete(item: PositionInventoryItem) {
    this.deleteItem.set(item);
    this.deleteForm.reset();
  }

  closeDelete() { this.deleteItem.set(null); this.deleteForm.reset(); }

  submitDelete() {
    if (this.deleteForm.invalid) { this.deleteForm.markAllAsTouched(); return; }
    const item = this.deleteItem()!;
    this.submitting.set(true);

    const body: DeleteInventoryRequest = {
      id_inventario: item.id,
      motivo:        this.deleteForm.value.motivo!
    };

    this.invSvc.deletePositionInventory(body).subscribe({
      next: res => {
        this.submitting.set(false);
        this.closeDelete();
        this.toast(true, res.message);
        this.reloadAll();
      },
      error: err => {
        this.submitting.set(false);
        this.toast(false, err.error?.message || 'Error al eliminar el item');
      }
    });
  }

  private reloadAll() {
    const currentId = this.selectedPos()?.posicion_id;

    // 1. Recargar mapa completo
    this.dashSvc.getAllPositions().subscribe({
      next: positions => {
        this.positions.set(positions);
        // Restaurar la posición seleccionada con datos frescos
        if (currentId) {
          const updated = positions.find(p => p.posicion_id === currentId) ?? null;
          this.selectedPos.set(updated);
        }
      }
    });

    // 2. Recargar items del panel derecho
    if (currentId) {
      this.loadingItems.set(true);
      this.invSvc.getPositionInventory(currentId).subscribe({
        next:  items => { this.posItems.set(items); this.loadingItems.set(false); },
        error: ()    =>   this.loadingItems.set(false)
      });
    }
  }

  private toast(ok: boolean, msg: string) {
    clearTimeout(this.resultTimer);
    this.actionResult.set({ ok, msg });
    this.resultTimer = setTimeout(() => this.actionResult.set(null), 5000);
  }

  estadoBadge(estado: string): string {
    if (estado === 'ocupado')    return 'bg-[#0D2B6E] text-white';
    if (estado === 'disponible') return 'bg-emerald-100 text-emerald-700';
    return 'bg-gray-100 text-gray-500';
  }
}
