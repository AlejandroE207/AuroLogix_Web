export interface InvAuxConteo {
  id: number;
  num_cont: number;
  cantidad: number;
  fecha: string;
  id_usuario: number;
}

export interface InvAuxPendiente {
  id: number;
  id_posicion: number;
  cod_posicion: string;
  id_item: number;
  tipo_item: string;
  descripcion: string;
  unidad_medida: string;
  lote: string;
  fecha: string;
  estado: number;
  conteo_1: InvAuxConteo | null;
  conteo_2: InvAuxConteo | null;
  conteos_adicionales: InvAuxConteo[];
}

export interface InventoryConsolidatedLot {
  lote: string;
  cantidad: number;
}

export interface InventoryConsolidatedItem {
  id_item: number;
  cod_item: string;
  descripcion: string;
  tipo_item: string;
  unidad_medida: string;
  cantidad_total: number;
  lotes: InventoryConsolidatedLot[];
}
