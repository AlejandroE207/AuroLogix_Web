export interface DashboardSummary {
  total_posiciones:             number;
  posiciones_ocupadas:          number;
  posiciones_disponibles:       number;
  alertas_vencido:              number;
  alertas_vencimiento_leve:     number;
  alertas_vencimiento_critico:  number;
  result:  number;
  message: string;
}

export type AlertaEstado = 'vencido' | 'critico' | 'leve' | 'normal' | null;

export interface Posicion {
  posicion_id:      number;
  cod_posicion:     string;
  bodega:           number;
  posicion_estado:  'ocupado' | 'disponible' | 'deshabilitado';
  estado?:          1 | 3;
  reserva:          string | null;
  id_item:          number | null;
  producto:         string | null;
  cantidad:         number | null;
  unidad_medida:    string | null;
  lote:             string | null;
  fecha_vencimiento:string | null;
  dias_restantes:   number | null;
  estado_alerta:    AlertaEstado;
  result:           number;
  message:          string;
}
