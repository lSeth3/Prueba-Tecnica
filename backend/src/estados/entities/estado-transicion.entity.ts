import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { Estado } from './estado.entity';

/**
 * Grafo de transiciones válidas entre estados. `rolRequerido` es texto libre
 * a propósito ('empleado' | 'aprobador' | 'cron') en vez de un enum de
 * código: el conjunto de transiciones permitidas es dato seedeable, no lógica
 * embebida en un switch. Ver CLAUDE.md sección 4.1.
 */
@Entity('estado_transiciones')
@Unique(['estadoOrigen', 'estadoDestino'])
export class EstadoTransicion {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Estado, { eager: true, nullable: false })
  @JoinColumn({ name: 'estado_origen_id' })
  estadoOrigen: Estado;

  @ManyToOne(() => Estado, { eager: true, nullable: false })
  @JoinColumn({ name: 'estado_destino_id' })
  estadoDestino: Estado;

  @Column({ name: 'rol_requerido', length: 20 })
  rolRequerido: string;
}
