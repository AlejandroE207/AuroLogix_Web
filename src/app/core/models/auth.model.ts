export interface LoginRequest  { name: string; password: string; }
export interface LoginResponse { access_token: string; refresh_token: string; token_type: string; }

export interface TokenPayload {
  user_id: number;
  nombre:  string;
  rol:     number;
  activo:  boolean;
  exp:     number;
  type:    string;
  iat:     number;
}

export const ROL = {
  BODEGA:       1,
  ADMIN:        2,
  AUDITOR:      3,
  SUPERVISOR:   4,
  FACTURACION:  5
} as const;

export const ROL_LABELS: Record<number, string> = {
  1: 'Bodega', 2: 'Administrador', 3: 'Auditor', 4: 'Supervisor', 5: 'Facturación'
};
