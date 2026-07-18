import { DatePipe } from '@angular/common';
import { Component, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ROLES } from '../../../core/models/usuario.model';
import { AuthService } from '../../../core/services/auth.service';
import { EstadosService } from '../../../core/services/estados.service';
import { SolicitudesService } from '../../../core/services/solicitudes.service';
import { TIPOS_SOLICITUD, TipoSolicitud } from '../../../core/models/solicitud.model';
import { etiquetaEstado } from '../../../core/utils/etiqueta-estado';

@Component({
  selector: 'app-solicitudes-list',
  imports: [RouterLink, DatePipe],
  templateUrl: './solicitudes-list.html',
  styleUrl: './solicitudes-list.scss',
})
export class SolicitudesList {
  protected readonly authService = inject(AuthService);
  protected readonly estadosService = inject(EstadosService);
  protected readonly solicitudesService = inject(SolicitudesService);

  protected readonly tipos = TIPOS_SOLICITUD;
  protected readonly roles = ROLES;
  protected readonly filtroEstado = signal<string>('');
  protected readonly filtroTipo = signal<TipoSolicitud | ''>('');

  constructor() {
    this.estadosService.cargarCatalogo();

    // Filtros reactivos: cualquier cambio en los signals de filtro dispara
    // automáticamente una nueva carga, sin conectar manualmente eventos.
    effect(() => {
      this.solicitudesService.cargar({
        estado: this.filtroEstado() || undefined,
        tipo: this.filtroTipo() || undefined,
      });
    });
  }

  protected cambiarFiltroEstado(valor: string): void {
    this.filtroEstado.set(valor);
  }

  protected cambiarFiltroTipo(valor: string): void {
    this.filtroTipo.set(valor as TipoSolicitud | '');
  }

  protected etiqueta(nombreEstado: string): string {
    return etiquetaEstado(nombreEstado, this.authService.usuario()?.rol);
  }
}
