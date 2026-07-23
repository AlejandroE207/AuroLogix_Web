import { Component, OnInit, signal, computed, inject } from '@angular/core';
import { PickingService }      from '../../../core/services/picking.service';
import { PageTitleService }    from '../../../core/services/page-title.service';
import { PickingOrden, EstadoOrden, TipoOrdenSalida } from '../../../core/models/picking.model';

type FilterEstado = 'todos' | 1 | 2 | 3;
type FilterTipo = 'todos' | TipoOrdenSalida;

@Component({
  selector: 'app-picking-orders',
  standalone: true,
  imports: [],
  templateUrl: './picking-orders.component.html'
})
export class PickingOrdersComponent implements OnInit {
  private pickingSvc = inject(PickingService);
  private titleSvc   = inject(PageTitleService);

  orders        = signal<PickingOrden[]>([]);
  loading       = signal(true);
  filterEstado  = signal<FilterEstado>('todos');
  filterTipo    = signal<FilterTipo>('todos');
  expandedIds   = signal<Set<number>>(new Set());

  filteredOrders = computed(() => {
    const estado = this.filterEstado();
    const tipo = this.filterTipo();

    return this.orders().filter(order => {
      const matchesEstado = estado === 'todos' || order.estado === estado;
      const matchesTipo = tipo === 'todos' || order.tipo === tipo;
      return matchesEstado && matchesTipo;
    });
  });

  // Contadores por estado
  counts = computed(() => ({
    todos:   this.orders().length,
    pending: this.orders().filter(o => o.estado === 1).length,
    process: this.orders().filter(o => o.estado === 2).length,
    done:    this.orders().filter(o => o.estado === 3).length
  }));

  ngOnInit() {
    this.titleSvc.set('Órdenes de Picking', 'Listado de órdenes de salida');
    this.pickingSvc.listOrders().subscribe({
      next:  data => { this.orders.set(data); this.loading.set(false); },
      error: ()   => this.loading.set(false)
    });
  }

  setFilter(f: FilterEstado) { this.filterEstado.set(f); }

  setTipoFilter(t: FilterTipo) { this.filterTipo.set(t); }

  private isTipoOrdenSalida(tipo: FilterTipo): tipo is TipoOrdenSalida {
    return tipo !== 'todos';
  }

  toggleExpand(id: number) {
    this.expandedIds.update(set => {
      const next = new Set(set);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  isExpanded(id: number): boolean {
    return this.expandedIds().has(id);
  }

  // ── Utilidades de estado ─────────────────────────────────────────────────
  estadoLabel(e: EstadoOrden): string {
    return { 1: 'Pendiente', 2: 'En Proceso', 3: 'Completado' }[e] ?? 'Desconocido';
  }

  estadoBadge(e: EstadoOrden): string {
    const m: Record<number, string> = {
      1: 'bg-[#F5B800]/15 text-[#7A5C00] border border-[#F5B800]/40',
      2: 'bg-blue-50 text-blue-700 border border-blue-200',
      3: 'bg-emerald-50 text-emerald-700 border border-emerald-200'
    };
    return m[e] ?? 'bg-gray-100 text-gray-500';
  }

  estadoDot(e: EstadoOrden): string {
    return { 1: 'bg-[#F5B800]', 2: 'bg-blue-500', 3: 'bg-emerald-500' }[e] ?? 'bg-gray-400';
  }

  tipoLabel(tipo?: TipoOrdenSalida): string {
    return ({ OP: 'OP', OF: 'OF', OS: 'OS' } as Record<TipoOrdenSalida, string>)[tipo as TipoOrdenSalida] ?? 'Sin tipo';
  }

  tipoBadge(tipo?: TipoOrdenSalida): string {
    const map: Partial<Record<TipoOrdenSalida, string>> = {
      OP: 'bg-sky-50 text-sky-700 border border-sky-200',
      OF: 'bg-violet-50 text-violet-700 border border-violet-200',
      OS: 'bg-amber-50 text-amber-700 border border-amber-200'
    };
    return tipo ? map[tipo] ?? 'bg-gray-100 text-gray-500' : 'bg-gray-100 text-gray-500';
  }

  filterTipoLabel(): string {
    const tipo = this.filterTipo();
    return this.isTipoOrdenSalida(tipo) ? this.tipoLabel(tipo) : 'Todos';
  }

  filterTipoBadgeClass(): string {
    const tipo = this.filterTipo();
    return this.isTipoOrdenSalida(tipo) ? this.tipoBadge(tipo) : 'bg-gray-100 text-gray-500 border border-gray-200';
  }

  totalItems(o: PickingOrden): number {
    return o.productos.reduce((acc, p) => acc + p.cantidad, 0);
  }
}
