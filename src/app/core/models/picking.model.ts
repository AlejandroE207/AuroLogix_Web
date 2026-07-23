export interface ItemInventario {
  lote: string;
  id:           number;
  cod_item:     string;
  descripcion:  string;
  unidad_medida:string;
  tipo_item:    string;
  result:       number;
  message:      string;
  cantidad:     number;
}

export interface PickingItemForm {
  id:                  number;
  id_item:             number;
  nombre_item:         string;
  cantidad:            number;
  maxCantidad:         number;
  lote:                string;
  id_posicion_origen:  number;
  cod_posicion_origen: string;
  unidad_medida:       string;
  result:              number;
  message:             string;
}

// ── Modelos para listado de órdenes ─────────────────────────────────────────

export type EstadoOrden = 1 | 2 | 3;

export interface PickingProductoOrden {
  id_item:       number;
  cod_item:      string;
  item:          string;
  cantidad:      number;
  unidad_medida: string;
  lote:          string;
}

export interface PickingOrden {
  id:        number;
  codigo:    string;
  cliente:   string;
  estado:    EstadoOrden;
  tipo?:     TipoOrdenSalida;
  productos: PickingProductoOrden[];
}

export type TipoOrdenSalida = 'OP' | 'OF' | 'OS';

// ── ─────────────────────────────────────────────────────────────────────────

export interface CreatePickingRequest {
  codigo:      string;
  cliente:     string;
  tipo:        TipoOrdenSalida;
  detalles:    string;
  lista_items: {
    id:                  number;
    id_item:             number;
    nombre_item:         string;
    cantidad:            number;
    lote:                string;
    id_posicion_origen:  number;
    cod_posicion_origen: string;
    result:              number;
    message:             string;
  }[];
}

// ── Importación desde archivo ─────────────────────────────────────────────────

export interface ImportNotRegistered {
  codigo: string;
  motivo: string;
}

export interface ImportOrdersResponse {
  result:                 number;
  message:                string;
  created_orders:         number;
  created_pickings:       number;
  skipped_rows:           number;
  registered_orders:      string[];
  not_registered_orders:  ImportNotRegistered[];
  orders:                 { codigo: string; order_id: number; picking_id: number }[];
}
