export interface UserMutationPayload {
  id: number;
  nombre: string;
  contrasena: string;
  rol: number;
  activo: boolean;
  creado: string;
  actualizado: string;
}

export interface UserRecord extends Omit<UserMutationPayload, 'contrasena'> {
  contrasena?: string;
  result?: number;
  message?: string;
  access_token?: string;
  refresh_token?: string;
  token_type?: string;
}

export interface UserApiResponse extends UserMutationPayload {
  result: number;
  message: string;
  access_token?: string;
  refresh_token?: string;
  token_type?: string;
}

export const USER_ROLES = [
  { value: 1, label: 'Bodega' },
  { value: 2, label: 'Administrador' },
  { value: 3, label: 'Auditor' },
  { value: 4, label: 'Supervisor' },
  { value: 5, label: 'Facturacion' },
  { value: 6, label: 'Inventarios' }
] as const;