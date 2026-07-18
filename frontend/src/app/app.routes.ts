import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { rolGuard } from './core/guards/rol.guard';
import { ROLES } from './core/models/usuario.model';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'solicitudes' },
  {
    path: 'login',
    loadComponent: () => import('./features/login/login').then((m) => m.Login),
  },
  {
    path: 'solicitudes',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/solicitudes/solicitudes-list/solicitudes-list').then(
        (m) => m.SolicitudesList,
      ),
  },
  {
    path: 'solicitudes/conflictos',
    canActivate: [authGuard, rolGuard],
    data: { roles: [ROLES.APROBADOR] },
    loadComponent: () => import('./features/conflictos/conflictos').then((m) => m.Conflictos),
  },
  {
    path: 'solicitudes/nueva',
    canActivate: [authGuard, rolGuard],
    data: { roles: [ROLES.EMPLEADO] },
    loadComponent: () =>
      import('./features/solicitudes/solicitud-form/solicitud-form').then((m) => m.SolicitudForm),
  },
  {
    path: 'solicitudes/:id/editar',
    canActivate: [authGuard, rolGuard],
    data: { roles: [ROLES.EMPLEADO] },
    loadComponent: () =>
      import('./features/solicitudes/solicitud-form/solicitud-form').then((m) => m.SolicitudForm),
  },
  {
    path: 'solicitudes/:id',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/solicitudes/solicitud-detail/solicitud-detail').then(
        (m) => m.SolicitudDetail,
      ),
  },
  { path: '**', redirectTo: 'solicitudes' },
];
