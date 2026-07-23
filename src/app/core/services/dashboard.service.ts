import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { DashboardSummary, Posicion } from '../models/dashboard.model';

@Injectable({ providedIn: 'root' })
export class DashboardService {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/dashboard`;

  getSummary()     { return this.http.get<DashboardSummary>(`${this.base}/get_summary`); }
  getAllPositions() { return this.http.get<Posicion[]>(`${this.base}/get_all_positions`); }

  /** Busca posiciones por nombre de item y/o lote */
  getPositionsByItem(item?: string, lote?: string) {
    let params = new HttpParams();
    if (item?.trim()) params = params.set('item', item.trim());
    if (lote?.trim()) params = params.set('lote', lote.trim());
    return this.http.get<Posicion[]>(`${this.base}/get_positions_by_item`, { params });
  }
}
