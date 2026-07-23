import { inject } from '@angular/core';
import { CanActivateFn, ActivatedRouteSnapshot, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

export const roleGuard: CanActivateFn = (route: ActivatedRouteSnapshot) => {
  const auth    = inject(AuthService);
  const router  = inject(Router);
  const allowed: number[] = route.data['allowedRoles'] ?? [];
  const rol = auth.rol();
  return (rol !== null && allowed.includes(rol))
    ? true
    : router.createUrlTree(['/dashboard']);
};
