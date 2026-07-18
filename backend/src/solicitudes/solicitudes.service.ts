import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsRelations, FindOptionsWhere, Repository } from 'typeorm';
import type { AuthUser } from '../auth/types/auth-user.type';
import { ROLES } from '../common/constants/roles.constant';
import {
  ConflictoSolapamiento,
  detectarSolapamientos,
} from '../common/utils/detectar-solapamientos';
import { EstadoTransicion } from '../estados/entities/estado-transicion.entity';
import { EstadosService } from '../estados/estados.service';
import { CambiarEstadoDto } from './dto/cambiar-estado.dto';
import { CreateSolicitudDto } from './dto/create-solicitud.dto';
import { FiltroSolicitudesDto } from './dto/filtro-solicitudes.dto';
import { UpdateSolicitudDto } from './dto/update-solicitud.dto';
import { Solicitud } from './entities/solicitud.entity';

const RELACIONES: FindOptionsRelations<Solicitud> = {
  estado: true,
  solicitante: true,
  aprobador: true,
};

@Injectable()
export class SolicitudesService {
  constructor(
    @InjectRepository(Solicitud)
    private readonly solicitudesRepo: Repository<Solicitud>,
    private readonly estadosService: EstadosService,
  ) {}

  async crear(
    dto: CreateSolicitudDto,
    solicitante: AuthUser,
  ): Promise<Solicitud> {
    const fechaInicio = new Date(dto.fechaInicio);
    const fechaFin = new Date(dto.fechaFin);
    this.validarRangoFechas(fechaInicio, fechaFin);

    const estadoInicial = await this.estadosService.porNombre('borrador');
    const solicitud = this.solicitudesRepo.create({
      tipo: dto.tipo,
      titulo: dto.titulo,
      descripcion: dto.descripcion ?? null,
      recurso: dto.recurso,
      fechaInicio,
      fechaFin,
      estado: estadoInicial,
      solicitante: { id: solicitante.id },
    });
    return this.solicitudesRepo.save(solicitud);
  }

  async listar(
    filtro: FiltroSolicitudesDto,
    usuarioActual: AuthUser,
  ): Promise<Solicitud[]> {
    const where: FindOptionsWhere<Solicitud> = {};
    if (filtro.tipo) {
      where.tipo = filtro.tipo;
    }
    if (filtro.estado) {
      where.estado = { nombre: filtro.estado };
    }
    // Un empleado solo ve sus propias solicitudes; el aprobador ve todas (las gestiona).
    if (usuarioActual.rol === ROLES.EMPLEADO) {
      where.solicitante = { id: usuarioActual.id };
    }
    return this.solicitudesRepo.find({
      where,
      relations: RELACIONES,
      order: { createdAt: 'DESC' },
    });
  }

  /**
   * Reto de lógica: reutiliza la función aislada `detectarSolapamientos`
   * (ver src/common/utils) con datos reales. Se excluyen `rechazada` y
   * `vencida` porque esas solicitudes ya no representan una reclamación
   * vigente sobre el recurso — es una decisión de negocio, no del algoritmo.
   */
  async detectarConflictos(): Promise<ConflictoSolapamiento<Solicitud>[]> {
    const solicitudes = await this.solicitudesRepo.find({
      relations: RELACIONES,
    });
    const vigentes = solicitudes.filter(
      (solicitud) =>
        !['rechazada', 'vencida'].includes(solicitud.estado.nombre),
    );
    return detectarSolapamientos(vigentes);
  }

  async obtenerUno(id: string, usuarioActual: AuthUser): Promise<Solicitud> {
    const solicitud = await this.solicitudesRepo.findOne({
      where: { id },
      relations: RELACIONES,
    });
    if (!solicitud) {
      throw new NotFoundException(`Solicitud ${id} no encontrada`);
    }
    this.verificarAcceso(solicitud, usuarioActual);
    return solicitud;
  }

  async actualizar(
    id: string,
    dto: UpdateSolicitudDto,
    usuarioActual: AuthUser,
  ): Promise<Solicitud> {
    const solicitud = await this.obtenerUno(id, usuarioActual);
    if (solicitud.estado.nombre !== 'borrador') {
      throw new ConflictException(
        'Solo se puede editar una solicitud en estado "borrador"',
      );
    }

    const fechaInicio = dto.fechaInicio
      ? new Date(dto.fechaInicio)
      : solicitud.fechaInicio;
    const fechaFin = dto.fechaFin ? new Date(dto.fechaFin) : solicitud.fechaFin;
    this.validarRangoFechas(fechaInicio, fechaFin);

    Object.assign(solicitud, {
      tipo: dto.tipo ?? solicitud.tipo,
      titulo: dto.titulo ?? solicitud.titulo,
      descripcion: dto.descripcion ?? solicitud.descripcion,
      recurso: dto.recurso ?? solicitud.recurso,
      fechaInicio,
      fechaFin,
    });
    return this.solicitudesRepo.save(solicitud);
  }

  async cambiarEstado(
    id: string,
    dto: CambiarEstadoDto,
    usuarioActual: AuthUser,
  ): Promise<Solicitud> {
    const solicitud = await this.obtenerUno(id, usuarioActual);
    const nuevoEstado = await this.estadosService.porNombre(dto.nuevoEstado);

    const transicionValida = await this.estadosService.esTransicionValida(
      solicitud.estado.id,
      nuevoEstado.id,
      usuarioActual.rol,
    );
    if (!transicionValida) {
      throw new ConflictException(
        `No es posible pasar de "${solicitud.estado.nombre}" a "${nuevoEstado.nombre}" con el rol "${usuarioActual.rol}"`,
      );
    }

    solicitud.estado = nuevoEstado;
    if (usuarioActual.rol === ROLES.APROBADOR) {
      solicitud.aprobador = { id: usuarioActual.id } as Solicitud['aprobador'];
    }
    return this.solicitudesRepo.save(solicitud);
  }

  async transicionesDisponibles(
    id: string,
    usuarioActual: AuthUser,
  ): Promise<EstadoTransicion[]> {
    const solicitud = await this.obtenerUno(id, usuarioActual);
    const todas = await this.estadosService.transicionesDesde(
      solicitud.estado.id,
    );
    return todas.filter(
      (transicion) => transicion.rolRequerido === usuarioActual.rol,
    );
  }

  async eliminar(id: string, usuarioActual: AuthUser): Promise<void> {
    const solicitud = await this.obtenerUno(id, usuarioActual);
    if (solicitud.estado.nombre !== 'borrador') {
      throw new ConflictException(
        'Solo se puede eliminar una solicitud en estado "borrador"',
      );
    }
    // Soft delete: conserva la fila (deleted_at), TypeORM la excluye sola de
    // los find()/findOne() normales de aquí en adelante.
    await this.solicitudesRepo.softRemove(solicitud);
  }

  private verificarAcceso(solicitud: Solicitud, usuarioActual: AuthUser): void {
    if (
      usuarioActual.rol === ROLES.EMPLEADO &&
      solicitud.solicitante.id !== usuarioActual.id
    ) {
      throw new ForbiddenException(
        'No puedes acceder a solicitudes de otro empleado',
      );
    }
  }

  /** Regla de negocio (no de formato): vive aquí y no en el DTO porque en
   * una edición parcial puede llegar solo una de las dos fechas, y hay que
   * compararla contra el valor final combinado con lo ya guardado. */
  private validarRangoFechas(fechaInicio: Date, fechaFin: Date): void {
    if (fechaFin <= fechaInicio) {
      throw new BadRequestException(
        'fechaFin debe ser posterior a fechaInicio',
      );
    }
  }
}
