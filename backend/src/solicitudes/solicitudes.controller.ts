import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthUser } from '../auth/types/auth-user.type';
import { ROLES } from '../common/constants/roles.constant';
import { CambiarEstadoDto } from './dto/cambiar-estado.dto';
import { CreateSolicitudDto } from './dto/create-solicitud.dto';
import { FiltroSolicitudesDto } from './dto/filtro-solicitudes.dto';
import { UpdateSolicitudDto } from './dto/update-solicitud.dto';
import { SolicitudesService } from './solicitudes.service';

@ApiTags('solicitudes')
@ApiBearerAuth()
@Controller('solicitudes')
export class SolicitudesController {
  constructor(private readonly solicitudesService: SolicitudesService) {}

  @Post()
  @Roles(ROLES.EMPLEADO)
  crear(@Body() dto: CreateSolicitudDto, @CurrentUser() usuario: AuthUser) {
    return this.solicitudesService.crear(dto, usuario);
  }

  @Get()
  listar(
    @Query() filtro: FiltroSolicitudesDto,
    @CurrentUser() usuario: AuthUser,
  ) {
    return this.solicitudesService.listar(filtro, usuario);
  }

  // Declarada antes de ":id": una ruta estática debe ir antes que una
  // dinámica con la misma cantidad de segmentos, o ":id" la interceptaría
  // (Nest/Express resuelven en el orden en que se declaran los handlers).
  @Get('conflictos')
  @Roles(ROLES.APROBADOR)
  conflictos() {
    return this.solicitudesService.detectarConflictos();
  }

  @Get(':id')
  obtenerUno(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() usuario: AuthUser,
  ) {
    return this.solicitudesService.obtenerUno(id, usuario);
  }

  @Get(':id/transiciones')
  transicionesDisponibles(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() usuario: AuthUser,
  ) {
    return this.solicitudesService.transicionesDisponibles(id, usuario);
  }

  @Patch(':id')
  @Roles(ROLES.EMPLEADO)
  actualizar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSolicitudDto,
    @CurrentUser() usuario: AuthUser,
  ) {
    return this.solicitudesService.actualizar(id, dto, usuario);
  }

  @Patch(':id/estado')
  cambiarEstado(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CambiarEstadoDto,
    @CurrentUser() usuario: AuthUser,
  ) {
    return this.solicitudesService.cambiarEstado(id, dto, usuario);
  }

  @Delete(':id')
  @Roles(ROLES.EMPLEADO)
  @HttpCode(HttpStatus.NO_CONTENT)
  eliminar(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() usuario: AuthUser,
  ) {
    return this.solicitudesService.eliminar(id, usuario);
  }
}
