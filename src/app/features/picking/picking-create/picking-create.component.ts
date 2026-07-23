import { Component, OnInit, OnDestroy, signal, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Subject, debounceTime, distinctUntilChanged, filter, switchMap, takeUntil } from 'rxjs';
import { PickingService } from '../../../core/services/picking.service';
import { PageTitleService } from '../../../core/services/page-title.service';
import { ItemInventario, PickingItemForm, CreatePickingRequest, TipoOrdenSalida } from '../../../core/models/picking.model';

@Component({
  selector: 'app-picking-create',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './picking-create.component.html'
})
export class PickingCreateComponent implements OnInit, OnDestroy {
  private pickingSvc = inject(PickingService);
  private titleSvc   = inject(PageTitleService);
  private fb         = inject(FormBuilder);
  private destroy$   = new Subject<void>();
  private search$    = new Subject<string>();

  searchResults = signal<ItemInventario[]>([]);
  searching     = signal(false);
  items         = signal<PickingItemForm[]>([]);
  submitting    = signal(false);
  success       = signal(false);
  submitError   = signal<string | null>(null);
  searchQuery   = signal('');

  form = this.fb.group({
    codigo:  ['', Validators.required],
    cliente: ['', Validators.required],
    tipo:    ['', Validators.required],
    detalles:['', Validators.required]
  });

  readonly tipoOrdenSalida: TipoOrdenSalida[] = ['OP', 'OF', 'OS'];

  ngOnInit() {
    this.titleSvc.set('Nueva Orden de Picking', 'Crear orden de salida de inventario');
    this.search$.pipe(
      debounceTime(300),
      distinctUntilChanged(),
      filter(q => q.trim().length >= 2),
      switchMap(q => { this.searching.set(true); return this.pickingSvc.searchItem(q.trim()); }),
      takeUntil(this.destroy$)
    ).subscribe({
      next: d => { this.searchResults.set(d); this.searching.set(false); },
      error: () => { this.searchResults.set([]); this.searching.set(false); }
    });
  }

  onSearchInput(e: Event) {
    const q = (e.target as HTMLInputElement).value;
    this.searchQuery.set(q);
    if (q.trim().length < 2) { this.searchResults.set([]); return; }
    this.search$.next(q);
  }

  addItem(item: ItemInventario) {
    if (item.cantidad <= 0 || this.items().some(i => i.id_item === item.id)) return;
    this.items.update(arr => [...arr, {
      id: 0, id_item: item.id, nombre_item: item.descripcion,
      cantidad: 1, maxCantidad: item.cantidad, lote: item.lote ?? '',
      id_posicion_origen: 0, cod_posicion_origen: '',
      unidad_medida: item.unidad_medida, result: 0, message: ''
    }]);
    this.searchResults.set([]);
    this.searchQuery.set('');
  }

  removeItem(id: number) { this.items.update(a => a.filter(i => i.id_item !== id)); }

  updateQty(id: number, e: Event) {
    const v = parseInt((e.target as HTMLInputElement).value, 10);
    this.items.update(a => a.map(i =>
      i.id_item === id ? { ...i, cantidad: Math.min(Math.max(1, v || 1), i.maxCantidad) } : i
    ));
  }

  updateLote(id: number, e: Event) {
    const v = (e.target as HTMLInputElement).value;
    this.items.update(a => a.map(i => i.id_item === id ? { ...i, lote: v } : i));
  }

  canSubmit() { return this.form.valid && this.items().length > 0 && !this.submitting(); }

  onSubmit() {
    if (!this.canSubmit()) { this.form.markAllAsTouched(); return; }
    this.submitting.set(true);
    this.submitError.set(null);

    const body: CreatePickingRequest = {
      codigo:  this.form.value.codigo!,
      cliente: this.form.value.cliente!,
      tipo:    this.form.value.tipo as TipoOrdenSalida,
      detalles:this.form.value.detalles!,
      lista_items: this.items().map(i => ({
        id: i.id, id_item: i.id_item, nombre_item: i.nombre_item,
        cantidad: i.cantidad, lote: i.lote,
        id_posicion_origen: i.id_posicion_origen,
        cod_posicion_origen: i.cod_posicion_origen,
        result: i.result, message: i.message
      }))
    };

    this.pickingSvc.createPicking(body).subscribe({
      next: () => {
        this.success.set(true);
        this.submitting.set(false);
        this.form.reset();
        this.items.set([]);
      },
      error: (err) => {
        // this.submitError.set('Error al crear la orden. Verifica los datos e intenta de nuevo.');
        this.submitting.set(false);

        const errorMessage = err.error?.detail || err.error?.message || "Error inesperado al crear la orden";

        this.submitError.set(errorMessage);
      }
    });
  }

  resetSuccess() { this.success.set(false); }
  ngOnDestroy() { this.destroy$.next(); this.destroy$.complete(); }
}
