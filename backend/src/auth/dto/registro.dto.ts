import {
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { ROLES_VALUES } from '../../common/constants/roles.constant';
import type { Rol } from '../../common/constants/roles.constant';

export class RegistroDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  nombre: string;

  @IsEmail()
  email: string;

  @IsString()
  @MinLength(6)
  password: string;

  // Opcional: por defecto 'empleado'. Se permite elegir el rol aquí porque no
  // existe un rol "admin" que aprovisione cuentas — este endpoint existe
  // sobre todo para crear usuarios de prueba (ver README/REPASO).
  @IsOptional()
  @IsEnum(ROLES_VALUES)
  rol?: Rol;
}
