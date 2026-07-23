export type TipoMovimiento = 'entrada' | 'salida' | 'traslado' | 'reubicacion';

export interface Motion {
  id:                number;
  tipo_movimiento:   TipoMovimiento;
  item:              string;
  cantidad:          number;
  unidad_medida:     string;
  lote:              string;
  posicion_origen:   string | null;
  posicion_destino:  string | null;
  fecha:             string;
  usuario:           string;
  result:            number | null;
  message:           string | null;
}

export interface MotionFilters {
  item?:            string;
  tipo_movimiento?: string;
  desde_fecha?:     string;
  hasta_fecha?:     string;
  limite:           number;
  offset:           number;
}
