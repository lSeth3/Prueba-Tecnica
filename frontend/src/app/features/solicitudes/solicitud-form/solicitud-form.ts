import { Component, inject, OnInit, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TIPOS_SOLICITUD, TipoSolicitud } from '../../../core/models/solicitud.model';
import { NotificacionService } from '../../../core/services/notificacion.service';
import { SolicitudesService } from '../../../core/services/solicitudes.service';
import { aInputDatetimeLocal } from '../../../core/utils/fecha';
import { extraerMensajeError } from '../../../core/utils/extraer-mensaje-error';
import { rangoFechasValidator } from '../../../core/utils/validadores';

@Component({
  selector: 'app-solicitud-form',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './solicitud-form.html',
  styleUrl: './solicitud-form.scss',
})
export class SolicitudForm implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly solicitudesService = inject(SolicitudesService);
  private readonly notificacionService = inject(NotificacionService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly tipos = TIPOS_SOLICITUD;
  protected readonly idSolicitud = signal<string | null>(null);
  protected readonly modoEdicion = signal(false);
  protected readonly cargando = signal(false);
  protected readonly cargandoSolicitud = signal(false);

  protected readonly form = this.fb.group(
    {
      tipo: this.fb.control<TipoSolicitud>('transporte', Validators.required),
      titulo: ['', [Validators.required, Validators.minLength(5), Validators.maxLength(150)]],
      descripcion: [''],
      recurso: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(120)]],
      fechaInicio: ['', Validators.required],
      fechaFin: ['', Validators.required],
    },
    { validators: rangoFechasValidator },
  );

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      return;
    }
    this.idSolicitud.set(id);
    this.modoEdicion.set(true);
    this.cargandoSolicitud.set(true);

    this.solicitudesService.obtenerUno(id).subscribe({
      next: (solicitud) => {
        this.cargandoSolicitud.set(false);
        if (solicitud.estado.nombre !== 'borrador') {
          this.notificacionService.error(
            'Solo se puede editar una solicitud en estado "borrador".',
          );
          void this.router.navigate(['/solicitudes', id]);
          return;
        }
        this.form.patchValue({
          tipo: solicitud.tipo,
          titulo: solicitud.titulo,
          descripcion: solicitud.descripcion ?? '',
          recurso: solicitud.recurso,
          fechaInicio: aInputDatetimeLocal(solicitud.fechaInicio),
          fechaFin: aInputDatetimeLocal(solicitud.fechaFin),
        });
      },
      error: (err) => {
        this.cargandoSolicitud.set(false);
        this.notificacionService.error(extraerMensajeError(err));
        void this.router.navigate(['/solicitudes']);
      },
    });
  }

  enviar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.notificarErrorDeValidacion();
      return;
    }

    this.cargando.set(true);
    const valores = this.form.getRawValue();
    const dto = {
      tipo: valores.tipo,
      titulo: valores.titulo,
      descripcion: valores.descripcion || undefined,
      recurso: valores.recurso,
      fechaInicio: new Date(valores.fechaInicio).toISOString(),
      fechaFin: new Date(valores.fechaFin).toISOString(),
    };

    const id = this.idSolicitud();
    const peticion = id
      ? this.solicitudesService.actualizar(id, dto)
      : this.solicitudesService.crear(dto);

    peticion.subscribe({
      next: (solicitud) => {
        this.cargando.set(false);
        this.notificacionService.exito(
          id ? 'Solicitud actualizada.' : 'Solicitud creada en borrador.',
        );
        void this.router.navigate(['/solicitudes', solicitud.id]);
      },
      error: (err) => {
        this.cargando.set(false);
        this.notificacionService.error(extraerMensajeError(err));
      },
    });
  }

  /** Además del error inline bajo cada campo, se avisa por toast qué falta
   * exactamente — el usuario no debería tener que buscar el campo marcado en
   * rojo para saber qué corregir. Se prioriza la fecha porque es el error
   * más fácil de pasar por alto (los inputs no muestran nada "roto" a simple
   * vista si quedan vacíos). */
  private notificarErrorDeValidacion(): void {
    const controles = this.form.controls;

    if (controles.fechaInicio.invalid || controles.fechaFin.invalid) {
      this.notificacionService.error('Debes indicar la fecha de inicio y la fecha de fin.');
      return;
    }
    if (this.form.errors?.['rangoFechasInvalido']) {
      this.notificacionService.error('La fecha de fin debe ser posterior a la fecha de inicio.');
      return;
    }
    if (controles.titulo.invalid) {
      this.notificacionService.error('El título debe tener al menos 5 caracteres.');
      return;
    }
    if (controles.recurso.invalid) {
      this.notificacionService.error('El recurso debe tener al menos 3 caracteres.');
      return;
    }
    this.notificacionService.error('Revisa los campos marcados en el formulario.');
  }
}
