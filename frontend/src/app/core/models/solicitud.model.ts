import { Estado } from './estado.model';
import { Usuario } from './usuario.model';

// Coincide con el enum TipoSolicitud del backend. A diferencia de los
// "estados" (que sí viven en BD, ver Estado), el tipo de solicitud no es
// data-driven a propósito: son 3 categorías fijas del dominio, no una regla
// de negocio que vaya a cambiar con frecuencia.
export const TIPOS_SOLICITUD = ['transporte', 'permiso', 'insumo'] as const;
export type TipoSolicitud = (typeof TIPOS_SOLICITUD)[number];

export interface Solicitud {
  id: string;
  tipo: TipoSolicitud;
  titulo: string;
  descripcion: string | null;
  recurso: string;
  fechaInicio: string;
  fechaFin: string;
  estado: Estado;
  solicitante: Usuario;
  aprobador: Usuario | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateSolicitudDto {
  tipo: TipoSolicitud;
  titulo: string;
  descripcion?: string;
  recurso: string;
  fechaInicio: string;
  fechaFin: string;
}

export type UpdateSolicitudDto = Partial<CreateSolicitudDto>;

export interface FiltroSolicitudes {
  estado?: string;
  tipo?: TipoSolicitud;
}

export interface ConflictoSolapamiento {
  a: Solicitud;
  b: Solicitud;
}
