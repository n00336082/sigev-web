import { Routes } from '@angular/router';
import { Login } from './componentes/login/login';
import { Inicio } from './componentes/inicio/inicio';
import { Productos } from './componentes/productos/productos';
import { Ubicaciones } from './componentes/ubicaciones/ubicaciones';
import { Usuarios } from './componentes/usuarios/usuarios';
import { Inventario } from './componentes/inventario/inventario';
import { Caducidad } from './componentes/caducidad/caducidad';
import { Kardex } from './componentes/kardex/kardex';
import { Ventas } from './componentes/ventas/ventas';
import { Pedidos } from './componentes/pedidos/pedidos';
import { Reportes } from './componentes/reportes/reportes';
import { authGuard, invitadoGuard, rolGuard } from './seguridad/auth-guard';

export const routes: Routes = [
  { path: 'login', component: Login, canActivate: [invitadoGuard] },
  { path: '', redirectTo: 'inicio', pathMatch: 'full' },
  { path: 'inicio', component: Inicio, canActivate: [authGuard] },
  {
    path: 'productos',
    component: Productos,
    canActivate: [rolGuard('ADMINISTRADOR', 'ALMACENERO')],
  },
  {
    path: 'ubicaciones',
    component: Ubicaciones,
    canActivate: [rolGuard('ADMINISTRADOR')],
  },
  {
    path: 'usuarios',
    component: Usuarios,
    canActivate: [rolGuard('ADMINISTRADOR')],
  },
  {
    path: 'inventario',
    component: Inventario,
    canActivate: [rolGuard('ADMINISTRADOR', 'ALMACENERO')],
  },
  {
    path: 'caducidad',
    component: Caducidad,
    canActivate: [rolGuard('ADMINISTRADOR', 'ALMACENERO')],
  },
  {
    path: 'kardex',
    component: Kardex,
    canActivate: [rolGuard('ADMINISTRADOR', 'ALMACENERO')],
  },
  {
    path: 'ventas',
    component: Ventas,
    canActivate: [rolGuard('ADMINISTRADOR', 'CAJERO')],
  },
  {
    path: 'pedidos',
    component: Pedidos,
    canActivate: [rolGuard('ADMINISTRADOR')],
  },
  {
    path: 'reportes',
    component: Reportes,
    canActivate: [rolGuard('DUENO', 'ADMINISTRADOR')],
  },
  { path: '**', redirectTo: 'inicio' },
];
