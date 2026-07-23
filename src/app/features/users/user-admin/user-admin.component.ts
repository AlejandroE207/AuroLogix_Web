import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { PageTitleService } from '../../../core/services/page-title.service';
import { UserService } from '../../../core/services/user.service';
import { USER_ROLES, UserMutationPayload, UserRecord } from '../../../core/models/user.model';

type Notice = { type: 'success' | 'error'; text: string };

@Component({
  selector: 'app-user-admin',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './user-admin.component.html'
})
export class UserAdminComponent implements OnInit {
  private fb = inject(FormBuilder);
  private userService = inject(UserService);
  private titleSvc = inject(PageTitleService);

  readonly roles = USER_ROLES;
  readonly today = new Date().toISOString().slice(0, 10);
  readonly users = signal<UserRecord[]>([]);
  readonly loadingUsers = signal(true);
  readonly saving = signal(false);
  readonly search = signal('');
  readonly selectedUser = signal<UserRecord | null>(null);
  readonly visibleUsers = computed(() => {
    const query = this.search().trim().toLowerCase();
    const items = this.users();

    if (!query) {
      return items;
    }

    return items.filter(user => {
      const rol = this.roleLabel(user.rol).toLowerCase();
      return [user.nombre, String(user.id), rol, user.activo ? 'activo' : 'inactivo']
        .some(value => value.toLowerCase().includes(query));
    });
  });
  readonly stats = computed(() => ({
    total: this.users().length,
    activos: this.users().filter(user => user.activo).length,
    inactivos: this.users().filter(user => !user.activo).length
  }));

  notice: Notice | null = null;

  form = this.fb.nonNullable.group({
    id: [0, [Validators.min(0)]],
    nombre: ['', [Validators.required, Validators.minLength(3)]],
    contrasena: ['', [Validators.required, Validators.minLength(6)]],
    rol: [2, [Validators.required]],
    activo: [true],
    creado: [this.today, [Validators.required]],
    actualizado: [this.today, [Validators.required]]
  });

  ngOnInit() {
    this.titleSvc.set('Usuarios', 'Creación y actualización de usuarios');
    this.configurePasswordValidators(false);
    this.loadUsers();
  }

  isEditMode() {
    return (this.form.controls.id.value ?? 0) > 0;
  }

  submitLabel() {
    return this.isEditMode() ? 'Actualizar usuario' : 'Crear usuario';
  }

  save() {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }

    const payload = this.buildPayload();
    this.saving.set(true);
    this.notice = null;

    const request$ = payload.id > 0
      ? this.userService.updateUser(payload.id, payload)
      : this.userService.createUser(payload);

    request$.pipe(finalize(() => { this.saving.set(false); })).subscribe({
      next: response => {
        this.notice = {
          type: 'success',
          text: response.message || (payload.id > 0 ? 'Usuario actualizado correctamente.' : 'Usuario creado correctamente.')
        };

        this.form.patchValue({
          id: payload.id > 0 ? payload.id : 0,
          actualizado: this.today
        });

        if (payload.id === 0) {
          this.form.patchValue({
            nombre: '',
            contrasena: '',
            rol: 2,
            activo: true,
            creado: this.today,
            actualizado: this.today
          });
        }

        this.loadUsers(false);
      },
      error: () => {
        this.notice = {
          type: 'error',
          text: payload.id > 0 ? 'No fue posible actualizar el usuario.' : 'No fue posible crear el usuario.'
        };
      }
    });
  }

  resetForm() {
    this.notice = null;
    this.selectedUser.set(null);
    this.configurePasswordValidators(false);
    this.form.reset({
      id: 0,
      nombre: '',
      contrasena: '',
      rol: 2,
      activo: true,
      creado: this.today,
      actualizado: this.today
    });
  }

  selectUser(user: UserRecord) {
    this.selectedUser.set(user);
    this.notice = null;
    this.configurePasswordValidators(true);

    this.form.patchValue({
      id: user.id,
      nombre: user.nombre ?? '',
      contrasena: '',
      rol: user.rol ?? 2,
      activo: user.activo ?? true,
      creado: user.creado ?? this.today,
      actualizado: this.today
    });

    this.form.controls.contrasena.setValidators([Validators.minLength(6)]);
    this.form.controls.contrasena.updateValueAndValidity();
  }

  clearSearch() {
    this.search.set('');
  }

  refreshUsers() {
    this.loadUsers();
  }

  roleLabel(role: number) {
    return this.roles.find(item => item.value === role)?.label ?? `Rol ${role}`;
  }

  userBadge(user: UserRecord) {
    return `${user.nombre.substring(0, 2).toUpperCase()}-${user.id}`;
  }

  private buildPayload(): UserMutationPayload {
    const selected = this.selectedUser();
    const password = this.form.controls.contrasena.value.trim() || selected?.contrasena || '';

    return {
      id: this.form.controls.id.value ?? 0,
      nombre: this.form.controls.nombre.value.trim(),
      contrasena: password,
      rol: Number(this.form.controls.rol.value),
      activo: this.form.controls.activo.value,
      creado: this.form.controls.creado.value,
      actualizado: this.today
    };
  }

  private loadUsers(showLoading = true) {
    if (showLoading) {
      this.loadingUsers.set(true);
    }

    this.userService.listAllUsers().pipe(finalize(() => this.loadingUsers.set(false))).subscribe({
      next: users => {
        this.users.set(users ?? []);

        if (this.selectedUser()) {
          const refreshed = users.find(user => user.id === this.selectedUser()?.id) ?? null;
          this.selectedUser.set(refreshed);
          if (refreshed) {
            this.form.patchValue({
              id: refreshed.id,
              nombre: refreshed.nombre ?? '',
              rol: refreshed.rol ?? 2,
              activo: refreshed.activo ?? true,
              creado: refreshed.creado ?? this.today,
              actualizado: this.today
            });
          }
        }
      },
      error: () => {
        this.notice = {
          type: 'error',
          text: 'No fue posible cargar el listado de usuarios.'
        };
      }
    });
  }

  private configurePasswordValidators(isEditMode: boolean) {
    const control = this.form.controls.contrasena;
    control.setValidators(isEditMode ? [Validators.minLength(6)] : [Validators.required, Validators.minLength(6)]);
    control.updateValueAndValidity({ emitEvent: false });
  }
}