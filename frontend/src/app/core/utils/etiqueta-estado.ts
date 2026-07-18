import { ROLES, Rol } from '../models/usuario.model';

// Traduce el nombre técnico del estado (el que vive en BD, ver backend
// EstadosService) a un texto claro para el usuario. Distinto por rol: para
// el empleado "enviada" significa "yo la envié"; para el aprobador, la misma
// solicitud significa "está pendiente de que yo la revise" — son lecturas
// distintas del mismo estado, no estados distintos.
const ETIQUETAS_BASE: Record<string, string> = {
  borrador: 'Borrador',
  enviada: 'Enviada',
  en_revision: 'En revisión',
  aprobada: 'Aprobada',
  rechazada: 'Rechazada',
  vencida: 'Vencida',
};

const ETIQUETAS_APROBADOR: Record<string, string> = {
  ...ETIQUETAS_BASE,
  enviada: 'Pendiente por revisar',
};

export function etiquetaEstado(nombreEstado: string, rol: Rol | undefined): string {
  const mapa = rol === ROLES.APROBADOR ? ETIQUETAS_APROBADOR : ETIQUETAS_BASE;
  return mapa[nombreEstado] ?? nombreEstado;
}
