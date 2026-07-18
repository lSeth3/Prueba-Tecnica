/** Convierte un ISO string (como lo devuelve el backend, en UTC) al formato
 * que exige <input type="datetime-local"> ("YYYY-MM-DDTHH:mm", en hora local
 * del navegador). */
export function aInputDatetimeLocal(iso: string): string {
  const fecha = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${fecha.getFullYear()}-${pad(fecha.getMonth() + 1)}-${pad(fecha.getDate())}T${pad(fecha.getHours())}:${pad(fecha.getMinutes())}`;
}
