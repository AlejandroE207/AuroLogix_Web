import { Routes } from '@angular/router';
import { authGuard }       from './core/guards/auth.guard';
import { roleGuard }       from './core/guards/role.guard';
import { notBillingGuard } from './core/guards/not-billing.guard';
import { ROL } from './core/models/auth.model';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () =>
      import('./features/auth/login/login.component').then(m => m.LoginComponent)
  },
  {
    path: 'acceso-denegado',
    loadComponent: () =>
      import('./features/auth/access-denied/access-denied.component').then(m => m.AccessDeniedComponent)
  },
  {
    path: '',
    loadComponent: () =>
      import('./shared/layout/main-layout/main-layout.component').then(m => m.MainLayoutComponent),
    canActivate: [authGuard],
    children: [
      // ── Rutas de acceso general (bloqueadas para Facturación) ─────────────
      {
        path: 'dashboard',
        title: 'Dashboard',
        canActivate: [notBillingGuard],
        loadComponent: () =>
          import('./features/dashboard/dashboard.component').then(m => m.DashboardComponent)
      },
      {
        path: 'bodega',
        title: 'Mapa de Bodega',
        canActivate: [notBillingGuard],
        loadComponent: () =>
          import('./features/dashboard/warehouse-map/warehouse-map.component').then(m => m.WarehouseMapComponent)
      },
      {
        path: 'movimientos',
        title: 'Movimientos',
        canActivate: [notBillingGuard],
        loadComponent: () =>
          import('./features/motion/motion-list/motion-list.component').then(m => m.MotionListComponent)
      },
      {
        path: 'racks',
        title: 'Crear Rack',
        canActivate: [notBillingGuard],
        loadComponent: () =>
          import('./features/racks/rack-create/rack-create.component').then(m => m.RackCreateComponent)
      },
      // ── Rutas con restricción de rol (ya bloquean a Facturación) ─────────
      {
        path: 'picking',
        title: 'Nueva Orden de Picking',
        canActivate: [roleGuard],
        data: { allowedRoles: [ROL.ADMIN, ROL.SUPERVISOR] },
        loadComponent: () =>
          import('./features/picking/picking-create/picking-create.component').then(m => m.PickingCreateComponent)
      },
      {
        path: 'inventario',
        title: 'Inventario pendiente',
        canActivate: [roleGuard],
        data: { allowedRoles: [ROL.ADMIN, ROL.SUPERVISOR] },
        loadComponent: () =>
          import('./features/inventory/inventory-admin/inventory-admin.component').then(m => m.InventoryAdminComponent)
      },
      {
        path: 'usuarios',
        title: 'Usuarios',
        canActivate: [roleGuard],
        data: { allowedRoles: [ROL.ADMIN] },
        loadComponent: () =>
          import('./features/users/user-admin/user-admin.component').then(m => m.UserAdminComponent)
      },
      // ── Rutas compartidas con Facturación ────────────────────────────────
      {
        path: 'ordenes',
        title: 'Órdenes de Picking',
        loadComponent: () =>
          import('./features/picking/picking-orders/picking-orders.component').then(m => m.PickingOrdersComponent)
      },
      // ── Módulo exclusivo de Facturación (+ Admin/Supervisor) ─────────────
      {
        path: 'importar-ordenes',
        title: 'Importar Órdenes',
        canActivate: [roleGuard],
        data: { allowedRoles: [ROL.FACTURACION, ROL.ADMIN, ROL.SUPERVISOR] },
        loadComponent: () =>
          import('./features/picking/picking-import/picking-import.component').then(m => m.PickingImportComponent)
      },
      // ── Redirect por defecto ──────────────────────────────────────────────
      {
        path: 'ajuste-inventario',
        title: 'Ajuste de Inventario',
        canActivate: [roleGuard],
        data: { allowedRoles: [ROL.ADMIN] },
        loadComponent: () =>
          import('./features/inventory/inventory-update/inventory-update.component').then(m => m.InventoryUpdateComponent)
      },
      {
        path: 'historial-ajustes',
        title: 'Historial de Ajustes',
        canActivate: [roleGuard],
        data: { allowedRoles: [ROL.ADMIN, ROL.AUDITOR, ROL.SUPERVISOR] },
        loadComponent: () =>
          import('./features/inventory/adjustment-history/adjustment-history.component').then(m => m.AdjustmentHistoryComponent)
      },
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' }
    ]
  },
  { path: '**', redirectTo: 'login' }
];
