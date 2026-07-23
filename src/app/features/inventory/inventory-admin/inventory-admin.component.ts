import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import ExcelJS from 'exceljs';
import { InventoryService } from '../../../core/services/inventory.service';
import { PageTitleService } from '../../../core/services/page-title.service';
import { UserService } from '../../../core/services/user.service';
import { InventoryConsolidatedItem, InvAuxPendiente } from '../../../core/models/inventory.model';
import { UserRecord } from '../../../core/models/user.model';

type Notice = { type: 'success' | 'error'; text: string };
type ViewMode = 'pendientes' | 'consolidado';
type EstadoMeta = { label: string; className: string };
type EstadoFilter = number | 'all';

const ESTADO_META: Record<number, EstadoMeta> = {
  1: { label: 'Pendiente', className: 'bg-amber-50 text-amber-800 border border-amber-200' },
  2: { label: 'Conteo 1', className: 'bg-cyan-50 text-cyan-800 border border-cyan-200' },
  3: { label: 'Conteo 2', className: 'bg-blue-50 text-blue-800 border border-blue-200' },
  4: { label: 'Inconsistencia', className: 'bg-rose-50 text-rose-800 border border-rose-200' },
  5: { label: 'Conteo 3', className: 'bg-violet-50 text-violet-800 border border-violet-200' },
  6: { label: 'Aprobado', className: 'bg-emerald-50 text-emerald-800 border border-emerald-200' }
};

const ESTADO_OPTIONS = Object.entries(ESTADO_META).map(([value, meta]) => ({
  value: Number(value),
  label: meta.label
}));

@Component({
  selector: 'app-inventory-admin',
  standalone: true,
  imports: [],
  templateUrl: './inventory-admin.component.html'
})
export class InventoryAdminComponent implements OnInit {
  private inventorySvc = inject(InventoryService);
  private userSvc = inject(UserService);
  private titleSvc = inject(PageTitleService);

  mode = signal<ViewMode>('pendientes');
  items = signal<InvAuxPendiente[]>([]);
  consolidated = signal<InventoryConsolidatedItem[]>([]);
  users = signal<UserRecord[]>([]);
  loading = signal(true);
  loadingUsers = signal(true);
  loadingConsolidated = signal(false);
  exportingConsolidated = signal(false);
  positionSearch = signal('');
  estadoFilter = signal<EstadoFilter>('all');
  consolidatedSearch = signal('');
  approvingId = signal<number | null>(null);
  notice = signal<Notice | null>(null);

  filteredItems = computed(() => {
    const positionQuery = this.normalize(this.positionSearch());
    const estado = this.estadoFilter();

    return this.items().filter(item => {
      const matchesPosition = !positionQuery || this.normalize(item.cod_posicion ?? '').includes(positionQuery);
      const matchesEstado = estado === 'all' || item.estado === estado;

      return matchesPosition && matchesEstado;
    });
  });

  stats = computed(() => ({
    total: this.items().length,
    conConteo1: this.items().filter(item => !!item.conteo_1).length,
    conConteo2: this.items().filter(item => !!item.conteo_2).length,
    adicionales: this.items().reduce((acc, item) => acc + item.conteos_adicionales.length, 0)
  }));

  consolidatedFiltered = computed(() => {
    const query = this.normalize(this.consolidatedSearch());
    if (!query) return this.consolidated();

    return this.consolidated().filter(item => this.matchesConsolidated(item, query));
  });

  consolidatedStats = computed(() => ({
    totalItems: this.consolidated().length,
    totalCantidad: this.consolidated().reduce((acc, item) => acc + item.cantidad_total, 0),
    totalLotes: this.consolidated().reduce((acc, item) => acc + item.lotes.length, 0)
  }));

  ngOnInit() {
    this.titleSvc.set('Inventario pendiente', 'Aprobación de posiciones auxiliares');
    this.loadPending();
    this.loadUsers();
  }

  setMode(mode: ViewMode) {
    this.mode.set(mode);
    this.notice.set(null);

    if (mode === 'consolidado' && this.consolidated().length === 0 && !this.loadingConsolidated()) {
      this.loadConsolidated();
    }
  }

  loadPending() {
    this.loading.set(true);
    this.notice.set(null);

    this.inventorySvc.listPending().subscribe({
      next: data => {
        this.items.set(data);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.notice.set({
          type: 'error',
          text: 'No se pudo cargar el inventario auxiliar pendiente.'
        });
      }
    });
  }

  loadConsolidated() {
    this.loadingConsolidated.set(true);
    this.notice.set(null);

    this.inventorySvc.getConsolidated().subscribe({
      next: data => {
        this.consolidated.set(data);
        this.loadingConsolidated.set(false);
      },
      error: () => {
        this.loadingConsolidated.set(false);
        this.notice.set({
          type: 'error',
          text: 'No se pudo cargar el consolidado de inventario.'
        });
      }
    });
  }

  approve(item: InvAuxPendiente) {
    if (this.approvingId() !== null || item.estado !== 1) return;

    this.approvingId.set(item.id);
    this.notice.set(null);

    this.inventorySvc.approvePending(item.id).subscribe({
      next: () => {
        this.items.update(current => current.filter(pending => pending.id !== item.id));
        this.notice.set({
          type: 'success',
          text: `La posición ${item.cod_posicion} fue aprobada correctamente.`
        });
      },
      error: () => {
        this.notice.set({
          type: 'error',
          text: `No fue posible aprobar la posición ${item.cod_posicion}.`
        });
      },
      complete: () => this.approvingId.set(null)
    });
  }

  clearSearch() {
    this.positionSearch.set('');
    this.estadoFilter.set('all');
  }

  clearConsolidatedSearch() {
    this.consolidatedSearch.set('');
  }

  refreshCurrentView() {
    if (this.mode() === 'consolidado') {
      this.loadConsolidated();
      return;
    }

    this.loadPending();
  }

  async exportConsolidatedExcel() {
    this.exportingConsolidated.set(true);

    try {
      const source = this.consolidated().length ? this.consolidated() : await firstValueFrom(this.inventorySvc.getConsolidated());
      const data = this.consolidated().length ? this.consolidatedFiltered() : source;

      const wb = new ExcelJS.Workbook();
      wb.creator = 'Aurologix WMS';
      wb.created = new Date();

      const summary = wb.addWorksheet('Consolidado', { views: [{ state: 'frozen', ySplit: 1 }] });
      summary.columns = [
        { header: 'ID Item', key: 'id_item', width: 10 },
        { header: 'Código', key: 'cod_item', width: 14 },
        { header: 'Descripción', key: 'descripcion', width: 38 },
        { header: 'Tipo', key: 'tipo_item', width: 10 },
        { header: 'Unidad', key: 'unidad_medida', width: 10 },
        { header: 'Cantidad total', key: 'cantidad_total', width: 15 },
        { header: 'Lotes', key: 'lotes', width: 42 }
      ];

      summary.addRow([`Generado: ${new Date().toLocaleString('es-CO')}`]);
      summary.mergeCells('A1:G1');
      const titleRow = summary.getRow(1);
      titleRow.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 12 };
      titleRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF07183D' } };
      titleRow.alignment = { vertical: 'middle', horizontal: 'left' };

      summary.insertRow(2, []);
      summary.spliceRows(2, 0, ['ID Item', 'Código', 'Descripción', 'Tipo', 'Unidad', 'Cantidad total', 'Lotes']);

      const headerRow = summary.getRow(2);
      headerRow.eachCell(cell => {
        cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0D2B6E' } };
        cell.border = { bottom: { style: 'medium', color: { argb: 'FF2EC4C4' } } };
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
      });

      data.forEach((item, index) => {
        const row = summary.addRow({
          id_item: item.id_item,
          cod_item: item.cod_item,
          descripcion: item.descripcion,
          tipo_item: item.tipo_item,
          unidad_medida: item.unidad_medida,
          cantidad_total: item.cantidad_total,
          lotes: item.lotes.map(lot => `${lot.lote} (${lot.cantidad})`).join(', ')
        });

        if (index % 2 === 1) {
          row.eachCell(cell => {
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
          });
        }
      });

      summary.autoFilter = { from: { row: 2, column: 1 }, to: { row: 2, column: 7 } };

      const detail = wb.addWorksheet('Detalle lotes', { views: [{ state: 'frozen', ySplit: 1 }] });
      detail.columns = [
        { header: 'ID Item', key: 'id_item', width: 10 },
        { header: 'Código', key: 'cod_item', width: 14 },
        { header: 'Descripción', key: 'descripcion', width: 38 },
        { header: 'Lote', key: 'lote', width: 18 },
        { header: 'Cantidad', key: 'cantidad', width: 12 },
        { header: 'Total item', key: 'cantidad_total', width: 14 }
      ];

      const detailHeader = detail.getRow(1);
      detailHeader.eachCell(cell => {
        cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF07183D' } };
        cell.border = { bottom: { style: 'medium', color: { argb: 'FF2EC4C4' } } };
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
      });

      data.forEach((item, index) => {
        item.lotes.forEach((lot, lotIndex) => {
          const row = detail.addRow({
            id_item: item.id_item,
            cod_item: item.cod_item,
            descripcion: item.descripcion,
            lote: lot.lote,
            cantidad: lot.cantidad,
            cantidad_total: lotIndex === 0 ? item.cantidad_total : ''
          });

          if ((index + lotIndex) % 2 === 1) {
            row.eachCell(cell => {
              cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
            });
          }
        });
      });

      detail.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: 6 } };

      const buffer = await wb.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `inventario_consolidado_${new Date().toISOString().slice(0, 10)}.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } finally {
      this.exportingConsolidated.set(false);
    }
  }

  trackById(_: number, item: InvAuxPendiente) {
    return item.id;
  }

  trackByConsolidated(_: number, item: InventoryConsolidatedItem) {
    return item.id_item;
  }

  estadoLabel(item: InvAuxPendiente) {
    return ESTADO_META[item.estado]?.label ?? `Estado ${item.estado}`;
  }

  estadoOptions() {
    return ESTADO_OPTIONS;
  }

  formatEstadoFilter(value: EstadoFilter) {
    return value === 'all' ? 'Todos' : this.estadoLabel({ estado: value } as InvAuxPendiente);
  }

  estadoBadge(item: InvAuxPendiente) {
    return ESTADO_META[item.estado]?.className ?? 'bg-slate-100 text-slate-600 border border-slate-200';
  }

  conteoBadge(num: number) {
    return num === 1
      ? 'bg-[#2EC4C4]/10 text-[#0D2B6E] border border-[#2EC4C4]/25'
      : 'bg-[#0D2B6E]/10 text-[#0D2B6E] border border-[#0D2B6E]/20';
  }

  userLabel(userId: number | null | undefined) {
    if (!userId) return 'Usuario no disponible';

    const user = this.users().find(item => item.id === userId);
    return user?.nombre ? `${user.nombre} (ID ${userId})` : `Usuario #${userId}`;
  }

  formatDate(value: string | null | undefined) {
    if (!value) return 'Sin fecha';
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return value;

    return new Intl.DateTimeFormat('es-CO', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(parsed);
  }

  private normalize(value: string) {
    return value.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').trim();
  }

  private loadUsers() {
    this.loadingUsers.set(true);

    this.userSvc.listAllUsers().subscribe({
      next: users => {
        this.users.set(users ?? []);
        this.loadingUsers.set(false);
      },
      error: () => {
        this.users.set([]);
        this.loadingUsers.set(false);
      }
    });
  }

  private matchesConsolidated(item: InventoryConsolidatedItem, query: string) {
    const fields = [
      item.cod_item,
      item.descripcion,
      item.tipo_item,
      item.unidad_medida,
      String(item.id_item),
      String(item.cantidad_total),
      ...item.lotes.map(l => l.lote)
    ];

    return fields.some(field => this.normalize(field ?? '').includes(query));
  }
}
