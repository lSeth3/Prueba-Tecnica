export const ROLES = {
  EMPLEADO: 'empleado',
  APROBADOR: 'aprobador',
} as const;

export type Rol = (typeof ROLES)[keyof typeof ROLES];

export interface Usuario {
  id: string;
  nombre: string;
  email: string;
  rol: Rol;
}
