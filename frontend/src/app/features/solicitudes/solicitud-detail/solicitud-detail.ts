import { DatePipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { EstadoTransicion } from '../../../core/models/estado.model';
import { Solicitud } from '../../../core/models/solicitud.model';
import { AuthService } from '../../../core/services/auth.service';
import { NotificacionService } from '../../../core/services/notificacion.service';
import { SolicitudesService } from '../../../core/services/solicitudes.service';
import { etiquetaEstado } from '../../../core/utils/etiqueta-estado';
import { extraerMensajeError } from '../../../core/utils/extraer-mensaje-error';

@Component({
  selector: 'app-solicitud-detail',
  imports: [RouterLink, DatePipe],
  templateUrl: './solicitud-detail.html',
  styleUrl: './solicitud-detail.scss',
})
export class SolicitudDetail implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly solicitudesService = inject(SolicitudesService);
  protected readonly authService = inject(AuthService);
  private readonly notificacionService = inject(NotificacionService);

  protected readonly solicitud = signal<Solicitud | null>(null);
  protected readonly transiciones = signal<EstadoTransicion[]>([]);
  protected readonly cargando = signal(true);
  protected readonly ejecutandoTransicion = signal(false);
  protected readonly mostrandoConfirmacionEliminar = signal(false);
  protected readonly eliminando = signal(false);

  protected readonly esDueno = computed(
    () => this.solicitud()?.solicitante.id === this.authService.usuario()?.id,
  );
  protected readonly puedeEditar = computed(
    () => this.esDueno() && this.solicitud()?.estado.nombre === 'borrador',
  );

  private get id(): string {
    return this.route.snapshot.paramMap.get('id')!;
  }

  ngOnInit(): void {
    this.cargar();
  }

  private cargar(): void {
    this.cargando.set(true);
    forkJoin({
      solicitud: this.solicitudesService.obtenerUno(this.id),
      transiciones: this.solicitudesService.obtenerTransiciones(this.id),
    }).subscribe({
      next: ({ solicitud, transiciones }) => {
        this.solicitud.set(solicitud);
        this.transiciones.set(transiciones);
        this.cargando.set(false);
      },
      error: (err) => {
        this.cargando.set(false);
        this.notificacionService.error(extraerMensajeError(err));
        void this.router.navigate(['/solicitudes']);
      },
    });
  }

  protected etiqueta(nombreEstado: string): string {
    return etiquetaEstado(nombreEstado, this.authService.usuario()?.rol);
  }

  protected ejecutarTransicion(nombreEstado: string): void {
    this.ejecutandoTransicion.set(true);
    this.solicitudesService.cambiarEstado(this.id, nombreEstado).subscribe({
      next: () => {
        this.ejecutandoTransicion.set(false);
        this.notificacionService.exito(`Solicitud pasó a "${this.etiqueta(nombreEstado)}".`);
        this.cargar();
      },
      error: (err) => {
        this.ejecutandoTransicion.set(false);
        this.notificacionService.error(extraerMensajeError(err));
      },
    });
  }

  protected eliminar(): void {
    this.mostrandoConfirmacionEliminar.set(true);
  }

  protected cancelarEliminacion(): void {
    this.mostrandoConfirmacionEliminar.set(false);
  }

  protected confirmarEliminacion(): void {
    this.eliminando.set(true);
    this.solicitudesService.eliminar(this.id).subscribe({
      next: () => {
        this.eliminando.set(false);
        this.mostrandoConfirmacionEliminar.set(false);
        this.notificacionService.exito('Solicitud eliminada.');
        void this.router.navigate(['/solicitudes']);
      },
      error: (err) => {
        this.eliminando.set(false);
        this.notificacionService.error(extraerMensajeError(err));
      },
    });
  }
}
