import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { ItemInventario, CreatePickingRequest, PickingOrden, ImportOrdersResponse } from '../models/picking.model';

@Injectable({ providedIn: 'root' })
export class PickingService {
  private http = inject(HttpClient);

  searchItem(query: string) {
    const params = new HttpParams().set('query', query);
    return this.http.get<ItemInventario[]>(
      `${environment.apiUrl}/items/search_item_inventory`, { params }
    );
  }

  createPicking(body: CreatePickingRequest) {
    return this.http.post(`${environment.apiUrl}/picking/create_picking`, body);
  }

  listOrders() {
    return this.http.get<PickingOrden[]>(`${environment.apiUrl}/picking/list_orders`);
  }

  /** Importa órdenes desde un archivo xlsx o csv */
  importOrders(file: File) {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<ImportOrdersResponse>(
      `${environment.apiUrl}/picking/import_orders`, formData
    );
  }
}
