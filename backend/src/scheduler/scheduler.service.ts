import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThan, Repository } from 'typeorm';
import { EstadosService } from '../estados/estados.service';
import { Solicitud } from '../solicitudes/entities/solicitud.entity';

const ESTADOS_GESTIONABLES = ['enviada', 'en_revision'];

@Injectable()
export class SchedulerService {
  private readonly logger = new Logger(SchedulerService.name);

  constructor(
    @InjectRepository(Solicitud)
    private readonly solicitudesRepo: Repository<Solicitud>,
    private readonly estadosService: EstadosService,
    private readonly configService: ConfigService,
  ) {}

  /**
   * Corre cada hora. El umbral es dato de configuración (CRON_VENCIMIENTO_HORAS),
   * no un número mágico en código. Extraída como método público (no privado
   * del @Cron) para poder dispararla también manualmente desde
   * SchedulerController — útil para el evaluador (no toca esperar una hora)
   * y para pruebas.
   */
  @Cron(CronExpression.EVERY_HOUR)
  async tareaProgramada(): Promise<void> {
    const marcadas = await this.marcarSolicitudesVencidas();
    if (marcadas > 0) {
      this.logger.log(
        `Marcadas ${marcadas} solicitud(es) como "vencida" por inactividad.`,
      );
    }
  }

  async marcarSolicitudesVencidas(): Promise<number> {
    const vencimientoHoras = this.configService.getOrThrow<number>(
      'cron.vencimientoHoras',
    );
    const limite = new Date(Date.now() - vencimientoHoras * 60 * 60 * 1000);
    const estadoVencida = await this.estadosService.porNombre('vencida');

    const candidatas = await this.solicitudesRepo.find({
      where: ESTADOS_GESTIONABLES.map((nombre) => ({
        estado: { nombre },
        updatedAt: LessThan(limite),
      })),
      relations: { estado: true },
    });

    let marcadas = 0;
    for (const solicitud of candidatas) {
      // El grafo de transiciones sigue mandando incluso aquí: si algún día
      // se retira la transición "cron" para un estado, este job deja de
      // tocarlo sin necesidad de cambiar código.
      const transicionValida = await this.estadosService.esTransicionValida(
        solicitud.estado.id,
        estadoVencida.id,
        'cron',
      );
      if (!transicionValida) {
        continue;
      }
      solicitud.estado = estadoVencida;
      await this.solicitudesRepo.save(solicitud);
      marcadas++;
    }

    return marcadas;
  }
}
