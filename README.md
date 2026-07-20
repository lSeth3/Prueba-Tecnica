# Gestion de Solicitudes

Esta es una prueba tecnica fullstack hecha con Angular y NestJS. La idea del sistema es sencilla: un
empleado crea solicitudes de transporte, permiso o insumos; esas solicitudes pasan por varios estados; y un
aprobador puede revisarlas, aprobarlas o rechazarlas.

Tambien agregue una tarea automatica para marcar solicitudes vencidas y una funcion aparte para detectar
conflictos cuando dos solicitudes usan el mismo recurso en fechas que se cruzan.

## Como levantarlo

La forma mas facil es con Docker:

```bash
cp .env.template .env
docker compose up --build
```

Con eso quedan disponibles:

- Frontend: `http://localhost:3000`
- Backend: `http://localhost:3005`
- Postgres: `localhost:5432` para conectarse desde DBeaver u otro cliente de base de datos

El backend corre las migraciones y el seed automaticamente al iniciar, entonces no deberia hacer falta crear
datos manualmente.

Usuarios de prueba:

| Usuario              | Password        | Rol       |
| -------------------- | --------------- | --------- |
| `empleado@demo.com`  | `Empleado123!`  | empleado  |
| `aprobador@demo.com` | `Aprobador123!` | aprobador |

Tambien se puede correr localmente. Para eso se puede dejar solo Postgres levantado con Docker:

```bash
docker compose up -d postgres
```

Luego se ejecuta el backend:

```bash
# backend
cd backend
cp .env.template .env
npm install
npm run migration:run
npm run seed
npm run start:dev
```

```bash
# frontend
cd frontend
npm install
npm start
```

Cuando se corre localmente, Angular usa su puerto de desarrollo:

- Frontend local: `http://localhost:4200`
- Backend local: `http://localhost:3005`

Las variables del backend y Docker estan en los archivos `.env.template`. En Angular, la URL del backend se
maneja con `frontend/src/environments/environment.ts` y `environment.development.ts`.

## Que incluye

- Login con JWT y dos roles: empleado y aprobador.
- CRUD de solicitudes.
- Filtros por estado y tipo.
- Formulario con validaciones.
- Cambio de estado con reglas controladas desde la base de datos.
- Cron que marca como vencidas las solicitudes que llevan mucho tiempo sin gestionarse.
- Pantalla de conflictos de recursos.
- Funcion aislada para resolver el reto de solapamientos.
- Docker Compose para levantar frontend, backend y Postgres.

## Estados de una solicitud

Flujo del empleado:

```txt
crea solicitud -> borrador -> enviada
```

El empleado crea la solicitud en `borrador`, puede editarla mientras siga en ese estado y luego la envia para
que sea revisada.

Flujo del aprobador:

```txt
enviada -> en_revision -> aprobada
                      -> rechazada
```

El aprobador toma una solicitud enviada, la pasa a `en_revision` y despues decide si queda `aprobada` o
`rechazada`.

Ademas existe el estado `vencida`, que no lo asigna un usuario. Lo asigna automaticamente el cron cuando una
solicitud queda mucho tiempo sin gestionarse. Ese tiempo se mide en horas y se configura con la variable
`CRON_VENCIMIENTO_HORAS`.

Si se levanta con Docker, esa variable se cambia en el `.env` de la raiz. Si se corre el backend localmente,
se cambia en `backend/.env`.

## Decisiones que tome

Use PostgreSQL porque me parecio mejor probar el flujo con una base de datos real y no solo con datos en
memoria. Asi podia ver mejor los cambios de estado, manejar relaciones entre tablas y dejar datos iniciales
con seed.

Para autenticacion use JWT con usuarios de prueba. La prueba dejaba este punto abierto, pero tener roles me
ayuda a mostrar mejor la regla de negocio: el empleado crea y envia, mientras que el aprobador revisa y
decide.

La parte mas importante para mi fue no dejar las reglas de estados quemadas en el codigo. Los estados y las
transiciones validas viven en tablas (`estados` y `estado_transiciones`). Asi, si mañana se agrega otro
estado o una nueva transicion, se puede cambiar el seed o los datos de la base sin tocar la logica principal
del servicio.

En Angular maneje el estado con servicios y signals. No use NgRx porque para esta prueba era demasiado
grande; con servicios era suficiente para manejar el usuario, las solicitudes, los filtros y los mensajes de
carga o error.

## Sobre el reto de logica

El reto habla de detectar solapamientos de un mismo recurso. El ejemplo del enunciado menciona un vehiculo,
pero no significa que el sistema sea solo de vehiculos. En esta app el campo se llama `recurso` para que
pueda representar un vehiculo, una sala, un equipo, un insumo o cualquier elemento que no deberia estar
asignado dos veces al mismo tiempo.

La funcion esta en:

```txt
backend/src/common/utils/detectar-solapamientos.ts
```

Agrupa las solicitudes por recurso y compara las fechas dentro de cada grupo. Si dos rangos se cruzan,
devuelve ese par como conflicto. Tambien deje tests para los casos principales.

## Tests

```bash
cd backend
npm test
npm run test:e2e
```

```bash
cd frontend
npm test -- --watch=false
```

Tambien se puede validar que ambos builds funcionen:

```bash
cd backend && npm run build
cd frontend && npm run build
```

## Que haria con mas tiempo

- Agregar una suite e2e automatizada real para probar el flujo completo desde navegador.
- Agregar paginacion en el listado de solicitudes.
- Agregar registro o administracion de usuarios.
- Mejorar la seguridad de sesion usando cookies `httpOnly` o refresh tokens.
- Agregar CI con GitHub Actions para correr build, lint y tests en cada push.
- Agregar mejor UX/UI al frontend.
