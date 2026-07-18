import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import { EstadoTransicion } from '../models/estado.model';
import {
  ConflictoSolapamiento,
  CreateSolicitudDto,
  FiltroSolicitudes,
  Solicitud,
  UpdateSolicitudDto,
} from '../models/solicitud.model';
import { extraerMensajeError } from '../utils/extraer-mensaje-error';

const BASE = `${API_BASE_URL}/solicitudes`;

/**
 * Manejo de estado: signals + un servicio `providedIn: 'root'`, en vez de
 * NgRx/Akita. Justificación (ver README): el estado de esta app es simple
 * (una lista con filtros, loading, error) — un store completo con
 * reducers/efectos habría sido complejidad sin beneficio real para este
 * alcance. Signals dan reactividad fina sin la ceremonia de un store.
 */
@Injectable({ providedIn: 'root' })
export class SolicitudesService {
  private readonly http = inject(HttpClient);

  readonly solicitudes = signal<Solicitud[]>([]);
  readonly cargando = signal(false);
  readonly error = signal<string | null>(null);

  cargar(filtro: FiltroSolicitudes = {}): void {
    this.cargando.set(true);
    this.error.set(null);

    let params = new HttpParams();
    if (filtro.estado) {
      params = params.set('estado', filtro.estado);
    }
    if (filtro.tipo) {
      params = params.set('tipo', filtro.tipo);
    }

    this.http.get<Solicitud[]>(BASE, { params }).subscribe({
      next: (solicitudes) => {
        this.solicitudes.set(solicitudes);
        this.cargando.set(false);
      },
      error: (err) => {
        this.error.set(extraerMensajeError(err));
        this.cargando.set(false);
      },
    });
  }

  obtenerUno(id: string): Observable<Solicitud> {
    return this.http.get<Solicitud>(`${BASE}/${id}`);
  }

  obtenerTransiciones(id: string): Observable<EstadoTransicion[]> {
    return this.http.get<EstadoTransicion[]>(`${BASE}/${id}/transiciones`);
  }

  obtenerConflictos(): Observable<ConflictoSolapamiento[]> {
    return this.http.get<ConflictoSolapamiento[]>(`${BASE}/conflictos`);
  }

  crear(dto: CreateSolicitudDto): Observable<Solicitud> {
    return this.http.post<Solicitud>(BASE, dto);
  }

  actualizar(id: string, dto: UpdateSolicitudDto): Observable<Solicitud> {
    return this.http.patch<Solicitud>(`${BASE}/${id}`, dto);
  }

  cambiarEstado(id: string, nuevoEstado: string): Observable<Solicitud> {
    return this.http.patch<Solicitud>(`${BASE}/${id}/estado`, { nuevoEstado });
  }

  eliminar(id: string): Observable<void> {
    return this.http.delete<void>(`${BASE}/${id}`);
  }
}
