import { IsNotEmpty, IsString } from 'class-validator';

export class CambiarEstadoDto {
  /** Nombre del estado destino (ej. "enviada"). Se valida en runtime contra
   * el catálogo en BD, no contra un enum de código — ver EstadosService. */
  @IsString()
  @IsNotEmpty()
  nuevoEstado: string;
}
