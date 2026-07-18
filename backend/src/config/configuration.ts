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

export default () => ({
  port: requiredNumberEnv('PORT'),
  cors: {
    origin: requiredEnv('CORS_ORIGIN'),
  },
  database: {
    host: requiredEnv('DB_HOST'),
    port: requiredNumberEnv('DB_PORT'),
    username: requiredEnv('DB_USERNAME'),
    password: requiredEnv('DB_PASSWORD'),
    name: requiredEnv('DB_NAME'),
  },
  jwt: {
    secret: requiredEnv('JWT_SECRET'),
    expiresIn: requiredEnv('JWT_EXPIRES_IN'),
  },
  cron: {
    vencimientoHoras: requiredNumberEnv('CRON_VENCIMIENTO_HORAS'),
  },
  bcrypt: {
    saltRounds: requiredNumberEnv('BCRYPT_SALT_ROUNDS'),
  },
});
