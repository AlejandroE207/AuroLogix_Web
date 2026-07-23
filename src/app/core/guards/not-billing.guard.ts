import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { ROL } from '../models/auth.model';

/**
 * Bloquea el acceso al rol Facturación (5) en rutas que no le corresponden.
 * Redirige a /acceso-denegado.
 */
export const notBillingGuard: CanActivateFn = () => {
  const auth   = inject(AuthService);
  const router = inject(Router);
  return auth.rol() === ROL.FACTURACION
    ? router.createUrlTree(['/acceso-denegado'])
    : true;
};
