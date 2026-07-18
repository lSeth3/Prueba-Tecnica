import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Rol } from '../common/constants/roles.constant';
import { Usuario } from './entities/usuario.entity';

@Injectable()
export class UsuariosService {
  constructor(
    @InjectRepository(Usuario)
    private readonly usuariosRepo: Repository<Usuario>,
  ) {}

  async porEmail(email: string): Promise<Usuario | null> {
    return this.usuariosRepo.findOne({ where: { email } });
  }

  async porId(id: string): Promise<Usuario | null> {
    return this.usuariosRepo.findOne({ where: { id } });
  }

  async crear(datos: {
    nombre: string;
    email: string;
    passwordHash: string;
    rol: Rol;
  }): Promise<Usuario> {
    const usuario = this.usuariosRepo.create(datos);
    return this.usuariosRepo.save(usuario);
  }
}
