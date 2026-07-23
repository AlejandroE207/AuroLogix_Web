import { Component, inject, signal, computed } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RackService } from '../../../core/services/rack.service';
import { PageTitleService } from '../../../core/services/page-title.service';
import { TipoReserva, NivelConfig, PosicionRack, CreateRackRequest, Bodega } from '../../../core/models/rack.model';

@Component({
  selector: 'app-rack-create',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './rack-create.component.html'
})
export class RackCreateComponent {
  private rackSvc  = inject(RackService);
  private titleSvc = inject(PageTitleService);

  // ── Estado del wizard ──────────────────────────────────────────────────────
  paso = signal<1 | 2 | 3 | 4>(1);

  // ── Paso 1: dimensiones ────────────────────────────────────────────────────
  codigoRack       = signal('');
  nivelesMaximos   = signal<number | null>(null);
  posicionesPorNivel = signal<number | null>(null);
  bodega = signal<Bodega | null>(null);

  paso1Valido = computed(() => {
    const cod = this.codigoRack().trim();
    const niv = this.nivelesMaximos();
    const pos = this.posicionesPorNivel();
    const bod = this.bodega();
    return cod.length > 0 && niv !== null && niv > 0 && pos !== null && pos > 0 && bod !== null;
  });

  // ── Paso 2: configuración de niveles ──────────────────────────────────────
  nivelesConfig = signal<NivelConfig[]>([]);

  readonly TIPOS_RESERVA: TipoReserva[] = ['abastecimiento', 'picking', 'complementario'];

  // ── Paso 3: posiciones bloqueadas ─────────────────────────────────────────
  bloqueadas = signal<Set<string>>(new Set());

  // ── Paso 4: envío ──────────────────────────────────────────────────────────
  submitting = signal(false);
  success    = signal(false);
  successMessage = signal<string | null>(null);
  submitError = signal<string | null>(null);
  jsonGenerado = signal<PosicionRack[] | null>(null);

  // ── Helpers para el template ───────────────────────────────────────────────
  /** Niveles ordenados de mayor a menor (para mostrar rack de arriba a abajo visualmente) */
  nivelesDesc = computed(() => [...this.nivelesConfig()].reverse());

  /** Array de posiciones 1..N */
  posicionesArray = computed(() =>
    Array.from({ length: this.posicionesPorNivel() ?? 0 }, (_, i) => i + 1)
  );

  // ── Color por tipo de reserva ──────────────────────────────────────────────
  colorTipo(tipo: TipoReserva): string {
    switch (tipo) {
      case 'abastecimiento': return 'bg-blue-50 border-blue-200 text-blue-700';
      case 'picking':        return 'bg-amber-50 border-amber-200 text-amber-700';
      case 'complementario':   return 'bg-purple-50 border-purple-200 text-purple-700';
    }
  }

  colorTipoBadge(tipo: TipoReserva): string {
    switch (tipo) {
      case 'abastecimiento': return 'bg-blue-100 text-blue-700';
      case 'picking':        return 'bg-amber-100 text-amber-700';
      case 'complementario':   return 'bg-purple-100 text-purple-700';
    }
  }

  colorIndicador(tipo: TipoReserva): string {
    switch (tipo) {
      case 'abastecimiento': return 'bg-blue-400';
      case 'picking':        return 'bg-amber-400';
      case 'complementario':   return 'bg-purple-400';
    }
  }

  // ── Generación del ID de celda ─────────────────────────────────────────────
  cellId(nivel: number, pos: number): string {
    return `${this.codigoRack()}-N${nivel}-P${pos}`;
  }

  isBloqueada(nivel: number, pos: number): boolean {
    return this.bloqueadas().has(this.cellId(nivel, pos));
  }

  toggleCelda(nivel: number, pos: number): void {
    const id = this.cellId(nivel, pos);
    this.bloqueadas.update(set => {
      const next = new Set(set);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  // ── Navegación ─────────────────────────────────────────────────────────────
  irPaso2(): void {
    if (!this.paso1Valido()) return;
    const n = this.nivelesMaximos()!;
    this.nivelesConfig.set(
      Array.from({ length: n }, (_, i) => ({
        nivel: i + 1,
        tipoReserva: 'almacenamiento' as TipoReserva
      }))
    );
    this.bloqueadas.set(new Set());
    this.paso.set(2);
  }

  irPaso3(): void {
    this.paso.set(3);
  }

  irPaso4(): void {
    const json = this.generarJSON();
    this.jsonGenerado.set(json);
    this.paso.set(4);
  }

  irPasoAnterior(): void {
    const actual = this.paso();
    if (actual > 1) this.paso.set((actual - 1) as 1 | 2 | 3 | 4);
  }

  // ── Actualizar tipo de reserva de un nivel ─────────────────────────────────
  setTipoReserva(nivel: number, tipo: TipoReserva): void {
    this.nivelesConfig.update(arr =>
      arr.map(n => n.nivel === nivel ? { ...n, tipoReserva: tipo } : n)
    );
  }

  // ── Generar JSON final ─────────────────────────────────────────────────────
  generarJSON(): PosicionRack[] {
    const resultado: PosicionRack[] = [];
    for (const nivelCfg of this.nivelesConfig()) {
      for (let p = 1; p <= (this.posicionesPorNivel() ?? 0); p++) {
        const cod_posicion = this.cellId(nivelCfg.nivel, p);
        resultado.push({
          cod_posicion,
          reserva: nivelCfg.tipoReserva,
          estado: this.bloqueadas().has(cod_posicion) ? 3 : 1,
          bodega: this.bodega()!
        });
      }
    }
    return resultado;
  }

  // ── Contadores para el resumen ─────────────────────────────────────────────
  totalPosiciones = computed(() =>
    (this.nivelesMaximos() ?? 0) * (this.posicionesPorNivel() ?? 0)
  );

  totalBloqueadas = computed(() => this.bloqueadas().size);

  totalDisponibles = computed(() =>
    this.totalPosiciones() - this.totalBloqueadas()
  );

  // ── Envío al backend ───────────────────────────────────────────────────────
  confirmarYGuardar(): void {
    if (this.submitting()) return;
    this.submitting.set(true);
    this.success.set(false);
    this.successMessage.set(null);
    this.submitError.set(null);

    const body: CreateRackRequest = {
      codigoRack:        this.codigoRack(),
      nivelesMaximos:    this.nivelesMaximos()!,
      posicionesPorNivel: this.posicionesPorNivel()!,
      bodega:             this.bodega()!,
      posiciones:        this.jsonGenerado()!
    };

    this.rackSvc.createRack(body).subscribe({
      next: (response) => {
        const msg = response?.detail || response?.message || '¡Rack creado exitosamente!';
        this.successMessage.set(msg);
        this.success.set(true);
        this.submitting.set(false);
      },
      error: (err) => {
        const msg = err.error?.detail
          || err.error?.message
          || (typeof err.error === 'string' ? err.error : null)
          || 'Error al guardar el rack.';
        this.submitError.set(msg);
        this.submitting.set(false);
      }
    });
  }

  // ── Reset completo ─────────────────────────────────────────────────────────
  resetWizard(): void {
    this.codigoRack.set('');
    this.nivelesMaximos.set(null);
    this.posicionesPorNivel.set(null);
    this.bodega.set(null);
    this.nivelesConfig.set([]);
    this.bloqueadas.set(new Set());
    this.jsonGenerado.set(null);
    this.success.set(false);
    this.successMessage.set(null);
    this.submitError.set(null);
    this.paso.set(1);
  }

  // ── Exponer título para PageTitle ──────────────────────────────────────────
  constructor() {
    this.titleSvc.set('Crear Rack', 'Asistente de configuración de almacenamiento');
  }
}
