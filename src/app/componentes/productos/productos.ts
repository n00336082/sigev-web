import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { ProductoService } from '../../servicios/producto-service';
import { UbicacionService } from '../../servicios/ubicacion-service';
import { Producto } from '../../modelos/producto';
import { Ubicacion } from '../../modelos/ubicacion';

@Component({
  selector: 'app-productos',
  imports: [FormsModule],
  templateUrl: './productos.html',
  styleUrl: './productos.css',
})
export class Productos {
  private productoService = inject(ProductoService);
  private ubicacionService = inject(UbicacionService);

  protected productos = signal<Producto[]>([]);
  protected ubicaciones = signal<Ubicacion[]>([]);
  protected busqueda = signal('');
  protected cargando = signal(false);
  protected aviso = signal<{ tipo: 'ok' | 'error'; texto: string } | null>(null);

  protected codigo = '';
  protected nombre = '';
  protected categoria = 'Abarrotes';
  protected unidadMedida = 'Unidad (u.)';
  protected precioVenta = 0;
  protected costoUnitario = 0;
  protected stockMinimo = 10;
  protected ubicacionId = 0;
  protected descripcion = '';

  constructor() {
    this.cargarUbicaciones();
    this.cargarProductos();
  }

  protected cargarUbicaciones(): void {
    this.ubicacionService.listar(true).subscribe({
      next: (lista) => {
        this.ubicaciones.set(lista);
        if (lista.length > 0 && this.ubicacionId === 0) {
          this.ubicacionId = lista[0].id;
        }
      },
      error: () => this.ubicaciones.set([]),
    });
  }

  protected cargarProductos(): void {
    this.cargando.set(true);
    this.productoService.listar(this.busqueda()).subscribe({
      next: (lista) => {
        this.productos.set(lista);
        this.cargando.set(false);
      },
      error: () => {
        this.cargando.set(false);
        this.aviso.set({ tipo: 'error', texto: 'No se pudo cargar el catálogo de productos.' });
      },
    });
  }

  protected alBuscar(evento: Event): void {
    this.busqueda.set((evento.target as HTMLInputElement).value);
    this.cargarProductos();
  }

  protected guardar(): void {
    if (!this.codigo.trim() || !this.nombre.trim() || !this.ubicacionId) {
      this.aviso.set({ tipo: 'error', texto: 'Completa código, nombre y ubicación.' });
      return;
    }
    this.productoService
      .crear({
        codigo: this.codigo.trim(),
        nombre: this.nombre.trim(),
        categoria: this.categoria,
        unidadMedida: this.unidadMedida,
        precioVenta: Number(this.precioVenta),
        costoUnitario: Number(this.costoUnitario),
        stockMinimo: Number(this.stockMinimo),
        descripcion: this.descripcion.trim(),
        ubicacionId: Number(this.ubicacionId),
      })
      .subscribe({
        next: (creado) => {
          this.aviso.set({
            tipo: 'ok',
            texto: `Producto ${creado.codigo} registrado con stock inicial 0.`,
          });
          this.codigo = '';
          this.nombre = '';
          this.precioVenta = 0;
          this.costoUnitario = 0;
          this.stockMinimo = 10;
          this.descripcion = '';
          this.cargarProductos();
        },
        error: (e: HttpErrorResponse) => {
          const texto = e.status === 409 ? 'Ese código de producto ya existe.' : 'No se pudo registrar el producto.';
          this.aviso.set({ tipo: 'error', texto });
        },
      });
  }

  protected alternarEstado(producto: Producto): void {
    this.productoService.cambiarEstado(producto.id, !producto.activo).subscribe({
      next: () => this.cargarProductos(),
      error: () => this.aviso.set({ tipo: 'error', texto: 'No se pudo actualizar el estado.' }),
    });
  }
}
