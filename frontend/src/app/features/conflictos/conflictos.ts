import { DatePipe } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ConflictoSolapamiento } from '../../core/models/solicitud.model';
import { NotificacionService } from '../../core/services/notificacion.service';
import { SolicitudesService } from '../../core/services/solicitudes.service';
import { extraerMensajeError } from '../../core/utils/extraer-mensaje-error';

@Component({
  selector: 'app-conflictos',
  imports: [RouterLink, DatePipe],
  templateUrl: './conflictos.html',
  styleUrl: './conflictos.scss',
})
export class Conflictos implements OnInit {
  private readonly solicitudesService = inject(SolicitudesService);
  private readonly notificacionService = inject(NotificacionService);

  protected readonly conflictos = signal<ConflictoSolapamiento[]>([]);
  protected readonly cargando = signal(true);

  ngOnInit(): void {
    this.solicitudesService.obtenerConflictos().subscribe({
      next: (conflictos) => {
        this.conflictos.set(conflictos);
        this.cargando.set(false);
      },
      error: (err) => {
        this.cargando.set(false);
        this.notificacionService.error(extraerMensajeError(err));
      },
    });
  }
}
