import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Estado } from './entities/estado.entity';
import { EstadoTransicion } from './entities/estado-transicion.entity';
import { EstadosController } from './estados.controller';
import { EstadosService } from './estados.service';

@Module({
  imports: [TypeOrmModule.forFeature([Estado, EstadoTransicion])],
  controllers: [EstadosController],
  providers: [EstadosService],
  exports: [EstadosService],
})
export class EstadosModule {}
