import { ClassSerializerInterceptor, Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory, Reflector } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';

function parseCorsOrigin(origin: string): string | string[] {
  const origins = origin
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);

  return origins.length === 1 ? origins[0] : origins;
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);
  app.enableCors({
    origin: parseCorsOrigin(config.getOrThrow<string>('cors.origin')),
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalInterceptors(new ClassSerializerInterceptor(app.get(Reflector)));

  const document = SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .setTitle('Gestión de Solicitudes — API')
      .setDescription(
        'Endpoints de autenticación, solicitudes, estados y automatización. Usa "Authorize" con el ' +
          'accessToken devuelto por POST /auth/login para probar rutas protegidas.',
      )
      .setVersion('1.0')
      .addBearerAuth()
      .build(),
  );
  SwaggerModule.setup('docs', app, document);

  const port = config.getOrThrow<number>('port');
  await app.listen(port);
  Logger.log(`Backend corriendo en el puerto ${port}`, 'Bootstrap');
}
void bootstrap();
