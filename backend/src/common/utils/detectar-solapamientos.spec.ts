import {
  detectarSolapamientos,
  RangoConRecurso,
} from './detectar-solapamientos';

interface Fixture extends RangoConRecurso {
  id: string;
}

function crear(
  id: string,
  recurso: string,
  inicio: string,
  fin: string,
): Fixture {
  return {
    id,
    recurso,
    fechaInicio: new Date(inicio),
    fechaFin: new Date(fin),
  };
}

describe('detectarSolapamientos', () => {
  it('devuelve vacío si no hay solicitudes', () => {
    expect(detectarSolapamientos([])).toEqual([]);
  });

  it('devuelve vacío si solo hay una solicitud', () => {
    const s1 = crear(
      's1',
      'vehiculo-A',
      '2026-07-20T08:00',
      '2026-07-20T10:00',
    );
    expect(detectarSolapamientos([s1])).toEqual([]);
  });

  it('detecta el conflicto entre dos solicitudes del mismo recurso que se solapan', () => {
    const s1 = crear(
      's1',
      'vehiculo-A',
      '2026-07-20T08:00',
      '2026-07-20T10:00',
    );
    const s2 = crear(
      's2',
      'vehiculo-A',
      '2026-07-20T09:00',
      '2026-07-20T11:00',
    );
    const conflictos = detectarSolapamientos([s1, s2]);
    expect(conflictos).toHaveLength(1);
    expect(conflictos[0]).toEqual({ a: s1, b: s2 });
  });

  it('no reporta conflicto entre recursos distintos aunque las fechas se solapen', () => {
    const s1 = crear(
      's1',
      'vehiculo-A',
      '2026-07-20T08:00',
      '2026-07-20T10:00',
    );
    const s2 = crear(
      's2',
      'vehiculo-B',
      '2026-07-20T08:00',
      '2026-07-20T10:00',
    );
    expect(detectarSolapamientos([s1, s2])).toEqual([]);
  });

  it('no reporta conflicto cuando los intervalos solo se tocan en el borde', () => {
    const s1 = crear(
      's1',
      'vehiculo-A',
      '2026-07-20T08:00',
      '2026-07-20T10:00',
    );
    const s2 = crear(
      's2',
      'vehiculo-A',
      '2026-07-20T10:00',
      '2026-07-20T12:00',
    );
    expect(detectarSolapamientos([s1, s2])).toEqual([]);
  });

  it('encuentra TODOS los pares en conflicto, incluso entre solicitudes no adyacentes al ordenar por fecha', () => {
    // Caso trampa: si se comparara cada solicitud solo contra la anterior en
    // orden por fechaInicio (S1, S2, S3), el par (S1, S3) se pasaría por
    // alto: S3 no se solapa con S2, pero sí con S1.
    const s1 = crear(
      's1',
      'vehiculo-A',
      '2026-07-20T08:00',
      '2026-07-20T12:00',
    );
    const s2 = crear(
      's2',
      'vehiculo-A',
      '2026-07-20T09:00',
      '2026-07-20T10:00',
    );
    const s3 = crear(
      's3',
      'vehiculo-A',
      '2026-07-20T11:00',
      '2026-07-20T13:00',
    );

    const conflictos = detectarSolapamientos([s1, s2, s3]);

    expect(conflictos).toHaveLength(2);
    expect(conflictos).toContainEqual({ a: s1, b: s2 });
    expect(conflictos).toContainEqual({ a: s1, b: s3 });
  });

  it('agrupa por recurso correctamente con varios recursos mezclados', () => {
    const a1 = crear(
      'a1',
      'vehiculo-A',
      '2026-07-20T08:00',
      '2026-07-20T10:00',
    );
    const a2 = crear(
      'a2',
      'vehiculo-A',
      '2026-07-20T09:00',
      '2026-07-20T11:00',
    );
    const b1 = crear(
      'b1',
      'vehiculo-B',
      '2026-07-20T08:00',
      '2026-07-20T10:00',
    );
    const b2 = crear(
      'b2',
      'vehiculo-B',
      '2026-07-20T09:00',
      '2026-07-20T11:00',
    );

    const conflictos = detectarSolapamientos([a1, b1, a2, b2]);

    expect(conflictos).toHaveLength(2);
    expect(conflictos).toContainEqual({ a: a1, b: a2 });
    expect(conflictos).toContainEqual({ a: b1, b: b2 });
  });
});
