#!/bin/sh
set -e

echo "Ejecutando migraciones..."
npm run migration:run:prod

echo "Sembrando datos base (estados, transiciones, usuarios demo)..."
npm run seed:prod

exec "$@"
