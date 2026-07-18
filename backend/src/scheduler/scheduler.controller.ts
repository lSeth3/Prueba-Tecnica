import { Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../auth/decorators/roles.decorator';
import { ROLES } from '../common/constants/roles.constant';
import { SchedulerService } from './scheduler.service';

@ApiTags('scheduler')
@ApiBearerAuth()
@Controller('scheduler')
export class SchedulerController {
  constructor(private readonly schedulerService: SchedulerService) {}

  /**
   * Disparo manual de la misma tarea que corre cada hora vía @Cron. Existe
   * para poder demostrarla/probarla sin esperar el reloj, y porque en
   * cualquier sistema real conviene poder forzar un job programado bajo
   * demanda (ej. tras un incidente).
   */
  @Post('marcar-vencidas')
  @Roles(ROLES.APROBADOR)
  @HttpCode(HttpStatus.OK)
  async marcarVencidasManual() {
    const marcadas = await this.schedulerService.marcarSolicitudesVencidas();
    return { marcadas };
  }
}
