# REPASO.md — Guía de repaso para sustentar el proyecto

Este documento es para ti, no para el evaluador: aquí se explica **cómo funciona todo, dónde está cada
pieza en el código, por qué se tomó cada decisión, y qué preguntas te pueden hacer** en la entrevista/
sustentación. Se actualiza cada vez que se agrega o cambia algo importante — la última sección
("Historial de avances") lleva el registro cronológico de qué se añadió y qué deberías repasar de cada
parte.

No memorices esto de memoria: **entiende el porqué de cada decisión**, porque es lo que te van a preguntar.
Si te preguntan algo y no sabes, es mejor decir "no lo pensé, pero lo haría así..." que inventar.

---

## Índice

1. [Resumen ejecutivo](#1-resumen-ejecutivo)
2. [Arquitectura general y stack](#2-arquitectura-general-y-stack)
3. [La idea central: estados como datos, no como código](#3-la-idea-central-estados-como-datos-no-como-código)
4. [Autenticación y autorización (JWT + Guards)](#4-autenticación-y-autorización-jwt--guards)
5. [Módulo de Solicitudes (CRUD + máquina de estados)](#5-módulo-de-solicitudes-crud--máquina-de-estados)
6. [Automatización: cron de vencidas](#6-automatización-cron-de-vencidas)
7. [Reto de lógica: detección de solapamientos](#7-reto-de-lógica-detección-de-solapamientos)
8. [Frontend Angular](#8-frontend-angular)
9. [Flujo completo de una petición, paso a paso](#9-flujo-completo-de-una-petición-paso-a-paso)
10. [Decisiones y supuestos (resumen para hablar de "criterio")](#10-decisiones-y-supuestos)
11. [Glosario de términos técnicos](#11-glosario-de-términos-técnicos)
12. [Banco de preguntas probables + respuestas](#12-banco-de-preguntas-probables--respuestas)
13. [Historial de avances (para repasar qué es nuevo)](#13-historial-de-avances)

---

## 1. Resumen ejecutivo

Es un sistema de **Gestión de Solicitudes** (transporte, permiso, insumo): un empleado crea una solicitud,
pasa por una máquina de estados (`borrador → enviada → en_revision → aprobada/rechazada`, más un estado
`vencida` que asigna automáticamente un cron), y un aprobador la gestiona. Backend en **NestJS +
PostgreSQL + TypeORM**, con autenticación **JWT** real, una **tarea programada** que vence solicitudes
inactivas, y un **reto de lógica** aislado (detección de solapamientos de recursos).

La idea que atraviesa todo el diseño: **el "quién puede hacer qué transición de estado" no está escrito en
un `if` en el código — está en una tabla de la base de datos.** Esa es la decisión más importante de todo
el proyecto y la que más vale la pena saber explicar bien (sección 3).

---

## 2. Arquitectura general y stack

```
backend/  (NestJS + TypeORM + PostgreSQL)
├── auth/          → login JWT, guards globales, roles
├── estados/        → catálogo de estados + transiciones (el corazón del diseño)
├── usuarios/        → entidad Usuario + servicio básico
├── solicitudes/      → CRUD + máquina de estados + reto de lógica conectado
├── scheduler/       → cron que marca solicitudes vencidas
├── common/         → utilidades compartidas (roles, detección de solapamientos)
├── database/        → configuración de TypeORM, migraciones, seed
└── config/         → lectura tipada de variables de entorno

frontend/ (Angular)  → login, listado, filtros, formulario, detalle y conflictos
docker-compose.yml   → frontend + backend + postgres
```

**Stack y por qué** (para si te preguntan "¿por qué elegiste X?"):

| Pieza               | Elegido                                  | Por qué                                                                                                                                                                                                                                     |
| ------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Backend             | NestJS 11                                | Pedido explícito de la prueba. Arquitectura modular con inyección de dependencias "de fábrica" (como Angular/Spring), obliga a organizar el código en capas.                                                                                |
| Base de datos       | PostgreSQL 17                            | BD real (no en memoria) para demostrar una capa de datos genuina: migraciones, relaciones, tipos `enum` nativos.                                                                                                                            |
| ORM                 | TypeORM                                  | Integración oficial con Nest (`@nestjs/typeorm`), soporta migraciones versionadas.                                                                                                                                                          |
| Contenedores        | Docker Compose                           | El evaluador levanta todo con un solo comando; además es un bonus explícito de la prueba.                                                                                                                                                   |
| Auth                | JWT (`@nestjs/jwt` + `@nestjs/passport`) | Stateless (no depende de sesiones en servidor), estándar de facto para APIs REST.                                                                                                                                                           |
| Hash de contraseñas | `bcryptjs` (no `bcrypt`)                 | `bcrypt` compila código nativo (C++) en la instalación; eso puede romperse en otra máquina/arquitectura (justo lo que le pasaría al evaluador). `bcryptjs` es JavaScript puro, mismo resultado, cero riesgo de "en mi máquina sí funciona". |
| Automatización      | Cron nativo de Nest (`@nestjs/schedule`) | La prueba menciona N8N/RPA/Python como opciones, pero un cron nativo bien diseñado (lógica en su propio servicio, testeable, sin acoplarse a infraestructura externa) es igual de válido y más simple de levantar para el evaluador.        |

---

## 3. La idea central: estados como datos, no como código

### El problema que resuelve

Sin esta decisión, uno normalmente escribiría algo así en el código:

```typescript
// ❌ Enfoque "normal": estados y reglas quemados en código
enum EstadoSolicitud {
  BORRADOR,
  ENVIADA,
  EN_REVISION,
  APROBADA,
  RECHAZADA,
}

function esTransicionValida(actual, nuevo, rol) {
  if (actual === "borrador" && nuevo === "enviada" && rol === "empleado")
    return true;
  if (actual === "enviada" && nuevo === "en_revision" && rol === "aprobador")
    return true;
  // ...un if por cada regla, para siempre
}
```

El problema: si mañana el negocio pide un estado nuevo (ej. `"en_espera_de_documentos"`) o una regla nueva
(ej. "un supervisor también puede aprobar"), hay que **tocar código, recompilar y desplegar**.

### La solución implementada

Dos tablas en PostgreSQL:

- **`estados`** — catálogo. Archivo: [`backend/src/estados/entities/estado.entity.ts`](backend/src/estados/entities/estado.entity.ts). Columnas: `id`, `nombre` (`borrador`, `enviada`, `en_revision`, `aprobada`, `rechazada`, `vencida`), `descripcion`.
- **`estado_transiciones`** — el grafo de "qué transición es válida y quién la puede hacer". Archivo: [`backend/src/estados/entities/estado-transicion.entity.ts`](backend/src/estados/entities/estado-transicion.entity.ts). Columnas: `estado_origen_id`, `estado_destino_id`, `rol_requerido` (`'empleado'` | `'aprobador'` | `'cron'`).

Ambas se pueblan en el **seed** ([`backend/src/database/seed.ts`](backend/src/database/seed.ts)), no en una migración de esquema — porque son _datos_, no estructura.

**La función que hace la magia** está en [`backend/src/estados/estados.service.ts:35`](backend/src/estados/estados.service.ts) — `esTransicionValida(origenId, destinoId, rol)`:

```typescript
async esTransicionValida(origenId: number, destinoId: number, rol: string): Promise<boolean> {
  return this.transicionesRepo.exists({
    where: { estadoOrigen: { id: origenId }, estadoDestino: { id: destinoId }, rolRequerido: rol },
  });
}
```

Es literalmente: "¿existe una fila en `estado_transiciones` que diga que se puede pasar de A a B con este
rol?". Si la respuesta es sí, se permite; si no, se rechaza con un 409. **No hay ningún `if/switch` con
reglas de negocio — es una consulta a una tabla.**

### Por qué esto importa para la entrevista

Si te preguntan "¿cómo agregarías un estado nuevo?", la respuesta correcta es: **"con un INSERT, no con un
deploy"** — insertas una fila en `estados` y las filas necesarias en `estado_transiciones`, y el sistema ya
lo entiende. Ningún archivo `.ts` cambia.

El `rol_requerido = 'cron'` es el mismo mecanismo reutilizado para el scheduler (sección 6): el cron
"tiene" el rol `'cron'`, y solo puede hacer las transiciones que el seed le haya dado permiso de hacer
(`enviada → vencida`, `en_revision → vencida`).

---

## 4. Autenticación y autorización (JWT + Guards)

### El flujo completo

1. `POST /auth/login` con `{ email, password }` → [`backend/src/auth/auth.controller.ts:23`](backend/src/auth/auth.controller.ts).
2. [`AuthService.validateUser`](backend/src/auth/auth.service.ts:14) busca el usuario por email y compara la contraseña con `bcrypt.compare()` contra el hash guardado.
3. Si es válida, [`AuthService.login`](backend/src/auth/auth.service.ts) firma un JWT con el payload `{ sub: usuario.id, email, rol }` y lo devuelve junto con los datos del usuario.
4. El frontend guarda ese token y lo manda en cada petición como header `Authorization: Bearer <token>`.
5. En cada petición entrante, un **Guard global** (`JwtAuthGuard`) intercepta la request, valida el token, y si es válido, "cuelga" el usuario decodificado en `request.user`.

### Guards: la pieza clave de NestJS aquí

Un **Guard** es una clase que Nest ejecuta _antes_ de que la petición llegue al controller, y decide si se
permite continuar o no (devuelve `true`/`false`, o lanza una excepción).

- [`JwtAuthGuard`](backend/src/auth/guards/jwt-auth.guard.ts:11) — valida que el JWT sea válido y no haya expirado. Registrado como **guard global** (`APP_GUARD`, ver [`backend/src/auth/auth.module.ts:37`](backend/src/auth/auth.module.ts)), lo que significa que **toda ruta de la API exige un JWT válido por defecto**.
- [`RolesGuard`](backend/src/auth/guards/roles.guard.ts:11) — también global. Revisa si el endpoint tiene un decorador `@Roles(...)`; si lo tiene, exige que el rol del usuario coincida.

**Decisión de diseño importante:** que la protección sea _por defecto_ (opt-out) y no _por defecto abierta_
(opt-in). Es decir, si mañana alguien agrega un endpoint nuevo y se olvida de pensar en seguridad, **ese
endpoint queda protegido igual** — hay que marcarlo explícitamente con `@Public()` para que sea accesible
sin login. Esto es más seguro que el enfoque contrario (proteger uno por uno y arriesgarte a olvidar
alguno).

- `@Public()` ([`backend/src/auth/decorators/public.decorator.ts`](backend/src/auth/decorators/public.decorator.ts)) — usado solo en `POST /auth/login` y en `GET /` (health check).
- `@Roles('empleado' | 'aprobador')` ([`backend/src/auth/decorators/roles.decorator.ts`](backend/src/auth/decorators/roles.decorator.ts)) — usado en endpoints que solo un rol puede ejecutar (ej. crear una solicitud es solo de `empleado`).
- `@CurrentUser()` ([`backend/src/auth/decorators/current-user.decorator.ts`](backend/src/auth/decorators/current-user.decorator.ts)) — decorador que extrae el usuario ya autenticado de la request, para usarlo en el controller sin repetir código.

### Un bug de seguridad real que encontré y arreglé

Al principio, cuando una `Solicitud` incluía su `solicitante`/`aprobador` en la respuesta JSON, **se
filtraba el `password_hash` completo** del usuario. Lo arreglé con:

- `@Exclude()` de `class-transformer` sobre el campo `passwordHash` en [`backend/src/usuarios/entities/usuario.entity.ts`](backend/src/usuarios/entities/usuario.entity.ts).
- `ClassSerializerInterceptor` registrado globalmente en [`backend/src/main.ts`](backend/src/main.ts).

**Esta es una excelente historia para contar en la entrevista** si preguntan "cuéntame de un bug que hayas
encontrado": lo detecté yo mismo revisando la respuesta real de un curl, no me lo señaló nadie, y lo
corregí de raíz (a nivel de serialización global, no parchando cada respuesta a mano).

### Swagger y el endpoint de registro (agregados para poder probar la API desde el navegador)

- **Swagger UI en `/docs`** (`@nestjs/swagger`, configurado en [`backend/src/main.ts`](backend/src/main.ts)):
  permite explorar y ejecutar cualquier endpoint desde el navegador sin Postman/curl. Se agregó
  `"plugins": ["@nestjs/swagger"]` en `nest-cli.json` para que infiera el esquema de los DTOs por reflexión
  de tipos, sin tener que decorar cada campo con `@ApiProperty()` a mano. Para probar rutas protegidas: botón
  "Authorize" con el `accessToken` de `POST /auth/login`.
- **`POST /auth/registro`** (público) — no existía forma de crear usuarios fuera del seed. Crea un usuario
  (rol `empleado` por defecto, elegible) validando email único (409 si ya existe). Pensado explícitamente
  para poder crear un segundo empleado desde Swagger y comprobar con tus propios ojos el aislamiento de
  datos entre solicitantes (cada empleado solo ve las suyas — ver sección 5).

---

## 5. Módulo de Solicitudes (CRUD + máquina de estados)

Archivo principal: [`backend/src/solicitudes/solicitudes.service.ts`](backend/src/solicitudes/solicitudes.service.ts). Controller: [`backend/src/solicitudes/solicitudes.controller.ts`](backend/src/solicitudes/solicitudes.controller.ts).

### Endpoints

| Método | Ruta                            | Rol                                   | Qué hace                                                                                                                                                                             |
| ------ | ------------------------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| POST   | `/solicitudes`                  | `empleado`                            | Crea en estado `borrador`. Línea 37 del service.                                                                                                                                     |
| GET    | `/solicitudes`                  | cualquiera                            | Lista con filtros `?estado=&tipo=`. Empleado ve solo las suyas; aprobador ve todas. Línea 59.                                                                                        |
| GET    | `/solicitudes/conflictos`       | `aprobador`                           | El reto de lógica conectado a datos reales (sección 7). Línea 87.                                                                                                                    |
| GET    | `/solicitudes/:id`              | cualquiera (dueño o aprobador)        | Línea 98.                                                                                                                                                                            |
| GET    | `/solicitudes/:id/transiciones` | cualquiera                            | Devuelve solo las transiciones que el rol del usuario puede ejecutar desde el estado actual — para que el frontend pinte botones sin reimplementar la máquina de estados. Línea 165. |
| PATCH  | `/solicitudes/:id`              | `empleado`, dueño, solo en `borrador` | Edición parcial. Línea 110.                                                                                                                                                          |
| PATCH  | `/solicitudes/:id/estado`       | según la tabla `estado_transiciones`  | El endpoint central (ver abajo). Línea 139.                                                                                                                                          |
| DELETE | `/solicitudes/:id`              | `empleado`, dueño, solo en `borrador` | Línea 178.                                                                                                                                                                           |

### El endpoint central: `cambiarEstado`

```typescript
async cambiarEstado(id: string, dto: CambiarEstadoDto, usuarioActual: AuthUser) {
  const solicitud = await this.obtenerUno(id, usuarioActual);
  const nuevoEstado = await this.estadosService.porNombre(dto.nuevoEstado);

  const transicionValida = await this.estadosService.esTransicionValida(
    solicitud.estado.id, nuevoEstado.id, usuarioActual.rol,
  );
  if (!transicionValida) throw new ConflictException(/* ... */);

  solicitud.estado = nuevoEstado;
  if (usuarioActual.rol === 'aprobador') {
    solicitud.aprobador = { id: usuarioActual.id } as Solicitud['aprobador'];
  }
  return this.solicitudesRepo.save(solicitud);
}
```

Fíjate que **no hay ningún `if` de negocio aquí** — solo llama a `esTransicionValida` (sección 3) y confía
en lo que la BD le diga. Si mañana cambia una regla de negocio, este código no cambia.

### Control de acceso (ownership)

[`verificarAcceso`](backend/src/solicitudes/solicitudes.service.ts) (método privado): si el usuario es
`empleado` y no es el dueño de la solicitud, lanza `403 Forbidden`. El `aprobador` puede ver cualquiera
(tiene que poder gestionarlas).

### Por qué estos códigos HTTP y no otros

- **404** — la solicitud no existe.
- **403** — existe, pero no es tuya (problema de _quién eres_).
- **409** — existe, es tuya, pero la operación no es válida _en su estado actual_ (problema de _estado_, no de identidad). Ej: intentar editar una solicitud ya aprobada, o saltar de `borrador` a `aprobada` directamente.
- **400** — el payload que mandaste está mal formado (ej. `fechaFin` antes que `fechaInicio`).

Esta distinción demuestra que pensaste la semántica HTTP, no que todo devuelve `400` o `500` genérico.

### Un detalle sutil que vale la pena explicar si preguntan

La validación `fechaFin > fechaInicio` **no está en el DTO** (con un decorador de `class-validator`), está
en el **servicio** ([`validarRangoFechas`](backend/src/solicitudes/solicitudes.service.ts)). Razón: en una
edición parcial (`PATCH`) el usuario puede mandar solo `fechaFin` sin repetir `fechaInicio` — un validador
de DTO no tiene forma de saber cuál es el valor "final" combinando lo nuevo con lo que ya estaba guardado.
El servicio sí tiene ese contexto.

### Eliminar una solicitud es un soft delete, no un DELETE de verdad

`Solicitud` tiene una columna `@DeleteDateColumn({ name: 'deleted_at' })`
([`solicitud.entity.ts`](backend/src/solicitudes/entities/solicitud.entity.ts)). `eliminar()` llama a
`solicitudesRepo.softRemove(solicitud)` en vez de `.remove(solicitud)` — TypeORM hace un `UPDATE ...
SET deleted_at = now()` en vez de un `DELETE`, y **automáticamente excluye** cualquier fila con
`deleted_at` no nulo de todos los `find()`/`findOne()` normales (no hubo que tocar `listar` ni
`obtenerUno` para que dejen de mostrarla). Es la manera idiomática de hacer soft delete con TypeORM, sin
reinventar una columna `activo: boolean` y acordarte de filtrarla a mano en cada query.

**Por qué importa:** una vez que una solicitud existió (fue aprobada, rechazada, gestionada por alguien),
borrar la fila de verdad destruye el histórico para siempre. El soft delete conserva el dato — si algún día
se necesita auditar "¿qué pasó con esta solicitud?", sigue estando en la BD, solo que invisible para el uso
normal de la aplicación.

---

## 6. Automatización: cron de vencidas

Archivo: [`backend/src/scheduler/scheduler.service.ts`](backend/src/scheduler/scheduler.service.ts).

```typescript
@Cron(CronExpression.EVERY_HOUR)
async tareaProgramada(): Promise<void> {
  const marcadas = await this.marcarSolicitudesVencidas();
  if (marcadas > 0) this.logger.log(`Marcadas ${marcadas} solicitud(es)...`);
}

async marcarSolicitudesVencidas(): Promise<number> {
  const vencimientoHoras = this.configService.get<number>('cron.vencimientoHoras', 48);
  const limite = new Date(Date.now() - vencimientoHoras * 60 * 60 * 1000);
  // busca solicitudes en 'enviada'/'en_revision' con updated_at < limite
  // valida con esTransicionValida(..., 'cron') antes de tocar cada una
  // las pasa a 'vencida'
}
```

**Cómo se registra**: `@nestjs/schedule` necesita `ScheduleModule.forRoot()` en [`app.module.ts:20`](backend/src/app.module.ts) — sin eso, el decorador `@Cron` no hace nada (es fácil olvidarlo, y si te preguntan "¿cómo sabes que el cron realmente corre?" esa es la pieza a mencionar).

**Por qué separé la lógica en un método público** (`marcarSolicitudesVencidas`) en vez de dejarla dentro
del método decorado con `@Cron`: así puedo exponer un **trigger manual**
(`POST /scheduler/marcar-vencidas`, solo `aprobador`) que ejecuta exactamente el mismo código. Esto sirve
para demostrar la automatización sin esperar una hora real, y en cualquier sistema en producción es útil
poder forzar un job programado bajo demanda (ej. después de un incidente).

**Por qué el scheduler no reutiliza `SolicitudesService`**: ese servicio está diseñado alrededor de un
usuario de request HTTP (ownership, roles). El cron es una operación de sistema en lote, sin un "usuario"
real detrás — forzar un usuario falso ahí habría sido más confuso que tener un servicio separado con su
propio acceso al repositorio.

**Cómo lo probé** (sin esperar una hora real): cree una solicitud, la puse en `enviada`, y le adelanté
manualmente el campo `updated_at` 100 horas en el pasado directamente en Postgres (`UPDATE solicitudes SET
updated_at = NOW() - INTERVAL '100 hours'`) para simular inactividad. Al llamar el trigger manual, marcó
exactamente esa (y no otra reciente que también estaba en `enviada`).

---

## 7. Reto de lógica: detección de solapamientos

Archivo de la función: [`backend/src/common/utils/detectar-solapamientos.ts`](backend/src/common/utils/detectar-solapamientos.ts). Tests: [`detectar-solapamientos.spec.ts`](backend/src/common/utils/detectar-solapamientos.spec.ts) (mismo directorio). Conectada a datos reales en [`solicitudes.service.ts:87`](backend/src/solicitudes/solicitudes.service.ts) (`detectarConflictos`), expuesta en `GET /solicitudes/conflictos`.

### El problema

Dado un conjunto de solicitudes con `fechaInicio`, `fechaFin` y `recurso`, encontrar todos los **pares**
que compiten por el mismo recurso en fechas que se solapan.

### Qué es "eficiencia" aquí (explicado sin fórmulas)

Es solo una forma de hablar de **cuánto crece el trabajo del algoritmo cuando crecen los datos**. No hace
falta memorizar notación — lo importante es el concepto:

> Si comparas cada solicitud contra todas las demás (fuerza bruta), y el número de solicitudes que compiten
> por un mismo recurso pasa de 10 a 100 (×10), las comparaciones no se multiplican por 10 — se multiplican
> por casi 100 (10×9÷2 ≈ 45 comparaciones vs. 100×99÷2 ≈ 4,950). El trabajo crece "al cuadrado".
>
> Si en cambio ordenas las solicitudes por fecha y las recorres una sola vez llevando un registro de cuáles
> están "activas" en cada momento, el trabajo crece mucho más suave: de 10 a 100 solicitudes, el trabajo
> apenas se multiplica por ~10-13 veces, no por 100.

Ninguna de las dos es "incorrecta" — la pregunta es qué tan grande esperas que sea el grupo de solicitudes
compitiendo por _un mismo_ recurso. En este sistema (solicitudes internas de una empresa por vehículo/
insumo), ese número realista es decenas, quizás cientos — no miles. Con esos números, ambas opciones son
instantáneas en la práctica.

### La opción elegida: fuerza bruta agrupada por recurso

```typescript
export function detectarSolapamientos<T extends RangoConRecurso>(
  solicitudes: T[],
): ConflictoSolapamiento<T>[] {
  const porRecurso = new Map<string, T[]>();
  for (const solicitud of solicitudes) {
    // agrupa por solicitud.recurso
  }

  const conflictos = [];
  for (const grupo of porRecurso.values()) {
    for (let i = 0; i < grupo.length; i++) {
      for (let j = i + 1; j < grupo.length; j++) {
        if (seSolapan(grupo[i], grupo[j]))
          conflictos.push({ a: grupo[i], b: grupo[j] });
      }
    }
  }
  return conflictos;
}

function seSolapan(a, b) {
  return a.fechaInicio < b.fechaFin && b.fechaInicio < a.fechaFin;
}
```

**Por qué esta y no la más "eficiente" en el papel:**

1. **Agrupar por recurso primero** (así ninguna de las dos opciones compara recursos que nunca pueden
   chocar) ya es la optimización que más importa en la práctica, y es común a ambas alternativas.
2. Dentro del grupo, la comparación por pares es **mucho más simple de leer, explicar y verificar** que un
   barrido con conjunto de activos.
3. La alternativa "eficiente" tiene una **trampa fácil de programar mal**: si solo comparas cada solicitud
   contra la _anterior_ en el orden (en vez de contra _todas_ las que siguen activas), te puedes perder
   conflictos. Ejemplo con el mismo recurso:
   - S1: 08:00–12:00
   - S2: 09:00–10:00 (se solapa con S1)
   - S3: 11:00–13:00 (se solapa con S1, pero **no** con S2)

   Si comparas solo contra la anterior en la lista ordenada (S1→S2→S3), el par (S1, S3) se te escapa
   porque nunca comparas S3 contra S1 directamente. Este caso está probado explícitamente en el test
   `"encuentra TODOS los pares en conflicto, incluso entre solicitudes no adyacentes..."`.

4. Dado el volumen esperado (punto anterior), la diferencia de rendimiento es irrelevante — así que se
   prefirió la opción con menos riesgo de bugs y más fácil de justificar en una entrevista.

### Cómo se prueba (7 tests unitarios, todos en verde)

Casos cubiertos: lista vacía, una sola solicitud, conflicto simple, recursos distintos (sin conflicto),
borde exacto —una termina justo cuando la otra empieza— (sin conflicto), agrupación con varios recursos
mezclados, y el caso trampa de arriba.

### Decisión sobre qué solicitudes entran a comparar

`detectarConflictos()` en el servicio excluye las solicitudes en `rechazada` y `vencida` antes de pasarlas
a la función — porque esas ya no representan una reclamación vigente sobre el recurso. Es una decisión de
**negocio**, separada a propósito del algoritmo (que es puro y no sabe nada de estados).

---

## 8. Frontend Angular

Carpeta: [`frontend/src/app/`](frontend/src/app/). Standalone components (sin NgModules), routing con
`loadComponent` (lazy — un chunk JS separado por pantalla).

### Estructura

```
core/        → sin UI: models (interfaces que reflejan los DTOs del backend), services, guards, interceptors
features/    → una carpeta por pantalla: login, solicitudes/{list,form,detail}, conflictos
shared/      → componentes reutilizables entre pantallas (hoy: el toast de notificaciones)
```

### Manejo de estado: signals, no NgRx — y por qué

**Pregunta segura de entrevista.** La respuesta corta: el estado de esta app es simple (una lista con
filtros, loading, error, y la sesión del usuario) — un store completo con reducers/acciones/efectos habría
sido ceremonia sin beneficio real. Signals (`signal()`, `computed()`, `effect()`) dan reactividad fina
(solo se re-renderiza lo que depende del valor que cambió) sin esa capa extra. Si la app creciera mucho más
(decenas de entidades relacionadas entre sí, estado compartido complejo entre pantallas lejanas), ahí sí
valdría la pena reconsiderar NgRx.

Dónde vive el estado: **en los servicios**, no en los componentes. Ej.
[`SolicitudesService`](frontend/src/app/core/services/solicitudes.service.ts) tiene los signals
`solicitudes`, `cargando`, `error` — cualquier componente que lo inyecte lee el mismo estado compartido, sin
pasar datos por `@Input`/`@Output` entre componentes hermanos.

### Autenticación en el frontend

- [`AuthService`](frontend/src/app/core/services/auth.service.ts) guarda `{ accessToken, usuario }` en
  `localStorage` tras el login, y expone signals `usuario`/`token`/`estaAutenticado` (este último es un
  `computed()`). Al recargar la página, el constructor del servicio lee `localStorage` de forma síncrona
  para restaurar la sesión — no hace falta un `APP_INITIALIZER` async.
- [`authInterceptor`](frontend/src/app/core/interceptors/auth.interceptor.ts) — interceptor **funcional**
  (`HttpInterceptorFn`, el estilo moderno desde Angular 15, ya no clases con `HttpClientModule`) que agrega
  `Authorization: Bearer <token>` a cada request saliente.
- [`errorInterceptor`](frontend/src/app/core/interceptors/error.interceptor.ts) — si cualquier request
  responde 401 (token inválido/expirado), cierra la sesión local y redirige a `/login` en vez de dejar la
  UI mostrando datos viejos con requests fallando en silencio.
- [`authGuard`](frontend/src/app/core/guards/auth.guard.ts) — bloquea rutas si no hay sesión.
  [`rolGuard`](frontend/src/app/core/guards/rol.guard.ts) — bloquea por rol usando `data: { roles: [...] }`
  en la definición de la ruta (ver [`app.routes.ts`](frontend/src/app/app.routes.ts)): `/solicitudes/nueva`
  y `/solicitudes/:id/editar` exigen `empleado`; `/solicitudes/conflictos` exige `aprobador`.

### El hilo conductor que conecta frontend y backend: nada de estados/transiciones hardcodeado

Dos decisiones que son la continuación directa de la sección 3 (estados como datos):

1. **Se agregó `GET /estados` al backend** (no existía antes, solo el servicio interno) para que el
   `<select>` de filtro de estado en el listado no tenga una lista de strings escrita a mano en Angular —
   la pide una vez y la cachea ([`EstadosService` del frontend](frontend/src/app/core/services/estados.service.ts)).
2. **El detalle de una solicitud** ([`solicitud-detail.ts`](frontend/src/app/features/solicitudes/solicitud-detail/solicitud-detail.ts))
   pide `GET /solicitudes/:id/transiciones` y pinta **un botón por cada transición que el backend le dice
   que el usuario puede ejecutar**. No hay ningún `if (rol === 'aprobador' && estado === 'enviada')` en
   Angular — el frontend simplemente refleja lo que la tabla `estado_transiciones` permite. Si mañana se
   agrega una transición nueva en el seed, el botón aparece solo, sin tocar el frontend.

### Etiquetas de estado: el mismo dato, dos lecturas según quién mira

El backend guarda el estado como un slug técnico (`enviada`, `en_revision`...) — correcto para el modelo de
datos, pero mostrar ese slug tal cual al usuario es mala UX. Se agregó
[`core/utils/etiqueta-estado.ts`](frontend/src/app/core/utils/etiqueta-estado.ts): traduce el slug a un
texto claro, y **el mismo estado se lee distinto según el rol** — `enviada` se muestra "Enviada" para el
empleado (es lo que él hizo: la envió) pero "Pendiente por revisar" para el aprobador (es lo que él tiene
que hacer con ella). No son dos estados — es la misma fila de BD leída desde dos perspectivas distintas.
Aplicado en los badges y en el texto de los botones de transición (`Pasar a "..."`), nunca en el `value`
que se manda al backend (ese siempre es el slug real, para no romper el filtro/la transición).

Un bug real que salió de esto: el CSS de `.badge` tenía `text-transform: capitalize` (pensado para una sola
palabra tipo "enviada" → "Enviada"). Con una etiqueta de varias palabras, `capitalize` en CSS mayuscula
**cada palabra**, no solo la primera — "Pendiente por revisar" se veía "Pendiente Por Revisar". Se quitó la
regla porque las etiquetas ya vienen bien formateadas desde el código, no hace falta que el CSS las toque.

### Filtros reactivos (literal, no solo de nombre)

En [`solicitudes-list.ts`](frontend/src/app/features/solicitudes/solicitudes-list/solicitudes-list.ts), los
`<select>` de estado y tipo escriben en signals (`filtroEstado`, `filtroTipo`). Un `effect()` en el
constructor observa esos signals y llama a `solicitudesService.cargar()` automáticamente cada vez que
cambian — no hay un botón "Aplicar filtro" ni un listener manual conectado a mano. Esto es exactamente lo
que la prueba pide con "filtros reactivos por estado".

### Formulario: dónde vive cada validación

- Validaciones de campo individual (`required`, `minLength`, `maxLength`, formato) → decoradores de
  `ReactiveFormsModule` en la definición del `FormGroup`. `titulo` exige mínimo 5 caracteres y `recurso`
  mínimo 3 — mismos mínimos que el backend (`CreateSolicitudDto`), para no dejar guardar algo como
  título "a" que no dice nada. Como con toda validación de frontend, esta es solo UX: el DTO del backend es
  el que de verdad la hace cumplir (nunca confíes solo en la validación del cliente).
- Validación cruzada `fechaFin > fechaInicio` → un validador a nivel de **grupo**
  ([`rangoFechasValidator`](frontend/src/app/core/utils/validadores.ts)), no de campo individual. A
  diferencia del backend (sección 5, donde esta misma regla vive en el _servicio_ por el caso de PATCH
  parcial), aquí sí puede vivir en el form porque este formulario siempre pide ambas fechas juntas — no
  hay edición parcial de un solo campo de fecha desde la UI.
- **Toast al enviar un formulario inválido:** además del error inline bajo cada campo, `enviar()` llama a
  `notificarErrorDeValidacion()` ([`solicitud-form.ts`](frontend/src/app/features/solicitudes/solicitud-form/solicitud-form.ts))
  que muestra un toast describiendo *qué* falta, en vez de obligar al usuario a encontrar el campo marcado
  en rojo. Prioriza en este orden: fecha faltante → rango de fechas inválido → título corto → recurso
  corto. Se prioriza la fecha porque es el error más fácil de pasar por alto (un `<input
  type="datetime-local">` vacío no "se ve roto" a simple vista como sí se ve un campo de texto vacío).

### Feedback de interfaz (requisito explícito de la prueba)

- **Loading:** signals `cargando`/`cargandoSolicitud` en cada componente, mostrados como texto simple
  ("Cargando solicitudes...") mientras la petición está en vuelo.
- **Errores:** [`NotificacionService`](frontend/src/app/core/services/notificacion.service.ts) — un toast
  (signal con un arreglo de notificaciones, cada una se autodestruye a los 5s) usado en toda la app para
  éxito y error. [`extraerMensajeError`](frontend/src/app/core/utils/extraer-mensaje-error.ts) traduce la
  respuesta de error de Nest (`{ message, error, statusCode }`, donde `message` puede ser un array si
  viene de `class-validator`) a un string legible.
- **Vacíos:** el listado dice explícitamente "No hay solicitudes que coincidan con los filtros" en vez de
  mostrar una tabla en blanco.

### Cómo se probó

Se verificó que Angular compile, que sus tests pasen y que el backend responda correctamente con datos
reales. Para una entrega con más tiempo, lo ideal sería dejar una prueba e2e automática de navegador que
recorra login, creación, filtros, transiciones y conflictos.

## 9. Flujo completo de una petición, paso a paso

Si te piden "explícame qué pasa cuando el aprobador aprueba una solicitud" (`PATCH /solicitudes/:id/estado`
con `{ nuevoEstado: "aprobada" }`), la secuencia completa es:

1. **`ValidationPipe`** global ([`main.ts`](backend/src/main.ts)) valida que el body cumpla `CambiarEstadoDto` (que `nuevoEstado` sea un string no vacío). Si falla, corta con 400 antes de llegar a nada más.
2. **`JwtAuthGuard`** (global) verifica el header `Authorization: Bearer <token>`, decodifica el JWT, y pone `{ id, email, rol }` en `request.user`. Si el token es inválido/expiró, corta con 401.
3. **`RolesGuard`** (global) revisa si el handler tiene `@Roles(...)` — en este endpoint no lo tiene (la validación de "quién puede hacer esto" no es un rol fijo, depende de la tabla de transiciones), así que deja pasar.
4. Entra al controller: [`SolicitudesController.cambiarEstado`](backend/src/solicitudes/solicitudes.controller.ts) — el decorador `@Param('id', ParseUUIDPipe)` valida que `id` sea un UUID válido (si no, 400 automático).
5. `@CurrentUser()` extrae el usuario del `request.user` que puso el guard en el paso 2.
6. Entra a [`SolicitudesService.cambiarEstado`](backend/src/solicitudes/solicitudes.service.ts:139): busca la solicitud (`obtenerUno`, que también valida ownership), busca el estado `"aprobada"` en el catálogo, y llama a `EstadosService.esTransicionValida(estadoActual.id, aprobada.id, 'aprobador')`.
7. Esa consulta hace un `SELECT ... WHERE estado_origen_id = ? AND estado_destino_id = ? AND rol_requerido = ?` contra `estado_transiciones`. Si existe la fila, sigue; si no, `409`.
8. Se actualiza `solicitud.estado` y `solicitud.aprobador`, se guarda con TypeORM (`UPDATE solicitudes ...`).
9. **`ClassSerializerInterceptor`** (global) limpia la respuesta antes de devolverla (quita `passwordHash` de los usuarios anidados).
10. Se devuelve el JSON al cliente con `200 OK`.

Poder recitar esto (aunque sea de forma resumida) demuestra que entiendes tu propio sistema de punta a
punta, no que copiaste código.

---

## 10. Decisiones y supuestos

(Resumen rápido — el detalle completo con el _por qué_ de cada una está en `CLAUDE.md`, secciones 4 y 9.)

| Decisión                    | Elegido                                  | Alternativas consideradas                                                                                                                                      |
| --------------------------- | ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Persistencia                | PostgreSQL + TypeORM + Docker Compose    | En memoria (descartado: no demuestra capa de datos real), MySQL (equivalente, se mantuvo Postgres)                                                             |
| Autenticación               | JWT real con usuarios semilla            | Ignorarla (descartado: pierde sentido la distinción empleado/aprobador), simulada con header (descartado: menos "production-ready")                            |
| Automatización              | Cron NestJS que marca vencidas           | N8N/RPA (descartado por ahora: más piezas de infraestructura para el evaluador)                                                                                |
| Modelo de estados           | Catálogo + transiciones en BD            | Enum de TypeScript (descartado: requiere deploy para cada cambio de regla)                                                                                     |
| Hash de contraseñas         | bcryptjs                                 | bcrypt (descartado: requiere compilación nativa, riesgo de portabilidad)                                                                                       |
| Reto de lógica              | Fuerza bruta agrupada por recurso        | Sweep-line ordenado (descartado: más riesgo de bug sutil, sin beneficio real al volumen esperado)                                                              |
| Manejo de estado (frontend) | Signals + servicios `providedIn: 'root'` | NgRx/Akita (descartado: el estado de la app es simple — una lista con filtros, loading, error, sesión — un store completo habría sido ceremonia sin beneficio) |
| Sesión (frontend)           | JWT en `localStorage`                    | Cookie httpOnly (más segura contra XSS, pero más infraestructura para este alcance — asumido y documentado)                                                    |

**Qué haría con más tiempo** (para la sección del README y si preguntan): tests de integración end-to-end
del frontend, un endpoint para registrar/gestionar usuarios en vez de solo el seed, paginación en
`GET /solicitudes`, refresh tokens para no perder la sesión al expirar el JWT, y quizás explorar una
integración real con N8N para el resumen diario como automatización adicional.

---

## 11. Glosario de términos técnicos

- **DTO (Data Transfer Object):** una clase que define la forma esperada del body de una petición, con
  decoradores de validación (`class-validator`). Ejemplo: `CreateSolicitudDto`.
- **ORM (Object-Relational Mapper):** una librería que traduce entre clases de TypeScript y tablas SQL, para
  no escribir SQL a mano. Acá es TypeORM.
- **Migración:** un archivo versionado con instrucciones SQL (`CREATE TABLE`, etc.) generado a partir de tus
  entidades, que se aplica una sola vez y queda registrado en una tabla `migrations`. Permite reproducir el
  esquema de la BD en cualquier máquina, en orden.
- **Seed:** un script que inserta datos iniciales (no estructura) — en este caso, el catálogo de estados,
  las transiciones y los usuarios de prueba.
- **Guard:** en NestJS, una clase que decide si una petición puede continuar hacia el controller (se usa
  para autenticación/autorización).
- **Interceptor:** una clase que puede transformar la petición o la respuesta (acá se usa
  `ClassSerializerInterceptor` para limpiar campos sensibles de la respuesta).
- **Pipe:** una clase que transforma o valida un valor antes de que llegue al controller (acá,
  `ValidationPipe` para el body, `ParseUUIDPipe` para parámetros de ruta).
- **JWT (JSON Web Token):** un token firmado que contiene información (el "payload") y una firma que prueba
  que no fue alterado. No se guarda en el servidor — el servidor solo verifica la firma con un secreto.
- **Big O / complejidad:** una forma de describir cuánto crece el trabajo de un algoritmo cuando crecen los
  datos, sin depender de la velocidad de la computadora. Ver sección 7 para la explicación con números.

---

## 12. Banco de preguntas probables + respuestas

### Sobre arquitectura y decisiones generales

**¿Por qué NestJS y no Express puro?**
Porque estructura el código en módulos/servicios/controllers con inyección de dependencias por defecto —
fuerza una separación de capas que en Express hay que armar a mano. Era además un requisito explícito de la
prueba.

**¿Por qué separaste todo en módulos (`auth`, `estados`, `solicitudes`, `scheduler`)?**
Cada módulo tiene una responsabilidad clara y expone solo lo que otros módulos necesitan (`exports`). Por
ejemplo, `EstadosModule` exporta `EstadosService` porque tanto `SolicitudesModule` como `SchedulerModule` lo
necesitan, pero nadie fuera de `EstadosModule` toca sus repositorios directamente.

**¿Por qué PostgreSQL y no una base NoSQL como MongoDB?**
Los datos son fuertemente relacionales (una solicitud pertenece a un usuario, referencia un estado, tiene un
aprobador opcional) y necesito integridad referencial (foreign keys) — eso es exactamente lo que una BD
relacional garantiza mejor.

### Sobre el modelo de estados (la pregunta más probable)

**¿Cómo evitas que una solicitud pase de "rechazada" a "aprobada"?**
Porque esa transición simplemente no existe como fila en la tabla `estado_transiciones`. El servicio no
tiene una regla que diga "rechazada no puede ir a aprobada" — tiene una regla genérica que dice "solo se
permite lo que está en la tabla", y esa combinación nunca se sembró.

**¿Qué pasa si quieren agregar un estado nuevo mañana?**
Se inserta una fila en `estados` y las filas de `estado_transiciones` que definan a quién le está permitido
entrar/salir de ese estado. Cero cambios de código, cero deploy.

**¿Por qué no simplemente un enum de TypeScript, que es más simple?**
Es más simple de escribir, sí, pero cada regla nueva exige tocar código y volver a desplegar. Para una
prueba de una hora esa diferencia no se nota, pero es la diferencia real entre un sistema que un negocio
puede evolucionar solo y uno que depende de un desarrollador para cualquier cambio de reglas.

### Sobre autenticación

**¿Por qué JWT y no sesiones con cookies?**
JWT es _stateless_: el servidor no necesita guardar nada para validar la sesión, solo verifica la firma.
Es el estándar de facto para APIs consumidas por un frontend SPA como Angular.

**¿Qué pasa si el token expira?**
El `JwtStrategy` rechaza la petición con 401 (`ignoreExpiration: false`). El frontend tendría que
redirigir al login. (Con más tiempo: implementar refresh tokens.)

**¿Por qué decidiste que TODAS las rutas estén protegidas por defecto?**
Para que sea imposible olvidar proteger un endpoint nuevo. Es un guard global con opt-out explícito
(`@Public()`) en vez de protección endpoint-por-endpoint — así el "camino de menor esfuerzo" es el seguro.

**Cuéntame de un bug que hayas encontrado.**
(Ver sección 4 — el password_hash filtrado en las respuestas. Cuenta cómo lo notaste con curl, por qué pasó
técnicamente, y cómo lo arreglaste a nivel de serialización global en vez de un parche puntual.)

### Sobre el reto de lógica

**Explica tu solución al problema de solapamientos.**
(Ver sección 7 completa — agrupar por recurso, comparar pares dentro del grupo, la regla de solapamiento
con el borde exacto, por qué se descartó la alternativa más "eficiente".)

**¿Qué es la complejidad O(n²)?**
Es una forma de decir que si duplicas los datos, el trabajo no se duplica — se cuadruplica. Viene de
comparar cada elemento contra todos los demás (dos bucles anidados). (Dar el ejemplo numérico de la sección
7 si piden más detalle.)

**¿Por qué no implementaste la versión más eficiente entonces?**
Porque "más eficiente en el papel" no siempre significa "mejor decisión" — depende del volumen real de
datos y del riesgo de introducir bugs. Para el volumen esperado en este dominio, la diferencia es
imperceptible, y la versión simple es más fácil de verificar como correcta (y de hecho tiene menos
superficie para bugs sutiles, como expliqué con el caso de las 3 solicitudes no adyacentes).

**¿Cómo probaste que es correcta?**
7 tests unitarios sobre la función pura (sin BD ni HTTP de por medio), incluyendo el caso trampa
específicamente diseñado para detectar el bug de "comparar solo contra la anterior".

### Sobre automatización

**¿Cómo funciona el cron?**
`@nestjs/schedule` registra la función decorada con `@Cron(CronExpression.EVERY_HOUR)` para que corra cada
hora dentro del mismo proceso de Node. Busca solicitudes inactivas por más de N horas (configurable) en
estados `enviada`/`en_revision` y las pasa a `vencida`, validando la transición contra la misma tabla que
usa todo el resto del sistema.

**¿Qué pasa si el servidor estuvo caído cuando debía correr el cron?**
Con `@nestjs/schedule` (in-process), si el servidor está caído, esa ejecución simplemente no ocurre —
correrá en el siguiente tick de la hora cuando el servidor vuelva a estar arriba. No hay persistencia de
"ejecuciones pendientes". (Con más tiempo, para un caso crítico, usaría un scheduler externo con
persistencia, tipo n8n o un cron de sistema con locking.)

### Sobre el frontend

**¿Por qué signals y no NgRx?**
Porque el estado real de esta app es simple — una lista con filtros, loading, error, la sesión del usuario
— y NgRx obliga a escribir acciones, reducers y efectos para eso, que es ceremonia sin beneficio real a
esta escala. Signals dan reactividad fina con mucho menos código. Si la app creciera con muchas entidades
relacionadas y estado compartido complejo entre pantallas lejanas, ahí reconsideraría.

**¿Cómo evitas hardcodear los estados o las transiciones en el frontend?**
El listado pide `GET /estados` para el filtro (no una lista de strings escrita a mano), y el detalle de una
solicitud pide `GET /solicitudes/:id/transiciones` y pinta un botón por cada una — el backend le dice al
frontend qué acciones son válidas según el rol del usuario y el estado actual. Ningún componente de Angular
tiene un `if` que diga "si el rol es aprobador y el estado es enviada, mostrar el botón X".

**¿Dónde guardas el JWT y por qué?**
En `localStorage`, junto con los datos del usuario. Es el enfoque más simple para un SPA y mantiene la
sesión entre recargas de página. Asumido como suficiente para el alcance de la prueba — en un sistema con
mayores exigencias de seguridad, preferiría una cookie `httpOnly` para mitigar robo de token vía XSS.

**¿Qué es un interceptor HTTP en Angular y para qué los usaste?**
Una función que intercepta cada request/response HTTP antes de que llegue a quien la pidió. Uso dos: uno
agrega el header `Authorization` a cada petición saliente, y otro detecta respuestas 401 y cierra la sesión
automáticamente en vez de dejar la UI en un estado inconsistente.

**¿Cómo probaste el frontend, más allá de que compilara?**
Con Playwright headless, contra el backend y frontend dockerizados: login con ambos roles, filtros con
datos reales, creación con las tres validaciones (título corto, recurso corto, fecha faltante), detalle con
transiciones dinámicas, y la vista de conflictos — revisando que no hubiera errores de consola. No quedó
como suite automatizada en el repo (fue verificación manual dirigida por mí); con más tiempo la
convertiría en tests e2e versionados.

**¿Por qué el mismo estado se ve distinto para el empleado y el aprobador?**
Porque no es información distinta, es una lectura distinta del mismo dato. `enviada` para el empleado
significa "yo la envié"; para el aprobador, la misma fila significa "está pendiente de que yo la revise".
El backend nunca cambia — sigue guardando el slug `enviada` — el frontend solo decide qué palabra usar
según quién está mirando (`etiqueta-estado.ts`).

**¿Por qué al eliminar una solicitud no se borra de la base de datos?**
Porque perder el histórico de algo que ya existió (una solicitud que llegó a estar aprobada, por ejemplo)
no es deseable ni siquiera para las que están en borrador — es más seguro no borrar nunca y en cambio
marcar como "eliminada". Usé el soft delete nativo de TypeORM (`@DeleteDateColumn`), que además excluye
automáticamente esas filas de cualquier consulta normal sin que yo tuviera que agregar un `WHERE` a mano en
cada método del servicio.

### Preguntas de cierre típicas

**¿Qué harías distinto con más tiempo?** (Ver sección 10.)

**¿Cómo levantas el proyecto?** `docker compose up --build` desde la raíz levanta frontend, backend,
Postgres. El backend corre migraciones y seed automáticamente al iniciar vía
`docker-entrypoint.sh`.

**¿Por qué hay `.env` en la raíz y también en `backend/`?**
Porque hay dos formas de correr el proyecto:

1. **Todo con Docker Compose desde la raíz.** En ese caso Docker Compose lee automáticamente el `.env` de la
   raíz y usa esas variables en `docker-compose.yml`. Ese archivo configura los contenedores de Postgres y
   backend: usuario/clave/base de datos, puertos, `JWT_SECRET`, CORS y el tiempo del cron. Aquí el backend se
   conecta a la base por `DB_HOST=postgres`, que es el nombre del servicio dentro de la red de Docker.
2. **Solo el backend local, sin Docker.** En ese caso se entra a `backend/` y se corre `npm run start:dev`.
   Docker Compose no participa, entonces Nest/TypeORM leen `backend/.env`. Aquí normalmente se usa
   `DB_HOST=localhost`, porque el backend corre en la máquina local y se conecta al Postgres expuesto por
   puerto.

Los `.env.template` son plantillas para saber qué variables crear. Los `.env` reales no se suben al repo. El
frontend no usa `.env`; en Angular la configuración pública vive en `frontend/src/environments`.

**¿Qué usuarios de prueba hay?** `empleado@demo.com` / `Empleado123!` y `aprobador@demo.com` /
`Aprobador123!` (sembrados por el seed).

---

## 13. Historial de avances

> Cada entrada dice qué se agregó/cambió y qué deberías poder explicar de eso. El detalle técnico completo
> de cada decisión vive en `CLAUDE.md`; aquí es el resumen para repasar antes de la sustentación.

- **2026-07-17** — Creado este documento a partir de lo construido hasta ese momento: Auth (JWT + guards
  globales + roles), Solicitudes (CRUD + máquina de estados data-driven + control de acceso), Scheduler
  (cron de vencidas + trigger manual), y el reto de lógica (detección de solapamientos, fuerza bruta
  agrupada por recurso). Deberías poder explicar sin mirar el código: por qué los estados viven en BD y no
  en un enum, cómo funciona el guard global con `@Public()`, la diferencia entre 403/409, cómo se prueba el
  cron sin esperar una hora, y el caso trampa del algoritmo de solapamientos. En esa etapa todavía faltaba
  completar el frontend Angular.
- **2026-07-18** — Construido el frontend Angular completo (sección 8, nueva). Deberías poder explicar sin
  mirar el código: por qué se eligió signals + servicios en vez de NgRx, cómo el detalle de una solicitud
  pinta los botones de transición a partir de `GET /solicitudes/:id/transiciones` en vez de tenerlos
  hardcodeados, cómo funcionan los dos interceptores HTTP (agregar el JWT / reaccionar a un 401), dónde vive
  cada validación del formulario y por qué la de fechas está a nivel de grupo aquí (a diferencia del
  backend, que la tiene en el servicio), y cómo validar el flujo completo con backend y frontend corriendo.
  Con esto, backend y frontend quedan completos; lo que resta es solo bonus opcional (tests e2e, CI) y
  pulir el README de entrega.
- **2026-07-18** — Escrito el `README.md` raíz — es lo primero que el evaluador va a leer, y también un buen
  resumen para repasar de un vistazo antes de la sustentación (aunque para el detalle profundo y las
  preguntas de entrevista, esta guía sigue siendo la referencia). Con esto, el entregable formal de la
  prueba queda completo salvo los bonus explícitamente opcionales (tests e2e, CI).
- **2026-07-18** — Lote de mejoras de UX/buenas prácticas pedidas tras usar la app en vivo: Swagger (`/docs`)
  para explorar la API desde el navegador, `POST /auth/registro` para crear usuarios de prueba sin depender
  del seed, soft delete real de `Solicitud` (nunca se borra la fila, se marca `deleted_at`), mínimos de
  caracteres en título/recurso (backend y frontend, con mensajes claros), etiquetas de estado sensibles al
  rol (la misma `enviada` se lee "Enviada" para el empleado y "Pendiente por revisar" para el aprobador), y
  un toast específico al enviar el formulario inválido que prioriza avisar la fecha faltante. Deberías poder
  explicar: por qué el soft delete de TypeORM no exigió tocar las consultas existentes, por qué la misma
  fila de BD se lee distinto según el rol (no son dos estados, es la misma dato desde dos perspectivas), y
  el bug de CSS que encontré en el camino (`text-transform: capitalize` capitalizando cada palabra de una
  etiqueta multi-palabra). Todo verificado con curl contra el backend dockerizado y Playwright headless
  contra el frontend dockerizado — no solo asumido.
