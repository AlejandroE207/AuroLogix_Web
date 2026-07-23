import { Component, OnInit, OnDestroy, signal, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Subject, takeUntil, firstValueFrom } from 'rxjs';
import { DatePipe } from '@angular/common';
import ExcelJS from 'exceljs';
import { MotionService } from '../../../core/services/motion.service';
import { PageTitleService } from '../../../core/services/page-title.service';
import { Motion, MotionFilters } from '../../../core/models/motion.model';

const PAGE_SIZE = 20;

@Component({
  selector: 'app-motion-list',
  standalone: true,
  imports: [ReactiveFormsModule, DatePipe],
  templateUrl: './motion-list.component.html'
})
export class MotionListComponent implements OnInit, OnDestroy {
  private motionSvc = inject(MotionService);
  private titleSvc  = inject(PageTitleService);
  private fb        = inject(FormBuilder);
  private destroy$  = new Subject<void>();

  motions   = signal<Motion[]>([]);
  loading   = signal(false);
  exporting = signal(false);
  hasNext   = signal(false);
  page      = signal(0);
  pageSize  = PAGE_SIZE;

  filterForm = this.fb.group({
    item:            [''],
    tipo_movimiento: [''],
    desde_fecha:     [''],
    hasta_fecha:     ['']
  });


  headers = [
    { label: '#',        w: '44px'  },
    { label: 'Tipo',     w: '110px' },
    { label: 'Producto', w: ''      },
    { label: 'Cantidad', w: '90px'  },
    { label: 'Lote',     w: '80px'  },
    { label: 'Origen',   w: '100px' },
    { label: 'Destino',  w: '100px' },
    { label: 'Fecha',    w: '130px' },
    { label: 'Usuario',  w: '90px'  }
  ];

  ngOnInit() {
    this.titleSvc.set('Historial de Movimientos', 'Entradas, salidas y traslados');
    this.load();
  }

  private buildFilters(limite: number, offset = 0): MotionFilters {
    const v = this.filterForm.value;
    return {
      item:            v.item            || undefined,
      tipo_movimiento: v.tipo_movimiento || undefined,
      desde_fecha:     v.desde_fecha     || undefined,
      hasta_fecha:     v.hasta_fecha     || undefined,
      limite, offset
    };
  }

  load() {
    this.loading.set(true);
    this.motionSvc.listMotion(this.buildFilters(this.pageSize + 1, this.page() * this.pageSize))
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: data => {
          this.hasNext.set(data.length > this.pageSize);
          this.motions.set(data.slice(0, this.pageSize));
          this.loading.set(false);
        },
        error: () => this.loading.set(false)
      });
  }

  onSearch() { this.page.set(0); this.load(); }
  onClear()  { this.filterForm.reset(); this.page.set(0); this.load(); }
  nextPage() { if (this.hasNext())  { this.page.update(p => p + 1); this.load(); } }
  prevPage() { if (this.page() > 0) { this.page.update(p => p - 1); this.load(); } }

  tipoClass(t: string) {
    return { entrada: 'text-emerald-600 font-semibold', salida: 'text-[#E63946] font-semibold',
             traslado: 'text-blue-600 font-semibold', reubicacion: 'text-blue-600 font-semibold' }[t] ?? 'text-gray-500';
  }
  tipoLabel(t: string) {
    return { entrada: '↑ Entrada', salida: '↓ Salida', traslado: '⇄ Traslado', reubicacion: '⇄ Reubicación' }[t] ?? t;
  }

  // ── exportación segura con exceljs ────────────────────────────────────────
  async exportExcel() {
    this.exporting.set(true);
    try {
      const data = await firstValueFrom(
        this.motionSvc.listMotion(this.buildFilters(10000, 0))
      );

      const wb = new ExcelJS.Workbook();
      wb.creator  = 'Aurologix WMS';
      wb.created  = new Date();

      const ws = wb.addWorksheet('Movimientos', { views: [{ state: 'frozen', ySplit: 1 }] });

      ws.columns = [
        { header: 'ID',       key: 'id',       width: 8  },
        { header: 'Tipo',     key: 'tipo',      width: 16 },
        { header: 'Producto', key: 'producto',  width: 36 },
        { header: 'Cantidad', key: 'cantidad',  width: 12 },
        { header: 'Unidad',   key: 'unidad',    width: 10 },
        { header: 'Lote',     key: 'lote',      width: 16 },
        { header: 'Origen',   key: 'origen',    width: 18 },
        { header: 'Destino',  key: 'destino',   width: 18 },
        { header: 'Fecha',    key: 'fecha',      width: 22 },
        { header: 'Usuario',  key: 'usuario',   width: 16 }
      ];

      // Estilo encabezado — colores Aurologix
      const headerRow = ws.getRow(1);
      headerRow.eachCell(cell => {
        cell.font      = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
        cell.fill      = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF07183D' } };
        cell.border    = { bottom: { style: 'medium', color: { argb: 'FF2EC4C4' } } };
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
      });

      // Filas de datos
      data.forEach((m, i) => {
        const row = ws.addRow({
          id:       m.id,
          tipo:     m.tipo_movimiento,
          producto: m.item,
          cantidad: m.cantidad,
          unidad:   m.unidad_medida,
          lote:     m.lote,
          origen:   m.posicion_origen  ?? '',
          destino:  m.posicion_destino ?? '',
          fecha:    new Date(m.fecha).toLocaleString('es-CO'),
          usuario:  m.usuario
        });
        // Filas alternas con fondo sutil
        if (i % 2 === 1) {
          row.eachCell(c => {
            c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
          });
        }
        // Color por tipo en la columna tipo
        const tipoCell = row.getCell('tipo');
        const tipoColors: Record<string, string> = {
          entrada:     'FF16A34A',
          salida:      'FFE63946',
          traslado:    'FF2563EB',
          reubicacion: 'FF2563EB'
        };
        const argb = tipoColors[m.tipo_movimiento];
        if (argb) tipoCell.font = { bold: true, color: { argb } };
      });

      ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: 10 } };

      const buffer = await wb.xlsx.writeBuffer();
      const blob   = new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      });
      const url = URL.createObjectURL(blob);
      const a   = document.createElement('a');
      a.href     = url;
      a.download = `movimientos_${new Date().toISOString().slice(0, 10)}.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } finally {
      this.exporting.set(false);
    }
  }

  ngOnDestroy() { this.destroy$.next(); this.destroy$.complete(); }
}
