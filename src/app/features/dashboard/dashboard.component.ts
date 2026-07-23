import {
  Component, OnInit, AfterViewInit, OnDestroy,
  ViewChild, ElementRef, signal, computed, inject
} from '@angular/core';
import { Chart, registerables } from 'chart.js';
import { DatePipe, DecimalPipe } from '@angular/common';
import { DashboardService } from '../../core/services/dashboard.service';
import { PageTitleService } from '../../core/services/page-title.service';
import { DashboardSummary, Posicion } from '../../core/models/dashboard.model';

Chart.register(...registerables);

type AlertFilter = 'all' | 'leve' | 'critico' | 'vencido';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [DatePipe, DecimalPipe],
  templateUrl: './dashboard.component.html'
})
export class DashboardComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('rackChart')  rackRef!:  ElementRef<HTMLCanvasElement>;
  @ViewChild('alertChart') alertRef!: ElementRef<HTMLCanvasElement>;

  private dashSvc  = inject(DashboardService);
  private titleSvc = inject(PageTitleService);

  summary   = signal<DashboardSummary | null>(null);
  positions = signal<Posicion[]>([]);
  loading   = signal(true);
  filter    = signal<AlertFilter>('all');

  private rackChart?:  Chart;
  private alertChart?: Chart;
  private built = false;

  kpis = computed(() => {
    const s = this.summary();
    return [
      { label: 'Total posiciones', value: s?.total_posiciones              ?? 0, accent: '#0D2B6E', warn: false },
      { label: 'Disponibles',      value: s?.posiciones_disponibles         ?? 0, accent: '#2EC4C4', warn: false },
      { label: 'Ocupadas',         value: s?.posiciones_ocupadas            ?? 0, accent: '#F5B800', warn: false },
      { label: 'Vencidos',         value: s?.alertas_vencido                ?? 0, accent: '#E63946', warn: (s?.alertas_vencido ?? 0) > 0 },
      { label: 'Alerta crítica',   value: s?.alertas_vencimiento_critico    ?? 0, accent: '#F97316', warn: (s?.alertas_vencimiento_critico ?? 0) > 0 },
      { label: 'Alerta leve',      value: s?.alertas_vencimiento_leve       ?? 0, accent: '#EAB308', warn: false }
    ];
  });

  // Leyenda del donut con valores calculados (no se accede con string dinámico)
  alertLegend = computed(() => {
    const s = this.summary();
    return [
      { label: 'Vencidos',  value: s?.alertas_vencido              ?? 0, bg: '#E63946' },
      { label: 'Críticos',  value: s?.alertas_vencimiento_critico  ?? 0, bg: '#F97316' },
      { label: 'Leves',     value: s?.alertas_vencimiento_leve     ?? 0, bg: '#F5B800' },
      { label: 'Normal',    value: s?.posiciones_disponibles        ?? 0, bg: '#E8F5E9' }
    ];
  });

  filteredPos = computed(() => {
    const occ = this.positions().filter(p => p.posicion_estado === 'ocupado');
    const f   = this.filter();
    return f === 'all' ? occ : occ.filter(p => p.estado_alerta === f);
  });

  filterTabs: { key: AlertFilter; label: string; on: string; off: string }[] = [
    { key: 'all',     label: 'Todos',    on: 'bg-[#0D2B6E] text-white border-[#0D2B6E]',   off: 'text-gray-500 border-gray-200 hover:bg-gray-50' },
    { key: 'leve',    label: 'Leve',     on: 'bg-yellow-500 text-white border-yellow-500', off: 'text-yellow-600 border-yellow-200 hover:bg-yellow-50' },
    { key: 'critico', label: 'Crítico',  on: 'bg-orange-500 text-white border-orange-500', off: 'text-orange-600 border-orange-200 hover:bg-orange-50' },
    { key: 'vencido', label: 'Vencidos', on: 'bg-[#E63946] text-white border-[#E63946]',   off: 'text-red-600 border-red-200 hover:bg-red-50' }
  ];

  ngOnInit() {
    this.titleSvc.set('Dashboard', 'Resumen general del almacén');
    this.dashSvc.getSummary().subscribe({ next: d => this.summary.set(d) });
    this.dashSvc.getAllPositions().subscribe({
      next: d => { this.positions.set(d); this.loading.set(false); setTimeout(() => this.buildCharts(), 100); },
      error: () => this.loading.set(false)
    });
  }

  ngAfterViewInit() {}

  setFilter(f: AlertFilter) { this.filter.set(f); }

  alertClass(e: string | null): string {
    const m: Record<string, string> = {
      vencido: 'bg-red-100 text-red-700',
      critico: 'bg-orange-100 text-orange-700',
      leve:    'bg-yellow-100 text-yellow-700'
    };
    return m[e ?? ''] ?? 'bg-gray-100 text-gray-500';
  }

  alertLabel(e: string | null): string {
    const m: Record<string, string> = { vencido: 'Vencido', critico: 'Crítico', leve: 'Leve' };
    return m[e ?? ''] ?? 'Normal';
  }

  diasLabel(d: number | null): string {
    if (d === null) return '—';
    if (d < 0) return `${Math.abs(d)} d vencido`;
    if (d === 0) return 'Vence hoy';
    return `${d} días`;
  }

  private buildCharts() {
    if (this.built) return;
    this.built = true;
    const pos = this.positions();

    const rackOcc = new Map<string, number>();
    const rackTot = new Map<string, number>();
    pos.forEach(p => {
      const r = p.cod_posicion?.split('-')[0] ?? 'R?';
      rackTot.set(r, (rackTot.get(r) ?? 0) + 1);
      if (p.posicion_estado === 'ocupado') rackOcc.set(r, (rackOcc.get(r) ?? 0) + 1);
    });
    const racks = [...rackTot.keys()].sort();

    if (this.rackRef?.nativeElement) {
      this.rackChart = new Chart(this.rackRef.nativeElement, {
        type: 'bar',
        data: {
          labels: racks,
          datasets: [
            { label: 'Ocupadas',    data: racks.map(r => rackOcc.get(r) ?? 0),
              backgroundColor: '#0D2B6E', borderRadius: 4, barPercentage: .55 },
            { label: 'Disponibles', data: racks.map(r => (rackTot.get(r) ?? 0) - (rackOcc.get(r) ?? 0)),
              backgroundColor: '#E8F5E9', borderRadius: 4, barPercentage: .55, borderColor: '#A5D6A7', borderWidth: 1 }
          ]
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            x: { stacked: true, grid: { display: false }, ticks: { font: { size: 11 } } },
            y: { stacked: true, grid: { color: '#F0F2F7' }, ticks: { font: { size: 10 } } }
          }
        }
      });
    }

    const s = this.summary();
    if (this.alertRef?.nativeElement && s) {
      this.alertChart = new Chart(this.alertRef.nativeElement, {
        type: 'doughnut',
        data: {
          labels: ['Vencidos','Críticos','Leves','Normal'],
          datasets: [{
            data: [s.alertas_vencido, s.alertas_vencimiento_critico, s.alertas_vencimiento_leve, s.posiciones_disponibles],
            backgroundColor: ['#E63946','#F97316','#F5B800','#E8F5E9'],
            borderWidth: 2, borderColor: '#fff', hoverOffset: 6
          }]
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          cutout: '72%'
        }
      });
    }
  }

  ngOnDestroy() {
    this.rackChart?.destroy();
    this.alertChart?.destroy();
  }
}
