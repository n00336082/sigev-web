import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ReporteService } from '../../servicios/reporte-service';
import { InventarioService } from '../../servicios/inventario-service';
import { UsuarioService } from '../../servicios/usuario-service';
import { AuthService } from '../../servicios/auth-service';
import { ResumenReporte } from '../../modelos/reporte';
import { MovimientoKardex } from '../../modelos/inventario';

@Component({
  selector: 'app-inicio',
  imports: [RouterLink],
  templateUrl: './inicio.html',
  styleUrl: './inicio.css',
})
export class Inicio {
  private reporteService = inject(ReporteService);
  private inventarioService = inject(InventarioService);
  protected usuarioService = inject(UsuarioService);
  protected authService = inject(AuthService);

  protected resumen = signal<ResumenReporte | null>(null);
  protected movimientos = signal<MovimientoKardex[]>([]);
  protected cargando = signal(false);
  protected error = signal(false);

  constructor() {
    this.cargar();
  }

  protected cargar(): void {
    this.cargando.set(true);
    this.error.set(false);
    this.reporteService.obtenerResumen().subscribe({
      next: (datos) => {
        this.resumen.set(datos);
        this.cargando.set(false);
      },
      error: () => {
        this.error.set(true);
        this.cargando.set(false);
      },
    });
    this.inventarioService.listarKardex().subscribe({
      next: (lista) => this.movimientos.set(lista.slice(0, 6)),
      error: () => this.movimientos.set([]),
    });
  }
}
