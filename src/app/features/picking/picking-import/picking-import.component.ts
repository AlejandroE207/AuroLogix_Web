import { Component, signal, inject, ElementRef, ViewChild } from '@angular/core';
import { PickingService }     from '../../../core/services/picking.service';
import { PageTitleService }   from '../../../core/services/page-title.service';
import { ImportOrdersResponse } from '../../../core/models/picking.model';

type UploadState = 'idle' | 'uploading' | 'success' | 'error';

@Component({
  selector: 'app-picking-import',
  standalone: true,
  imports: [],
  templateUrl: './picking-import.component.html'
})
export class PickingImportComponent {
  @ViewChild('fileInput') fileInputRef!: ElementRef<HTMLInputElement>;

  private pickingSvc = inject(PickingService);
  private titleSvc   = inject(PageTitleService);

  state       = signal<UploadState>('idle');
  selectedFile= signal<File | null>(null);
  result      = signal<ImportOrdersResponse | null>(null);
  errorMsg    = signal<string | null>(null);
  isDragOver  = signal(false);

  readonly ACCEPTED_TYPES = [
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // .xlsx
    'application/vnd.ms-excel',                                           // .xls
    'text/csv',                                                            // .csv
    'application/csv'
  ];

  constructor() {
    this.titleSvc.set('Importar Órdenes', 'Carga facturas pendientes desde archivo xlsx o csv');
  }

  // ── Selección de archivo ──────────────────────────────────────────────────
  openFilePicker() { this.fileInputRef.nativeElement.click(); }

  onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    if (input.files?.[0]) this.setFile(input.files[0]);
  }

  onDragOver(e: DragEvent) { e.preventDefault(); this.isDragOver.set(true); }
  onDragLeave()             { this.isDragOver.set(false); }

  onDrop(e: DragEvent) {
    e.preventDefault();
    this.isDragOver.set(false);
    const file = e.dataTransfer?.files[0];
    if (file) this.setFile(file);
  }

  private setFile(file: File) {
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!['xlsx', 'xls', 'csv'].includes(ext ?? '')) {
      this.errorMsg.set('Formato no válido. Solo se aceptan archivos .xlsx, .xls o .csv.');
      return;
    }
    this.selectedFile.set(file);
    this.result.set(null);
    this.errorMsg.set(null);
    this.state.set('idle');
  }

  removeFile() {
    this.selectedFile.set(null);
    this.result.set(null);
    this.errorMsg.set(null);
    this.state.set('idle');
    this.fileInputRef.nativeElement.value = '';
  }

  // ── Subida ────────────────────────────────────────────────────────────────
  upload() {
    const file = this.selectedFile();
    if (!file) return;
    this.state.set('uploading');
    this.result.set(null);
    this.errorMsg.set(null);

    this.pickingSvc.importOrders(file).subscribe({
      next: res => {
        this.result.set(res);
        this.state.set('success');
      },
      error: err => {
        const msg = err.error?.detail || err.error?.message || 'Error al importar el archivo. Verifica el formato e intenta de nuevo.';
        this.errorMsg.set(msg);
        this.state.set('error');
      }
    });
  }

  // ── Helpers ───────────────────────────────────────────────────────────────
  fileSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  reset() {
    this.removeFile();
    this.state.set('idle');
  }
}
