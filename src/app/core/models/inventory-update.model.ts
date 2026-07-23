export interface PositionInventoryItem {
  id:                 number;   // id_inventario
  id_posicion:        number;
  cod_posicion:       string;
  id_item:            number;
  cod_item:           string;
  tipo_item:          string;
  descripcion:        string;
  unidad_medida:      string;
  cantidad:           number;
  lote:               string;
  detalles:           string | null;
  fecha_vencimiento:  string | null;
}

export interface UpdateInventoryRequest {
  id_inventario:    number;
  id_item:          number;
  lote:             string;
  cantidad:         number;
  fecha_vencimiento:string;
  motivo:           string;
}

export interface UpdateInventoryResponse {
  result:    number;
  message:   string;
  id_ajuste: number;
  fusionado: boolean;
}

export interface DeleteInventoryRequest {
  id_inventario: number;
  motivo: string;
}

export interface AdjustmentHistoryFilters {
  cod_posicion?: string;   // búsqueda parcial por código (ej. 'R6-N1-P2')
  item?:         string;   // búsqueda parcial por cod_item o descripción
  desde_fecha?:  string;
  hasta_fecha?:  string;
  limite:        number;
  offset:        number;
}

export interface AdjustmentRecord {
  id:                          number;
  id_inventario:               number;
  id_inventario_destino:       number | null;
  tipo_ajuste:                 string;
  cod_posicion:                string;
  cod_item_anterior:           string;
  item_anterior:               string;
  cod_item_nuevo:              string | null;
  item_nuevo:                  string | null;
  lote_anterior:               string;
  lote_nuevo:                  string | null;
  cantidad_anterior:           number;
  cantidad_nueva:              number | null;
  fecha_vencimiento_anterior:  string;
  fecha_vencimiento_nueva:     string | null;
  motivo:                      string;
  usuario:                     string;
  fecha:                       string;
}

export interface AdjustmentHistoryResponse {
  result:  number;
  message: string;
  data:    AdjustmentRecord[];
}
