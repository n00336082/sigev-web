import { Routes } from '@angular/router';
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

export const routes: Routes = [
  { path: '', redirectTo: 'inicio', pathMatch: 'full' },
  { path: 'inicio', component: Inicio },
  { path: 'productos', component: Productos },
  { path: 'ubicaciones', component: Ubicaciones },
  { path: 'usuarios', component: Usuarios },
  { path: 'inventario', component: Inventario },
  { path: 'caducidad', component: Caducidad },
  { path: 'kardex', component: Kardex },
  { path: 'ventas', component: Ventas },
  { path: 'pedidos', component: Pedidos },
  { path: 'reportes', component: Reportes },
  { path: '**', redirectTo: 'inicio' },
];
