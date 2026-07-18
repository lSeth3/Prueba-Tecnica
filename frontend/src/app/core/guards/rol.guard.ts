import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Rol } from '../models/usuario.model';
import { AuthService } from '../services/auth.service';

/** Uso: { path: '...', canActivate: [rolGuard], data: { roles: [ROLES.APROBADOR] } } */
export const rolGuard: CanActivateFn = (route) => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const rolesPermitidos = route.data['roles'] as Rol[] | undefined;
  const rolActual = authService.usuario()?.rol;

  if (!rolesPermitidos || (rolActual && rolesPermitidos.includes(rolActual))) {
    return true;
  }
  return router.createUrlTree(['/solicitudes']);
};
