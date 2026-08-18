import { Component, OnInit, OnDestroy, signal, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { Subject, takeUntil } from 'rxjs';
import { InventoryUpdateService } from '../../../core/services/inventory-update.service';
import { PageTitleService }       from '../../../core/services/page-title.service';
import { AdjustmentRecord, AdjustmentHistoryFilters } from '../../../core/models/inventory-update.model';

const PAGE_SIZE = 50;

@Component({
  selector: 'app-adjustment-history',
  standalone: true,
  imports: [ReactiveFormsModule, DatePipe],
  templateUrl: './adjustment-history.component.html'
})
export class AdjustmentHistoryComponent implements OnInit, OnDestroy {
  private invSvc   = inject(InventoryUpdateService);
  private titleSvc = inject(PageTitleService);
  private fb       = inject(FormBuilder);
  private destroy$ = new Subject<void>();

  records  = signal<AdjustmentRecord[]>([]);
  loading  = signal(false);
  hasNext  = signal(false);
  page     = signal(0);
  pageSize = PAGE_SIZE;
  total    = signal(0);

  filterForm = this.fb.group({
    cod_posicion: [''],
    item:         [''],
    desde_fecha:  [''],
    hasta_fecha:  ['']
  });

  ngOnInit() {
    this.titleSvc.set('Historial de Ajustes', 'Registro de modificaciones y eliminaciones de inventario');
    this.load();
  }

  ngOnDestroy() { this.destroy$.next(); this.destroy$.complete(); }

  private buildFilters(limite: number, offset = 0): AdjustmentHistoryFilters {
  const v = this.filterForm.value;
  return {
    cod_posicion: v.cod_posicion?.trim() || undefined,
    item:         v.item?.trim()         || undefined,
    desde_fecha:  v.desde_fecha          || undefined,
    hasta_fecha:  v.hasta_fecha          || undefined,
    limite, offset
  };
}

  load() {
    this.loading.set(true);
    this.invSvc.getAdjustmentHistory(
      this.buildFilters(this.pageSize + 1, this.page() * this.pageSize)
    ).pipe(takeUntil(this.destroy$)).subscribe({
      next: res => {
        const data = res.data ?? [];
        this.hasNext.set(data.length > this.pageSize);
        this.records.set(data.slice(0, this.pageSize));
        this.loading.set(false);
      },
      error: () => this.loading.set(false)
    });
  }

  search()   { this.page.set(0); this.load(); }
  onClear()  { this.filterForm.reset(); this.page.set(0); this.load(); }
  nextPage() { if (this.hasNext())  { this.page.update(p => p + 1); this.load(); } }
  prevPage() { if (this.page() > 0) { this.page.update(p => p - 1); this.load(); } }

  // ── Helpers de UI ──────────────────────────────────────────────────────────
  tipoBadge(tipo: string): string {
    switch (tipo) {
      case 'MODIFICACION': return 'bg-blue-50 text-blue-700 border border-blue-200';
      case 'ELIMINACION':  return 'bg-red-50 text-[#E63946] border border-red-200';
      default:             return 'bg-gray-100 text-gray-500 border border-gray-200';
    }
  }

  tipoLabel(tipo: string): string {
    switch (tipo) {
      case 'MODIFICACION': return '✏ Modificación';
      case 'ELIMINACION':  return '🗑 Eliminación';
      case 'Inventario_Ciclico': return '📦 Inventario Cíclico';
      default:             return tipo;
    }
  }

  changed(a: any, b: any): boolean { return String(a) !== String(b) && b !== null; }

  fmtDate(iso: string | null): string {
    if (!iso) return '—';
    return new Date(iso).toLocaleDateString('es-CO', { day:'2-digit', month:'2-digit', year:'numeric' });
  }
}
