import { Component, inject, computed } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { ROL, ROL_LABELS } from '../../../core/models/auth.model';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './sidebar.component.html'
})
export class SidebarComponent {
  private auth = inject(AuthService);

  readonly nombre          = this.auth.nombre;
  readonly rol             = this.auth.rol;
  readonly rolLabel        = computed(() => ROL_LABELS[this.rol() ?? 0] ?? 'Usuario');
  readonly initials        = computed(() => (this.nombre() || 'US').substring(0, 2).toUpperCase());

  readonly isFacturacion   = computed(() => this.rol() === ROL.FACTURACION);
  readonly canWrite        = computed(() => this.rol() === ROL.ADMIN || this.rol() === ROL.SUPERVISOR);
  readonly canAdminInventory = computed(() => this.rol() === ROL.ADMIN || this.rol() === ROL.SUPERVISOR);
  readonly canAdjustInventory = computed(() => this.rol() === ROL.ADMIN);
  readonly canAdminUsers   = computed(() => this.rol() === ROL.ADMIN);
  readonly canViewHistory  = computed(() => {
    const r = this.rol();
    return r === ROL.ADMIN || r === ROL.AUDITOR || r === ROL.SUPERVISOR;
  });
  readonly canImport       = computed(() => {
    const r = this.rol();
    return r === ROL.FACTURACION || r === ROL.ADMIN || r === ROL.SUPERVISOR;
  });

  logout() { this.auth.logout(); }
}
