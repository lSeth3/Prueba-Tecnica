import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { EstadosService } from './estados.service';

@ApiTags('estados')
@ApiBearerAuth()
@Controller('estados')
export class EstadosController {
  constructor(private readonly estadosService: EstadosService) {}

  @Get()
  catalogo() {
    return this.estadosService.catalogo();
  }
}
