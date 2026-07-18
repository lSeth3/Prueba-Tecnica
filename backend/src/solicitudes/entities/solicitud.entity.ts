import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Estado } from '../../estados/entities/estado.entity';
import { Usuario } from '../../usuarios/entities/usuario.entity';
import { TipoSolicitud } from '../enums/tipo-solicitud.enum';

@Entity('solicitudes')
export class Solicitud {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'enum', enum: TipoSolicitud, enumName: 'tipo_solicitud' })
  tipo: TipoSolicitud;

  @Column({ length: 150 })
  titulo: string;

  @Column({ type: 'text', nullable: true })
  descripcion: string | null;

  /** Recurso disputado por el reto de solapamientos, ej. "Sala A" o "Vehiculo ABC123". */
  @Column({ length: 120 })
  recurso: string;

  @Column({ name: 'fecha_inicio', type: 'timestamptz' })
  fechaInicio: Date;

  @Column({ name: 'fecha_fin', type: 'timestamptz' })
  fechaFin: Date;

  @ManyToOne(() => Estado, { nullable: false })
  @JoinColumn({ name: 'estado_id' })
  estado: Estado;

  @ManyToOne(() => Usuario, { nullable: false })
  @JoinColumn({ name: 'solicitante_id' })
  solicitante: Usuario;

  @ManyToOne(() => Usuario, { nullable: true })
  @JoinColumn({ name: 'aprobador_id' })
  aprobador: Usuario | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  // Soft delete: TypeORM excluye automáticamente las filas con este campo
  // seteado de cualquier find()/findOne() normal. "Eliminar" una solicitud no
  // borra el registro — lo marca como eliminado, conservando el histórico
  // (buena práctica: nunca perder datos que ya existieron).
  @DeleteDateColumn({ name: 'deleted_at' })
  deletedAt: Date | null;
}
