import 'dotenv/config';
import * as bcrypt from 'bcryptjs';
import dataSource from './data-source';
import { Estado } from '../estados/entities/estado.entity';
import { EstadoTransicion } from '../estados/entities/estado-transicion.entity';
import { Usuario } from '../usuarios/entities/usuario.entity';
import type { Rol } from '../common/constants/roles.constant';
import { ROLES } from '../common/constants/roles.constant';

function requiredEnv(name: string): string {
  const value = process.env[name];

  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value;
}

function requiredNumberEnv(name: string): number {
  const value = Number(requiredEnv(name));

  if (!Number.isFinite(value)) {
    throw new Error(`Environment variable ${name} must be a number`);
  }

  return value;
}

const ESTADOS = [
  { nombre: 'borrador', descripcion: 'Solicitud creada, aún no enviada' },
  {
    nombre: 'enviada',
    descripcion: 'Solicitud enviada, pendiente de revisión',
  },
  { nombre: 'en_revision', descripcion: 'Un aprobador la está evaluando' },
  { nombre: 'aprobada', descripcion: 'Solicitud aprobada' },
  { nombre: 'rechazada', descripcion: 'Solicitud rechazada' },
  {
    nombre: 'vencida',
    descripcion: 'Venció sin gestionarse a tiempo (asignada por el cron)',
  },
];

const TRANSICIONES: Array<[string, string, string]> = [
  ['borrador', 'enviada', ROLES.EMPLEADO],
  ['enviada', 'en_revision', ROLES.APROBADOR],
  ['en_revision', 'aprobada', ROLES.APROBADOR],
  ['en_revision', 'rechazada', ROLES.APROBADOR],
  ['enviada', 'vencida', 'cron'],
  ['en_revision', 'vencida', 'cron'],
];

const USUARIOS: Array<{
  nombre: string;
  email: string;
  rol: Rol;
  password: string;
}> = [
  {
    nombre: 'Empleado Demo',
    email: 'empleado@demo.com',
    rol: ROLES.EMPLEADO,
    password: 'Empleado123!',
  },
  {
    nombre: 'Aprobador Demo',
    email: 'aprobador@demo.com',
    rol: ROLES.APROBADOR,
    password: 'Aprobador123!',
  },
];

const BCRYPT_SALT_ROUNDS = requiredNumberEnv('BCRYPT_SALT_ROUNDS');

async function seed() {
  await dataSource.initialize();

  const estadosRepo = dataSource.getRepository(Estado);
  const transicionesRepo = dataSource.getRepository(EstadoTransicion);
  const usuariosRepo = dataSource.getRepository(Usuario);

  const estadosPorNombre = new Map<string, Estado>();
  for (const datos of ESTADOS) {
    let estado = await estadosRepo.findOne({ where: { nombre: datos.nombre } });
    if (!estado) {
      estado = await estadosRepo.save(estadosRepo.create(datos));
      console.log(`Estado creado: ${estado.nombre}`);
    }
    estadosPorNombre.set(estado.nombre, estado);
  }

  for (const [origen, destino, rol] of TRANSICIONES) {
    const estadoOrigen = estadosPorNombre.get(origen);
    const estadoDestino = estadosPorNombre.get(destino);
    if (!estadoOrigen || !estadoDestino) continue;

    const existente = await transicionesRepo.findOne({
      where: {
        estadoOrigen: { id: estadoOrigen.id },
        estadoDestino: { id: estadoDestino.id },
      },
    });
    if (!existente) {
      await transicionesRepo.save(
        transicionesRepo.create({
          estadoOrigen,
          estadoDestino,
          rolRequerido: rol,
        }),
      );
      console.log(`Transición creada: ${origen} -> ${destino} (${rol})`);
    }
  }

  for (const datos of USUARIOS) {
    const existente = await usuariosRepo.findOne({
      where: { email: datos.email },
    });
    if (!existente) {
      const passwordHash = await bcrypt.hash(
        datos.password,
        BCRYPT_SALT_ROUNDS,
      );
      await usuariosRepo.save(
        usuariosRepo.create({
          nombre: datos.nombre,
          email: datos.email,
          rol: datos.rol,
          passwordHash,
        }),
      );
      console.log(`Usuario creado: ${datos.email}`);
    }
  }

  await dataSource.destroy();
  console.log('Seed completado.');
}

seed().catch((error: unknown) => {
  console.error('Error ejecutando el seed:', error);
  process.exit(1);
});
