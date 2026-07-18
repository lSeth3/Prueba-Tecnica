import { ConflictException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { ROLES } from '../common/constants/roles.constant';
import { Usuario } from '../usuarios/entities/usuario.entity';
import { UsuariosService } from '../usuarios/usuarios.service';
import { RegistroDto } from './dto/registro.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly usuariosService: UsuariosService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async validateUser(email: string, password: string): Promise<Usuario | null> {
    const usuario = await this.usuariosService.porEmail(email);
    if (!usuario) {
      return null;
    }
    const passwordValida = await bcrypt.compare(password, usuario.passwordHash);
    return passwordValida ? usuario : null;
  }

  login(usuario: Usuario) {
    const payload = { sub: usuario.id, email: usuario.email, rol: usuario.rol };
    return {
      accessToken: this.jwtService.sign(payload),
      usuario: {
        id: usuario.id,
        nombre: usuario.nombre,
        email: usuario.email,
        rol: usuario.rol,
      },
    };
  }

  /**
   * Pensado para crear usuarios de prueba (ej. otro "empleado" desde Swagger,
   * para verificar aislamiento de datos entre solicitantes) — no hay un rol
   * "admin" en este dominio que aprovisione cuentas por otro camino.
   */
  async registrar(dto: RegistroDto): Promise<Usuario> {
    const existente = await this.usuariosService.porEmail(dto.email);
    if (existente) {
      throw new ConflictException('Ya existe un usuario con ese correo');
    }

    const saltRounds =
      this.configService.getOrThrow<number>('bcrypt.saltRounds');
    const passwordHash = await bcrypt.hash(dto.password, saltRounds);

    return this.usuariosService.crear({
      nombre: dto.nombre,
      email: dto.email,
      passwordHash,
      rol: dto.rol ?? ROLES.EMPLEADO,
    });
  }
}
