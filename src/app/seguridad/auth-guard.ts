import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../servicios/auth-service';

export const authGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);
  if (authService.estaAutenticado()) {
    return true;
  }
  return router.createUrlTree(['/login']);
};

export const invitadoGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);
  if (!authService.estaAutenticado()) {
    return true;
  }
  return router.createUrlTree(['/inicio']);
};

export function rolGuard(...roles: string[]): CanActivateFn {
  return () => {
    const authService = inject(AuthService);
    const router = inject(Router);
    if (!authService.estaAutenticado()) {
      return router.createUrlTree(['/login']);
    }
    if (authService.tieneRol(...roles)) {
      return true;
    }
    return router.createUrlTree(['/inicio']);
  };
}
