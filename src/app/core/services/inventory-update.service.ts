import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import {
  PositionInventoryItem,
  UpdateInventoryRequest, UpdateInventoryResponse,
  DeleteInventoryRequest,
  AdjustmentHistoryFilters, AdjustmentHistoryResponse
} from '../models/inventory-update.model';

@Injectable({ providedIn: 'root' })
export class InventoryUpdateService {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/inventory`;

  /** Items almacenados en una posición */
  getPositionInventory(id_posicion: number) {
    return this.http.get<PositionInventoryItem[]>(
      `${this.base}/position_inventory/${id_posicion}`
    );
  }

  /** Actualiza un registro de inventario */
  updatePositionInventory(body: UpdateInventoryRequest) {
    return this.http.put<UpdateInventoryResponse>(
      `${this.base}/update_position_inventory`, body
    );
  }

/** Elimina un registro de inventario de una posición */
deletePositionInventory(body: DeleteInventoryRequest) {
  return this.http.post<{ result: number; message: string }>(
    `${this.base}/delete_position_inventory`, body
  );
}

  /** Historial de ajustes con filtros y paginación */
  getAdjustmentHistory(f: AdjustmentHistoryFilters) {
    let params = new HttpParams()
      .set('limite', String(f.limite))
      .set('offset', String(f.offset));
    if (f.cod_posicion) params = params.set('cod_posicion', f.cod_posicion);
    if (f.item)         params = params.set('item',         f.item);
    if (f.desde_fecha) params = params.set('desde_fecha', f.desde_fecha);
    if (f.hasta_fecha) params = params.set('hasta_fecha', f.hasta_fecha);
    return this.http.get<AdjustmentHistoryResponse>(
      `${this.base}/adjustment_history`, { params }
    );
  }
}
