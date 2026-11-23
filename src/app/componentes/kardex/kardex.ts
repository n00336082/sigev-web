import { Component, inject, signal } from '@angular/core';
import { InventarioService } from '../../servicios/inventario-service';
import { ProductoService } from '../../servicios/producto-service';
import { MovimientoKardex } from '../../modelos/inventario';
import { Producto } from '../../modelos/producto';

@Component({
  selector: 'app-kardex',
  imports: [],
  templateUrl: './kardex.html',
  styleUrl: './kardex.css',
})
export class Kardex {
  private inventarioService = inject(InventarioService);
  private productoService = inject(ProductoService);

  protected movimientos = signal<MovimientoKardex[]>([]);
  protected reposicion = signal<Producto[]>([]);
  protected filtroTipo = signal('');

  constructor() {
    this.cargar();
  }

  protected cargar(): void {
    this.inventarioService.listarKardex(this.filtroTipo()).subscribe({
      next: (lista) => this.movimientos.set(lista),
      error: () => this.movimientos.set([]),
    });
    this.productoService.listarReposicion().subscribe({
      next: (lista) => this.reposicion.set(lista),
      error: () => this.reposicion.set([]),
    });
  }

  protected alCambiarTipo(evento: Event): void {
    this.filtroTipo.set((evento.target as HTMLSelectElement).value);
    this.cargar();
  }
}
