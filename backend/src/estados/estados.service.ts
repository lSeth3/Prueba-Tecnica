import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Estado } from './entities/estado.entity';
import { EstadoTransicion } from './entities/estado-transicion.entity';

@Injectable()
export class EstadosService {
  constructor(
    @InjectRepository(Estado)
    private readonly estadosRepo: Repository<Estado>,
    @InjectRepository(EstadoTransicion)
    private readonly transicionesRepo: Repository<EstadoTransicion>,
  ) {}

  async catalogo(): Promise<Estado[]> {
    return this.estadosRepo.find({ order: { id: 'ASC' } });
  }

  async porNombre(nombre: string): Promise<Estado> {
    const estado = await this.estadosRepo.findOne({ where: { nombre } });
    if (!estado) {
      throw new NotFoundException(
        `Estado "${nombre}" no existe en el catálogo`,
      );
    }
    return estado;
  }

  /**
   * Consulta `estado_transiciones` en vez de un switch en código: agregar o
   * quitar una transición permitida es un cambio de datos (seed), no de
   * código. Ver CLAUDE.md sección 4.1.
   */
  async esTransicionValida(
    origenId: number,
    destinoId: number,
    rol: string,
  ): Promise<boolean> {
    return this.transicionesRepo.exists({
      where: {
        estadoOrigen: { id: origenId },
        estadoDestino: { id: destinoId },
        rolRequerido: rol,
      },
    });
  }

  async transicionesDesde(estadoId: number): Promise<EstadoTransicion[]> {
    return this.transicionesRepo.find({
      where: { estadoOrigen: { id: estadoId } },
    });
  }
}
