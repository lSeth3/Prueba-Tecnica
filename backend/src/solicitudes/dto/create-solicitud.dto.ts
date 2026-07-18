import {
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { TipoSolicitud } from '../enums/tipo-solicitud.enum';

export class CreateSolicitudDto {
  @IsEnum(TipoSolicitud)
  tipo: TipoSolicitud;

  @IsString()
  @IsNotEmpty()
  @MinLength(5, { message: 'El título debe tener al menos 5 caracteres' })
  @MaxLength(150)
  titulo: string;

  @IsOptional()
  @IsString()
  descripcion?: string;

  @IsString()
  @IsNotEmpty()
  @MinLength(3, { message: 'El recurso debe tener al menos 3 caracteres' })
  @MaxLength(120)
  recurso: string;

  @IsDateString()
  fechaInicio: string;

  @IsDateString()
  fechaFin: string;
}
