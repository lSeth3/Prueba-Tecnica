export const ROLES = {
  EMPLEADO: 'empleado',
  APROBADOR: 'aprobador',
} as const;

export const ROLES_VALUES = [ROLES.EMPLEADO, ROLES.APROBADOR] as const;

export type Rol = (typeof ROLES_VALUES)[number];
