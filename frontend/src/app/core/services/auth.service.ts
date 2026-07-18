import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import { Usuario } from '../models/usuario.model';

interface LoginResponse {
  accessToken: string;
  usuario: Usuario;
}

const CLAVE_SESION = 'solicitudes.sesion';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);

  private readonly sesionInicial = this.leerSesionGuardada();
  readonly usuario = signal<Usuario | null>(this.sesionInicial?.usuario ?? null);
  readonly token = signal<string | null>(this.sesionInicial?.accessToken ?? null);
  readonly estaAutenticado = computed(() => this.usuario() !== null);

  login(email: string, password: string): Observable<LoginResponse> {
    return this.http
      .post<LoginResponse>(`${API_BASE_URL}/auth/login`, { email, password })
      .pipe(tap((respuesta) => this.guardarSesion(respuesta)));
  }

  logout(): void {
    localStorage.removeItem(CLAVE_SESION);
    this.usuario.set(null);
    this.token.set(null);
  }

  private guardarSesion(respuesta: LoginResponse): void {
    localStorage.setItem(CLAVE_SESION, JSON.stringify(respuesta));
    this.usuario.set(respuesta.usuario);
    this.token.set(respuesta.accessToken);
  }

  private leerSesionGuardada(): LoginResponse | null {
    const guardada = localStorage.getItem(CLAVE_SESION);
    if (!guardada) {
      return null;
    }
    try {
      return JSON.parse(guardada) as LoginResponse;
    } catch {
      return null;
    }
  }
}
