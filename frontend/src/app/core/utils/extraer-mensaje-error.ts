import { HttpErrorResponse } from '@angular/common/http';

/** El backend (Nest) devuelve { message, error, statusCode }; message puede
 * ser un string o un arreglo (errores de validación de class-validator). */
export function extraerMensajeError(error: HttpErrorResponse): string {
  const mensaje = (error.error as { message?: string | string[] } | null)?.message;
  if (Array.isArray(mensaje)) {
    return mensaje.join(', ');
  }
  return mensaje ?? 'Ocurrió un error inesperado. Intenta de nuevo.';
}
