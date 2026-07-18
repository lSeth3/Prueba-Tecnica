import { IsEnum, IsOptional, IsString } from 'class-validator';
import { TipoSolicitud } from '../enums/tipo-solicitud.enum';

export class FiltroSolicitudesDto {
  @IsOptional()
  @IsString()
  estado?: string;

  @IsOptional()
  @IsEnum(TipoSolicitud)
  tipo?: TipoSolicitud;
}
