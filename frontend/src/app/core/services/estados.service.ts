import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { tap } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import { Estado } from '../models/estado.model';

@Injectable({ providedIn: 'root' })
export class EstadosService {
  private readonly http = inject(HttpClient);

  /** Catálogo de estados tal como vive en BD — el frontend tampoco lo
   * hardcodea, lo pide una vez y lo cachea en memoria. */
  readonly catalogo = signal<Estado[]>([]);
  private cargado = false;

  cargarCatalogo(): void {
    if (this.cargado) {
      return;
    }
    this.http
      .get<Estado[]>(`${API_BASE_URL}/estados`)
      .pipe(tap(() => (this.cargado = true)))
      .subscribe({ next: (estados) => this.catalogo.set(estados) });
  }
}
