export interface RangoConRecurso {
  recurso: string;
  fechaInicio: Date;
  fechaFin: Date;
}

export interface ConflictoSolapamiento<T extends RangoConRecurso> {
  a: T;
  b: T;
}

/**
 * Detecta pares de solicitudes que compiten por el mismo recurso en fechas
 * solapadas. Reto de lógica, independiente del módulo de Solicitudes: no
 * depende de NestJS ni de la BD, recibe y devuelve datos planos para poder
 * probarla de forma aislada.
 *
 * Enfoque: agrupar por recurso (O(n), evita comparar recursos que nunca
 * pueden chocar) y comparar cada par dentro del grupo (O(m²), m = tamaño del
 * grupo más grande). Se prefirió sobre un barrido ordenado por ser igual de
 * correcto con mucho menos código, dado que el volumen esperado por recurso
 * en este dominio (solicitudes compitiendo por un mismo recurso interno) es
 * pequeño — ver CLAUDE.md para la comparación completa de alternativas.
 *
 * Dos intervalos que solo se tocan en el borde (uno termina justo cuando el
 * otro empieza) NO se consideran en conflicto: el recurso queda libre en ese
 * instante para el siguiente uso.
 */
export function detectarSolapamientos<T extends RangoConRecurso>(
  solicitudes: T[],
): ConflictoSolapamiento<T>[] {
  const porRecurso = new Map<string, T[]>();
  for (const solicitud of solicitudes) {
    const grupo = porRecurso.get(solicitud.recurso);
    if (grupo) {
      grupo.push(solicitud);
    } else {
      porRecurso.set(solicitud.recurso, [solicitud]);
    }
  }

  const conflictos: ConflictoSolapamiento<T>[] = [];
  for (const grupo of porRecurso.values()) {
    for (let i = 0; i < grupo.length; i++) {
      for (let j = i + 1; j < grupo.length; j++) {
        if (seSolapan(grupo[i], grupo[j])) {
          conflictos.push({ a: grupo[i], b: grupo[j] });
        }
      }
    }
  }
  return conflictos;
}

function seSolapan(a: RangoConRecurso, b: RangoConRecurso): boolean {
  return a.fechaInicio < b.fechaFin && b.fechaInicio < a.fechaFin;
}
