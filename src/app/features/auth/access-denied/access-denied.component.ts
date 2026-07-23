import { Component, inject, computed } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { ROL } from '../../../core/models/auth.model';

@Component({
  selector: 'app-access-denied',
  standalone: true,
  imports: [],
  templateUrl: './access-denied.component.html'
})
export class AccessDeniedComponent {
  private auth   = inject(AuthService);
  private router = inject(Router);

  readonly nombre = this.auth.nombre;

  // Devuelve la ruta principal según el rol del usuario
  readonly homeRoute = computed(() =>
    this.auth.rol() === ROL.FACTURACION ? '/importar-ordenes' : '/dashboard'
  );

  goHome() { this.router.navigate([this.homeRoute()]); }
}
