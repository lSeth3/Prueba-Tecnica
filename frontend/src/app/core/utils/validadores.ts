import { AbstractControl, ValidationErrors } from '@angular/forms';

/** Espejo de la regla de negocio del backend (fechaFin > fechaInicio), pero
 * aquí sí puede vivir a nivel de formulario porque ambos campos siempre
 * están presentes juntos en este form (a diferencia del PATCH parcial del
 * backend — ver SolicitudesService.validarRangoFechas). */
export function rangoFechasValidator(grupo: AbstractControl): ValidationErrors | null {
  const inicio = grupo.get('fechaInicio')?.value;
  const fin = grupo.get('fechaFin')?.value;
  if (!inicio || !fin) {
    return null;
  }
  return new Date(fin) > new Date(inicio) ? null : { rangoFechasInvalido: true };
}
