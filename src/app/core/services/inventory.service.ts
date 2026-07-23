import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { InventoryConsolidatedItem, InvAuxPendiente } from '../models/inventory.model';

@Injectable({ providedIn: 'root' })
export class InventoryService {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/inventory`;

  listPending() {
    return this.http.get<InvAuxPendiente[]>(`${this.base}/list_inv_aux_pending`);
  }

  approvePending(id_invAux: number) {
    return this.http.post(`${this.base}/approve_inv_aux`, { id_invAux });
  }

  getConsolidated() {
    return this.http.get<InventoryConsolidatedItem[]>(`${this.base}/get_inventory_consolidated`);
  }
}
