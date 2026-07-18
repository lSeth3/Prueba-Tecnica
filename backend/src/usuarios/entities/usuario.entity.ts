import { Exclude } from 'class-transformer';
import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { ROLES_VALUES } from '../../common/constants/roles.constant';
import type { Rol } from '../../common/constants/roles.constant';

@Entity('usuarios')
export class Usuario {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ length: 120 })
  nombre: string;

  @Column({ unique: true })
  email: string;

  // Nunca debe salir en una respuesta HTTP; excluido por ClassSerializerInterceptor (ver main.ts).
  @Exclude()
  @Column({ name: 'password_hash' })
  passwordHash: string;

  @Column({ type: 'enum', enum: ROLES_VALUES, enumName: 'rol_usuario' })
  rol: Rol;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
