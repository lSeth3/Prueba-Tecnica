# Contexto del proyecto — Prueba Técnica Fullstack (Angular · NestJS · Automatización)

Este archivo es la fuente de verdad del proceso. Se lee automáticamente al inicio de cada sesión de trabajo
en este directorio. Cualquier cambio importante de lógica o estructura debe reflejarse en la sección
**"Registro de decisiones y cambios"** al final, para que el contexto nunca se pierda entre sesiones.

> **Importante:** también existe [`REPASO.md`](REPASO.md), una guía de repaso para que el usuario sustente
> el proyecto en la entrevista (explicaciones en profundidad, ubicación de funciones, preguntas probables
> con respuestas). Cada vez que se agregue una pieza importante al sistema, actualizar **ambos** archivos:
> este con la decisión técnica, `REPASO.md` con la explicación pedagógica + qué debería poder explicar el
> usuario de esa pieza.

## 1. Objetivo de la prueba

Evaluar no solo código funcional, sino criterio técnico, razonamiento lógico e iniciativa. Varios puntos
del enunciado están deliberadamente abiertos: se espera tomar decisiones, justificarlas y documentar los
supuestos asumidos. Se valora más una solución bien pensada y explicada que una extensa pero sin criterio.

Modalidad: take-home. Entrega: repositorio en GitHub.

## 2. Contexto funcional

Módulo de **Gestión de Solicitudes**: un empleado crea una solicitud (transporte, permiso, insumo), la
solicitud avanza por estados, y un aprobador la gestiona. Adicionalmente el sistema debe ejecutar de forma
automática una acción recurrente sobre las solicitudes.

## 3. Alcance del desarrollo

### 3.1 Backend (NestJS)

- CRUD de solicitudes con máquina de estados: `borrador → enviada → en revisión → aprobada / rechazada`.
  Validar transiciones permitidas (ej. no se puede pasar de rechazada a aprobada). Estado adicional
  `vencida`, alcanzable solo desde `enviada`/`en revisión` y solo por el cron, nunca por transición manual
  del usuario. **El catálogo de estados y el grafo de transiciones válidas viven en BD, no hardcodeados en
  código** (ver sección 4.1).
- Validación de datos de entrada mediante DTOs, manejo adecuado de errores, estructura modular limpia.
- Automatización: tarea programada (cron/scheduler) — enfoque libre (ej. marcar "vencidas" las solicitudes
  sin gestionar tras cierto tiempo, o generar un resumen diario). Se valora el uso de herramientas de
  automatización como N8N, RPA o Python, aunque un cron nativo de Nest también es válido si se justifica.

### 3.2 Frontend (Angular)

- Listado de solicitudes con filtros reactivos por estado.
- Formulario de creación y edición con validaciones.
- Manejo de estado a elección (signals, servicios con RxJS, etc.) — **debe justificarse la decisión**.
- Feedback de interfaz: estados de carga, manejo de errores, mensajes al usuario.

## 4. Puntos deliberadamente abiertos (requieren decisión documentada)

| Punto                                      | Opciones                             | Decisión tomada                                                           | Justificación                                                                                                                                                                                                                                                                                                                            |
| ------------------------------------------ | ------------------------------------ | ------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Persistencia de datos                      | BD real vs. en memoria               | **PostgreSQL + TypeORM, orquestado con Docker Compose**                   | BD real demuestra capa de datos/arquitectura genuina (migraciones, relaciones), y el Docker Compose deja el proyecto levantable con un solo comando (`docker-compose up`), sumando además el bonus explícito de Docker.                                                                                                                  |
| Autenticación                              | ignorar / simular / proponer enfoque | **JWT real con usuarios semilla (seed)**                                  | Se implementa login funcional (`POST /auth/login`) con guards y roles (`empleado` / `aprobador`) en Nest, usando un seed de usuarios de prueba en vez de registro. Da soporte real a la regla de negocio de quién puede aprobar/rechazar, mostrando un flujo de auth production-ready sin construir registro/recuperación de contraseña. |
| Detalle de la acción automática recurrente | vencidas / resumen diario / otro     | **Cron NestJS (`@nestjs/schedule`) que marca solicitudes como "vencida"** | Job periódico que revisa solicitudes en estado `enviada`/`en revisión` que superaron un umbral de tiempo sin gestionarse y las transiciona a `vencida`. Es lógica de negocio real, aislada en su propio servicio y testeable — evita el "hack improvisado" que penaliza el criterio de Automatización.                                   |

> Actualizar esta tabla en cuanto se tome cada decisión — es material directo para el README y para el
> criterio de evaluación "Decisiones y criterio" (15%).

### 4.1 Modelo de datos: catálogo de estados en BD (decisión derivada)

Motor de BD confirmado: **PostgreSQL**. Los estados y sus transiciones válidas **no** se modelan como un
`enum` de TypeScript ni un `switch`/mapa hardcodeado en el servicio — viven en dos tablas, para poder
agregar/quitar estados o reglas de transición cambiando datos (seed), no código:

- **`estados`** — catálogo: `id`, `nombre` (`borrador`, `enviada`, `en_revision`, `aprobada`, `rechazada`,
  `vencida`), `descripcion`.
- **`estado_transiciones`** — grafo de transiciones permitidas: `estado_origen_id`, `estado_destino_id`,
  `rol_requerido` (`empleado` | `aprobador` | `cron`, este último para las transiciones que solo puede
  disparar el scheduler, como `enviada/en_revision → vencida`).
- **`solicitudes.estado_id`** — FK a `estados.id` (el estado actual de cada solicitud vive en BD como todo
  el resto de la fila; esto es automático con persistencia real, no depende de esta decisión).

El servicio de solicitudes valida cada cambio de estado consultando `estado_transiciones` (¿existe una fila
`origen=estadoActual, destino=estadoNuevo` con el rol adecuado?) en vez de un `if/switch` embebido. Esto es
lo que satisface "que no quede en código quemado": el árbol de transiciones es dato, seedeable y editable
sin redeploy.

## 5. Reto de lógica (independiente del módulo)

Dado un conjunto de solicitudes con `fechaInicio` y `fechaFin`, detectar solapamientos de un mismo recurso
(ej. un vehículo asignado a dos rutas al mismo tiempo) y devolver los conflictos encontrados. Puede
entregarse como función aislada con su explicación. Se evalúa claridad y eficiencia, no solo que funcione
(evitar fuerza bruta O(n²) sin justificar si el volumen de datos no lo amerita).

## 6. Entrega esperada

Repositorio en GitHub con:

- Código de backend y frontend.
- README con: instrucciones para levantar el proyecto, decisiones técnicas y su justificación, supuestos
  asumidos, sección "qué haría con más tiempo".
- Bonus opcional (no obligatorio pero suma): tests, Docker, CI.

## 7. Criterios de evaluación (pesos)

| Criterio                     | Peso | Qué se evalúa                                                   |
| ---------------------------- | ---- | --------------------------------------------------------------- |
| Funcionalidad core           | 25%  | Que funcione lo solicitado de extremo a extremo                 |
| Arquitectura y código limpio | 20%  | Separación de capas, DTOs, nombres claros, orden                |
| Automatización               | 15%  | Enfoque correcto de la tarea programada, no un hack improvisado |
| Lógica (reto algorítmico)    | 15%  | Solución eficiente, clara y correcta                            |
| Decisiones y criterio        | 15%  | Calidad del README, supuestos asumidos, actitud propositiva     |
| Comunicación                 | 10%  | Claridad de commits, documentación y explicación de decisiones  |

**Lectura estratégica:** 45% (funcionalidad + arquitectura) es la base que no puede fallar. El 55% restante
se juega en automatización bien enfocada, el reto de lógica, y sobre todo en comunicar bien las decisiones
(README + commits) — barato de hacer bien, fácil de descuidar bajo presión de tiempo.

## 8. Stack técnico y versiones (estado actual)

Elegidas como el set más reciente **estable y verificado compatible entre sí** (no solo "lo último"):

| Pieza                  | Versión                                             | Nota                                                                                                                                                                                                                                   |
| ---------------------- | --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Node.js                | **24.18.0** (LTS "Krypton")                         | Fijado en `.nvmrc`. El Node preexistente (24.14.0) no cumplía el mínimo que exige Angular CLI 22 (`^24.15.0`); se actualizó vía nvm.                                                                                                   |
| Angular CLI / Angular  | **22.0.7**                                          | Standalone components (sin NgModules), `--ssr=false` (no aplica, es una app interna), zone.js (no zoneless, por estabilidad), test runner `vitest` (default de esta versión).                                                          |
| NestJS CLI / Nest      | **11.x**                                            | `--strict` habilitado.                                                                                                                                                                                                                 |
| TypeORM                | **1.1.0**                                           | Primera vez que se usa esta major (históricamente 0.3.x); confirmado legítimo por metadata del paquete (mismo repo/homepage oficial) antes de confiar en ella.                                                                         |
| PostgreSQL             | **17-alpine** (imagen Docker)                       |                                                                                                                                                                                                                                        |
| Autenticación          | `@nestjs/jwt` + `@nestjs/passport` + `passport-jwt` |                                                                                                                                                                                                                                        |
| Hashing de contraseñas | **bcryptjs** (no `bcrypt`)                          | `bcrypt` requiere compilación nativa (node-gyp) que npm bloqueó por política de seguridad de scripts — riesgo de romperse en la máquina/arquitectura del evaluador. `bcryptjs` es una implementación pura en JS, sin binarios nativos. |

## 9. Estructura del repositorio (creada)

```
/
├── docker-compose.yml       # frontend + backend + postgres
├── backend/                 # NestJS
│   ├── Dockerfile           # build multi-stage
│   ├── docker-entrypoint.sh # corre migraciones + seed antes de levantar la app
│   ├── .env.example
│   └── src/
│       ├── config/          # configuration.ts (lee env vars)
│       ├── database/        # data-source.ts (CLI TypeORM), migrations/, seed.ts
│       ├── common/constants/roles.constant.ts  # ROLES ('empleado' | 'aprobador') — fijo en código, distinto del catálogo de ESTADOS (que sí vive en BD)
│       ├── estados/         # Estado, EstadoTransicion (entities) + EstadosService (catálogo + validación de transiciones contra BD)
│       ├── usuarios/        # Usuario (entity) + UsuariosService
│       ├── auth/             # login JWT, guards globales, roles (ver 9.1)
│       ├── solicitudes/     # CRUD + máquina de estados + DTOs (ver 9.2)
│       ├── scheduler/       # cron de vencidas + trigger manual (ver 9.3)
│       └── common/utils/    # detectarSolapamientos: reto de lógica (ver 9.4)
└── frontend/                 # Angular (standalone, plantilla de marketing por defecto ya limpiada)
```

**Validado end-to-end:** migración inicial generada y aplicada contra Postgres real, seed pobló 6 estados + 6
transiciones + 2 usuarios demo (`empleado@demo.com` / `Empleado123!`, `aprobador@demo.com` / `Aprobador123!`),
seed confirmado idempotente (segunda corrida no duplica), app Nest arranca y conecta a la BD sin errores,
build y lint de backend y frontend limpios (0 errores, 0 warnings).

**Estado actual: backend y frontend completos y probados end-to-end** (ver secciones 9.1–9.5). Pendiente:
bonus opcionales (tests e2e, CI) y pulir el README final de entrega.

### 9.1 AuthModule (implementado y probado end-to-end)

- **Guard global por defecto:** `JwtAuthGuard` y `RolesGuard` están registrados como `APP_GUARD` en
  `AuthModule` — **toda ruta de la API exige JWT válido por defecto**, salvo que el handler o el controller
  lleven `@Public()` (usado hoy solo en `POST /auth/login` y `GET /` de salud). Si además lleva
  `@Roles('empleado' | 'aprobador')`, exige que el rol del JWT coincida. Elegido así (opt-out en vez de
  opt-in) para que sea imposible olvidar proteger un endpoint nuevo del módulo de Solicitudes.
- **Endpoints:** `POST /auth/login` (público, valida contra `usuarios.password_hash` con bcryptjs, devuelve
  `{ accessToken, usuario }`) y `GET /auth/me` (protegido, sirve para que el frontend recupere la sesión).
- **JWT payload:** `{ sub: usuario.id, email, rol }`; expiración configurable vía `JWT_EXPIRES_IN` (default
  `1d`).
- **Tipado:** `Express.User` se extiende globalmente (`src/auth/types/express.d.ts`) para que
  `request.user` esté tipado como `AuthUser` en toda la app sin castear.
- **Probado con curl contra la app real:** login con credenciales inválidas → 401; login válido (ambos
  usuarios semilla) → JWT; `/auth/me` sin token → 401; `/auth/me` con token válido → 200 con los datos del
  usuario; `/auth/me` con token basura → 401.

### 9.2 SolicitudesModule (implementado y probado end-to-end)

- **Endpoints:** `POST /solicitudes` (solo `@Roles('empleado')`, crea en estado `borrador`), `GET
/solicitudes` (filtros opcionales `?estado=` y `?tipo=`; un `empleado` solo ve las suyas, un `aprobador`
  ve todas), `GET /solicitudes/:id`, `GET /solicitudes/:id/transiciones` (devuelve solo las transiciones
  válidas desde el estado actual **para el rol del usuario autenticado** — el frontend puede pintar botones
  de acción sin hardcodear la máquina de estados), `PATCH /solicitudes/:id` (solo dueño, solo en
  `borrador`), `PATCH /solicitudes/:id/estado` (el corazón del módulo, ver abajo), `DELETE /solicitudes/:id`
  (solo dueño, solo en `borrador`).
- **`PATCH /solicitudes/:id/estado` es donde se conecta todo lo construido hasta ahora:** recibe
  `{ nuevoEstado: "enviada" }` (nombre de estado, no id ni enum), resuelve el `Estado` real vía
  `EstadosService.porNombre`, y valida la transición llamando a
  `EstadosService.esTransicionValida(estadoActual.id, nuevoEstado.id, usuarioActual.rol)` — es decir, la
  regla de negocio "quién puede pasar de qué estado a qué estado" se resuelve consultando la tabla
  `estado_transiciones` sembrada por el seed, no un `if/switch` en el controller. Si el aprobador ejecuta la
  transición, la solicitud queda con `aprobador = usuarioActual`.
- **Códigos de error con semántica HTTP correcta:** `404` (no existe), `403` (existe pero no es tuya —
  ownership), `409` (existe, es tuya, pero la operación no es válida en su estado actual — transición
  inválida o edición fuera de `borrador`), `400` (payload inválido, incluida la regla `fechaFin >
fechaInicio`).
- **Decisión de diseño:** la validación `fechaFin > fechaInicio` vive en el **servicio**, no como decorador
  cross-field en el DTO. Motivo: en una edición parcial (`PATCH`) puede llegar solo una de las dos fechas, y
  hay que compararla contra el valor final combinado con lo ya guardado en BD — un validador de DTO no tiene
  ese contexto y habría rechazado ediciones parciales válidas.
- **Bug de seguridad encontrado y corregido en el camino:** las respuestas devolvían el objeto `Usuario`
  completo (como `solicitante`/`aprobador`), incluyendo `password_hash`. Se corrigió con `@Exclude()` de
  `class-transformer` sobre `Usuario.passwordHash` + `ClassSerializerInterceptor` registrado globalmente en
  `main.ts`. Verificado con curl que ya no aparece en ninguna respuesta.
- **Probado con curl contra la app real, flujo completo:** creación bloqueada para rol `aprobador` (403),
  creación válida como `empleado` (201), fecha inválida (400), listado de transiciones disponibles por rol,
  transición inválida por rol/salto de estado (409, ej. `borrador→aprobada` directo, o `enviada→en_revision`
  intentado por `empleado`), transición válida en cada paso hasta `aprobada` (200, con `aprobador` asignado
  correctamente), transición hacia atrás imposible (`aprobada→rechazada`, 409), filtro por `?estado=`, y
  `DELETE` bloqueado fuera de `borrador` (409).

### 9.3 SchedulerModule (implementado y probado end-to-end)

- **Job:** `SchedulerService.tareaProgramada()`, decorado con `@Cron(CronExpression.EVERY_HOUR)` (registrado
  vía `ScheduleModule.forRoot()` en `AppModule`). Busca solicitudes en `enviada`/`en_revision` cuya
  `updated_at` sea anterior a `CRON_VENCIMIENTO_HORAS` horas (config, default 48 — **no** un número mágico
  en código) y las transiciona a `vencida`.
- **Reutiliza el mismo mecanismo de validación que el módulo de Solicitudes:** antes de tocar cada
  candidata, confirma con `EstadosService.esTransicionValida(estadoActual.id, vencida.id, 'cron')` contra la
  tabla `estado_transiciones` — si algún día se quita esa transición del seed, el job deja de tocar ese
  estado sin cambiar una línea de código.
- **Decisión de diseño:** el scheduler tiene su propio acceso al repositorio de `Solicitud` (no reutiliza
  `SolicitudesService`). Motivo: `SolicitudesService` está diseñado alrededor de un `AuthUser` de request
  HTTP (ownership, roles) — forzar un usuario falso para una operación de sistema en lote habría sido más
  confuso que tener un servicio separado con su propia responsabilidad.
- **Trigger manual protegido:** `POST /scheduler/marcar-vencidas` (`@Roles('aprobador')`) ejecuta el mismo
  método que usa el `@Cron`, expuesto para poder probarlo/demostrarlo sin esperar el reloj y porque en
  cualquier sistema real conviene poder forzar un job programado bajo demanda.
- **Probado con curl contra la app real:** creadas dos solicitudes en `enviada`; a una se le adelantó
  manualmente `updated_at` 100h atrás en Postgres (simulando inactividad) y a la otra no. Trigger manual
  bloqueado para rol `empleado` (403). Ejecutado como `aprobador`: marcó exactamente 1 (la vieja quedó
  `vencida`, la reciente siguió en `enviada`). Segunda ejecución marcó 0 (idempotente, no reprocesa lo ya
  vencido).

### 9.4 Reto de lógica: detección de solapamientos (implementado y probado)

- **Función:** `detectarSolapamientos<T>()` en `src/common/utils/detectar-solapamientos.ts` — pura, genérica,
  sin dependencias de NestJS ni de la BD (recibe/devuelve datos planos), tal como permite el enunciado
  ("puede entregarse como una función aislada"). Recibe cualquier arreglo de objetos con `{ recurso,
fechaInicio, fechaFin }` y devuelve los pares en conflicto.
- **Algoritmo elegido (discutido con el usuario, con alternativas explicadas antes de decidir):** agrupar
  por `recurso` (evita comparar recursos que nunca pueden chocar) y comparar cada par dentro del grupo.
  Se descartó deliberadamente la alternativa más "eficiente" en el papel (ordenar + barrido con conjunto de
  activos, O(n log n)) a favor de esta — más simple de leer y explicar, sin riesgo de introducir el bug
  sutil de esa alternativa (comparar solo contra la solicitud anterior en vez de contra todas las activas),
  y el volumen esperado por recurso en este dominio hace la diferencia de rendimiento irrelevante en la
  práctica.
- **Regla de solapamiento:** `a.fechaInicio < b.fechaFin && b.fechaInicio < a.fechaFin` — dos intervalos que
  solo se tocan en el borde (uno termina justo cuando el otro empieza) **no** son conflicto; el recurso
  queda libre en ese instante.
- **7 tests unitarios (Jest)** cubriendo: lista vacía, una sola solicitud, conflicto simple, recursos
  distintos (sin conflicto), borde exacto (sin conflicto), agrupación con varios recursos, y el caso trampa
  explícito: 3 solicitudes del mismo recurso donde la 1ª y 3ª se solapan pero la 2ª y 3ª no — prueba que el
  algoritmo encuentra el par (1,3) y no solo compara contra la solicitud inmediatamente anterior.
- **Conectada a datos reales:** `SolicitudesService.detectarConflictos()` llama a la función pura con las
  solicitudes de la BD, excluyendo `rechazada`/`vencida` (ya no representan una reclamación vigente sobre el
  recurso — decisión de negocio, no del algoritmo). Expuesta en `GET /solicitudes/conflictos`
  (`@Roles('aprobador')`), declarada **antes** de `GET /solicitudes/:id` en el controller para que la ruta
  estática no sea interceptada por el parámetro dinámico.
- **Probado con curl contra la app real:** creada una solicitud que sí choca con una ya aprobada (mismo
  recurso, fechas solapadas) y otra con el mismo recurso pero sin solapar — el endpoint devolvió exactamente
  1 conflicto (el correcto), acceso bloqueado para rol `empleado` (403).

### 9.5 Frontend Angular (implementado y probado en navegador real)

- **Manejo de estado: signals + servicios `providedIn: 'root'`**, no NgRx. Justificación: el estado de la
  app es simple (una lista con filtros, loading, error, la sesión del usuario) — un store completo con
  reducers/efectos habría sido complejidad sin beneficio real para este alcance.
- **Estructura:** `core/` (models, services, guards, interceptors — sin UI), `features/` (una carpeta por
  pantalla: `login`, `solicitudes/solicitudes-list`, `solicitudes/solicitud-form`,
  `solicitudes/solicitud-detail`, `conflictos`), `shared/components/toast` (feedback reutilizable).
  Componentes standalone, routing con `loadComponent` (lazy, un chunk por pantalla).
- **Auth:** `AuthService` guarda `{ accessToken, usuario }` en `localStorage` y expone signals
  `usuario`/`token`/`estaAutenticado`. `authInterceptor` (funcional, `HttpInterceptorFn`) agrega el header
  `Authorization` a cada request. `errorInterceptor` cierra sesión y redirige a `/login` si el backend
  responde 401. `authGuard` protege rutas; `rolGuard` restringe por rol vía `data: { roles: [...] }` en la
  ruta (ej. `/solicitudes/nueva` solo `empleado`, `/solicitudes/conflictos` solo `aprobador`).
- **`GET /estados` agregado al backend** (`EstadosController`, antes solo existía el servicio) para que el
  frontend tampoco hardcodee el catálogo de estados en el `<select>` de filtros — coherente con la decisión
  de la sección 4.1.
- **Filtros reactivos (literal):** los `<select>` de estado/tipo escriben en signals (`filtroEstado`,
  `filtroTipo`); un `effect()` en el componente observa esos signals y dispara `SolicitudesService.cargar()`
  automáticamente en cada cambio — sin conectar manualmente un evento "aplicar filtro".
- **Formulario:** validación reactiva (`ReactiveFormsModule`), validador de rango de fechas a nivel de
  `FormGroup` (`rangoFechasValidator`) — a diferencia del backend, aquí sí vive en el form porque ambos
  campos siempre están presentes juntos en este formulario (no hay PATCH parcial de un solo campo desde la
  UI).
- **Detalle de solicitud conectado al diseño data-driven:** pide `GET /solicitudes/:id/transiciones` y
  renderiza un botón por cada transición que el rol del usuario puede ejecutar — **ningún botón está
  hardcodeado por rol/estado en Angular**, es un reflejo directo de la tabla `estado_transiciones`.
- **Feedback de UI:** `NotificacionService` (toast, signals) para éxito/error; estados de carga (`cargando`)
  y vacío explícitos en listado/detalle/formulario; interceptor de errores centralizado.
- **Validación actual:** `ng build`, tests unitarios del frontend y flujo API real contra el backend
  dockerizado. Queda como mejora opcional dejar una prueba e2e automatizada de navegador.

## 10. Registro de decisiones y cambios

> Actualizar esta sección con cada cambio importante de lógica o estructura (stack elegido, cambios en la
> máquina de estados, cambio de enfoque de la automatización, decisiones de persistencia/auth, etc.).
> Formato: fecha — decisión — motivo.

- **2026-07-17** — Creación de este archivo de contexto a partir de la lectura de `Prueba Técnica.pdf`.
  Aún no se ha iniciado el desarrollo ni se han tomado decisiones sobre los puntos abiertos.
- **2026-07-17** — Decididos los 3 puntos abiertos: persistencia (PostgreSQL + TypeORM + Docker Compose),
  autenticación (JWT real con usuarios semilla, roles `empleado`/`aprobador`), automatización (cron NestJS
  que marca solicitudes vencidas). Como consecuencia, la máquina de estados gana un estado adicional
  `vencida` alcanzable solo por el cron. Aún no se ha iniciado el scaffolding del repo.
- **2026-07-17** — Confirmado PostgreSQL como motor de BD (no MySQL). Decidido que el catálogo de estados
  y las transiciones válidas se modelan en BD (tablas `estados` + `estado_transiciones`), no como enum
  hardcodeado en código — para que agregar/editar estados o reglas de transición sea un cambio de datos,
  no de código. Ver sección 4.1. Aún no se ha iniciado el scaffolding del repo.
- **2026-07-17** — Scaffolding completo de backend (NestJS) y frontend (Angular), con `git init` local en
  la raíz. Node actualizado a 24.18.0 vía nvm para ser compatible con Angular CLI 22. Creados
  `docker-compose.yml` (postgres 17-alpine + backend) y `Dockerfile` del backend. Configurado
  TypeORM (data source + config vía `@nestjs/config`). Creadas las entidades `Estado`, `EstadoTransicion`,
  `Usuario`, `Solicitud` y los módulos `EstadosModule`/`UsuariosModule` con sus servicios (incluyendo
  `EstadosService.esTransicionValida`, que consulta la tabla de transiciones en vez de un switch). Cambiado
  `bcrypt` por `bcryptjs` (sin binarios nativos) por riesgo de portabilidad. Generada y aplicada la
  migración inicial contra Postgres real; seed de estados/transiciones/usuarios demo ejecutado y confirmado
  idempotente. App verificada arrancando y conectando a la BD en runtime. Ver secciones 8 y 9 para el detalle
  completo de versiones y estructura. Pendiente: Auth, Solicitudes (CRUD + DTOs), Scheduler (cron), reto de
  lógica, y todo el frontend.
- **2026-07-17** — Implementado `AuthModule`: login JWT (bcryptjs para verificar password), `JwtStrategy`,
  `JwtAuthGuard`/`RolesGuard` registrados como guards globales (`APP_GUARD`) con opt-out vía `@Public()` y
  control de rol vía `@Roles()`. Probado de punta a punta con curl contra la app real (login válido/inválido,
  ruta protegida con/sin/token-inválido). Ver sección 9.1. Pendiente: Solicitudes, Scheduler, reto de lógica,
  frontend.
- **2026-07-17** — Implementado `SolicitudesModule` completo (CRUD + endpoint de cambio de estado que usa
  `EstadosService.esTransicionValida`, control de acceso por rol/ownership, filtros por estado/tipo).
  Encontrado y corregido en el camino un bug de seguridad: las respuestas filtraban `password_hash` del
  usuario anidado; corregido con `@Exclude()` + `ClassSerializerInterceptor` global. Probado de punta a
  punta con curl contra la app real, incluyendo todos los casos de transición válida/inválida por rol. Ver
  sección 9.2. Pendiente: Scheduler (cron), reto de lógica, frontend.
- **2026-07-17** — Implementado `SchedulerModule`: cron horario (`@nestjs/schedule`) que marca solicitudes
  `enviada`/`en_revision` inactivas por más de `CRON_VENCIMIENTO_HORAS` (config, default 48h) como
  `vencida`, reutilizando `EstadosService.esTransicionValida` con rol `'cron'`. Incluye trigger manual
  protegido (`POST /scheduler/marcar-vencidas`, solo `aprobador`) para poder probarlo/demostrarlo sin
  esperar el reloj. Probado de punta a punta con curl: backdateo manual de `updated_at` en Postgres, marcó
  exactamente la solicitud vencida y dejó intacta la reciente; idempotente. Ver sección 9.3. Pendiente: reto
  de lógica, frontend.
- **2026-07-17** — Resuelto el reto de lógica de solapamientos. Se explicaron las alternativas (fuerza bruta
  agrupada por recurso vs. sweep-line ordenado) con sus trade-offs de eficiencia/complejidad antes de
  decidir; se eligió la fuerza bruta agrupada por recurso por ser igual de correcta con menos código y sin
  riesgo del bug sutil del barrido (comparar solo contra la solicitud anterior en vez de contra todas las
  activas). Implementada como función pura y genérica en `src/common/utils`, con 7 tests unitarios
  (incluyendo el caso trampa de 3 solicitudes no adyacentes), y conectada a datos reales vía
  `GET /solicitudes/conflictos`. Ver sección 9.4. Pendiente: frontend.
- **2026-07-18** — Construido el frontend Angular completo: auth (JWT en localStorage + interceptores +
  guards por rol), listado con filtros reactivos (signals + `effect()`), formulario de creación/edición con
  validaciones, detalle de solicitud con transiciones dinámicas por rol (consume
  `GET /solicitudes/:id/transiciones`, cero botones hardcodeados), página de conflictos para el aprobador, y
  feedback de UI (toasts, loading, errores) en toda la app. Se agregó `GET /estados` al backend para que el
  catálogo tampoco esté hardcodeado en el frontend. Manejo de estado: signals + servicios, justificado en
  contra de NgRx por simplicidad del dominio. Validado con `ng build`, tests unitarios y flujo API real
  contra el backend dockerizado. Ver sección 9.5. Backend y frontend quedan completos; pendiente solo bonus
  opcionales (tests e2e, CI) y el README final.
- **2026-07-18** — Escrito el `README.md` raíz como base temporal para la entrega: instrucciones de
  levantamiento, decisiones principales, supuestos, reto de lógica, tests y "qué haría con más tiempo".
  Luego se simplificó el tono para que sirva como ejemplo reescribible por el usuario, no como texto final
  demasiado técnico.
- **2026-07-18** — Validado `docker compose up --build` de punta a punta: se construyen backend y frontend,
  el backend corre migraciones + seed automáticamente, y quedan vivos `frontend` (`localhost:4200`),
  `backend` (`localhost:3000`) y `postgres`. También se aplicó la migración
  `EnforceRequiredForeignKeys1784349000000`, dejando `estado_id`, `solicitante_id`,
  `estado_origen_id` y `estado_destino_id` como `NOT NULL`; `aprobador_id` queda nullable por diseño.
- **2026-07-18** — Reasignados los puertos por preferencia del usuario: **frontend en 3000, backend en
  3005** (antes 4200/3000). Cambiado en `.env`/`.env.template` raíz (`PORT`, `BACKEND_HOST_PORT`,
  `FRONTEND_HOST_PORT`, `CORS_ORIGIN`), `backend/.env`/`.env.template` (desarrollo local), y
  `frontend/src/environments/environment*.ts` (la URL de la API queda embebida en el bundle de Angular al
  compilar, así que un cambio de puerto exige reconstruir la imagen del frontend, no solo reiniciar el
  contenedor). Verificado con `docker compose up -d --build`: login contra `localhost:3005`, frontend
  sirviendo en `localhost:3000`, y preflight CORS aceptando el nuevo origen.
- **2026-07-18** — Lote de mejoras pedidas por el usuario tras usar la app:
  - **Swagger** (`@nestjs/swagger`, UI en `/docs`, plugin de Nest CLI para inferir DTOs sin decorar cada
    campo, `@ApiBearerAuth()` en rutas protegidas) — para poder explorar y probar la API desde el navegador.
  - **`POST /auth/registro`** (público): crea usuarios de prueba (nombre, email, password, rol opcional
    default `empleado`) — pensado para crear un segundo empleado desde Swagger y verificar aislamiento de
    datos. `AuthService.registrar()` valida email único (409) y hashea con `BCRYPT_SALT_ROUNDS` (ahora
    expuesto vía `ConfigService` en `configuration.ts`, antes solo lo leía `seed.ts` directo de `process.env`).
  - **Soft delete de `Solicitud`**: `@DeleteDateColumn({ name: 'deleted_at' })` en la entidad +
    `solicitudesRepo.softRemove()` en vez de `.remove()`. TypeORM excluye automáticamente las filas con
    `deleted_at` seteado de cualquier `find()/findOne()` — no hizo falta tocar `listar`/`obtenerUno`. Buena
    práctica pedida explícitamente por el usuario: nunca perder el histórico borrando filas. Migración
    `AddSolicitudSoftDelete1784409498720` (una sola columna, `ALTER TABLE ... ADD "deleted_at" TIMESTAMP`).
  - **`MinLength` en `CreateSolicitudDto`**: `titulo` ≥ 5, `recurso` ≥ 3, con mensajes en español —
    para que no se pueda crear una solicitud con valores sin sentido tipo "a"/"a".
  - **Frontend — etiquetas de estado sensibles al rol**: nueva utilidad
    `core/utils/etiqueta-estado.ts` traduce el `nombre` técnico de BD a texto claro; el mismo estado
    `enviada` se lee "Enviada" para el empleado (lo envió él) pero "Pendiente por revisar" para el aprobador
    (es lo que él necesita hacer) — dos lecturas del mismo dato, no dos estados distintos. Aplicada en
    badges, filtro y botones de transición del listado/detalle.
  - **Frontend — `MinLength` espejo + toast de validación**: mismos mínimos que el backend en el
    `FormGroup`, y un método `notificarErrorDeValidacion()` que, al enviar el formulario inválido, muestra
    un toast específico (prioriza fecha faltante > rango de fechas inválido > título corto > recurso corto)
    en vez de dejar que el usuario tenga que encontrar el campo marcado en rojo.
  - **Bug encontrado durante la verificación en navegador:** `text-transform: capitalize` en `.badge` (CSS)
    capitalizaba cada palabra por separado — con etiquetas de una sola palabra no se notaba, pero
    "Pendiente por revisar" se veía "Pendiente Por Revisar". Se quitó esa regla (las etiquetas ya vienen
    bien formateadas desde `etiqueta-estado.ts`).
  - **Probado de punta a punta:** con curl contra el backend dockerizado (registro, email duplicado → 409,
    minLength → 400 con mensajes, aislamiento real entre dos empleados, soft delete confirmado en Postgres
    con `psql`) y con Playwright headless en el frontend dockerizado (etiquetas correctas por rol, toasts de
    validación en los tres casos, 0 errores de consola).
