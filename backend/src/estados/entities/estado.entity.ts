import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

/**
 * Catálogo de estados posibles de una solicitud. Vive en BD (no como enum en
 * código) para que agregar o renombrar un estado sea un cambio de datos, no
 * de código. Ver CLAUDE.md sección 4.1.
 */
@Entity('estados')
export class Estado {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true, length: 30 })
  nombre: string;

  @Column({ type: 'text', nullable: true })
  descripcion: string | null;
}
