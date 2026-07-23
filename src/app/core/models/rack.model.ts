export type TipoReserva = 'abastecimiento' | 'picking' | 'complementario';
export type Bodega = 1 | 2 | 3;
export type EstadoPosicion = 1 | 3;

export interface NivelConfig {
  nivel: number;
  tipoReserva: TipoReserva;
}

export interface PosicionRack {
  cod_posicion: string;
  nivel?: number;
  posicion?: number;
  reserva: TipoReserva;
  estado: EstadoPosicion;
  bodega?: Bodega;
}

export interface CreateRackRequest {
  codigoRack: string;
  nivelesMaximos: number;
  posicionesPorNivel: number;
  bodega: Bodega;
  posiciones: PosicionRack[];
}

export interface CreateRackResponse {
  detail?: string;
  message?: string;
}
