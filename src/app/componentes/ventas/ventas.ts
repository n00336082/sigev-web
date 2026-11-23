import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { ProductoService } from '../../servicios/producto-service';
import { VentaService } from '../../servicios/venta-service';
import { UsuarioService } from '../../servicios/usuario-service';
import { Producto } from '../../modelos/producto';
import { DetalleVenta, Venta } from '../../modelos/venta';

interface ItemCarrito {
  producto: Producto;
  cantidad: number;
}

@Component({
  selector: 'app-ventas',
  imports: [FormsModule],
  templateUrl: './ventas.html',
  styleUrl: './ventas.css',
})
export class Ventas {
  private productoService = inject(ProductoService);
  private ventaService = inject(VentaService);
  private usuarioService = inject(UsuarioService);

  protected productos = signal<Producto[]>([]);
  protected carrito = signal<ItemCarrito[]>([]);
  protected ventas = signal<Venta[]>([]);
  protected detalles = signal<DetalleVenta[]>([]);
  protected ventaDetalle = signal<Venta | null>(null);
  protected busqueda = signal('');
  protected aviso = signal<{ tipo: 'ok' | 'error'; texto: string } | null>(null);

  protected cliente = 'Público en general';
  protected metodoPago = signal('EFECTIVO');
  protected montoRecibido = signal(0);

  protected total = computed(() => {
    let suma = 0;
    for (const item of this.carrito()) {
      suma += item.producto.precioVenta * item.cantidad;
    }
    return Math.round(suma * 100) / 100;
  });

  protected subtotal = computed(() => Math.round((this.total() / 1.18) * 100) / 100);
  protected igv = computed(() => Math.round((this.total() - this.subtotal()) * 100) / 100);
  protected vuelto = computed(() => {
    if (this.metodoPago() !== 'EFECTIVO') {
      return 0;
    }
    const dif = this.montoRecibido() - this.total();
    return dif > 0 ? Math.round(dif * 100) / 100 : 0;
  });

  constructor() {
    this.cargarProductos();
    this.cargarVentas();
  }

  protected cargarProductos(): void {
    this.productoService.listar(this.busqueda()).subscribe({
      next: (lista) => this.productos.set(lista.filter((p) => p.activo)),
      error: () => this.productos.set([]),
    });
  }

  protected cargarVentas(): void {
    this.ventaService.listar().subscribe({
      next: (lista) => this.ventas.set(lista),
      error: () => this.ventas.set([]),
    });
  }

  protected alBuscar(evento: Event): void {
    this.busqueda.set((evento.target as HTMLInputElement).value);
    this.cargarProductos();
  }

  protected agregar(producto: Producto): void {
    if (producto.stockVigente <= 0) {
      return;
    }
    const lista = [...this.carrito()];
    const existente = lista.find((i) => i.producto.id === producto.id);
    if (existente) {
      if (existente.cantidad < producto.stockVigente) {
        existente.cantidad += 1;
      }
    } else {
      lista.push({ producto, cantidad: 1 });
    }
    this.carrito.set(lista);
  }

  protected cambiarCantidad(productoId: number, delta: number): void {
    const lista: ItemCarrito[] = [];
    for (const item of this.carrito()) {
      if (item.producto.id === productoId) {
        const nueva = item.cantidad + delta;
        if (nueva > 0 && nueva <= item.producto.stockVigente) {
          lista.push({ producto: item.producto, cantidad: nueva });
        }
      } else {
        lista.push(item);
      }
    }
    this.carrito.set(lista);
  }

  protected alCambiarMonto(evento: Event): void {
    this.montoRecibido.set(Number((evento.target as HTMLInputElement).value) || 0);
  }

  protected cobrarSimulado(): void {
    if (this.carrito().length === 0) {
      this.aviso.set({ tipo: 'error', texto: 'Agrega al menos un producto al carrito.' });
      return;
    }
    if (this.metodoPago() === 'EFECTIVO' && this.montoRecibido() < this.total()) {
      this.aviso.set({ tipo: 'error', texto: 'El monto recibido es menor al total a cobrar.' });
      return;
    }
    const items = this.carrito().map((i) => ({
      productoId: i.producto.id,
      cantidad: i.cantidad,
    }));

    this.ventaService
      .registrarVenta({
        cliente: this.cliente.trim() || 'Público en general',
        metodoPago: this.metodoPago(),
        montoRecibido: this.metodoPago() === 'EFECTIVO' ? this.montoRecibido() : this.total(),
        usuarioResponsable: this.usuarioService.usuarioActual().nombre,
        items,
      })
      .subscribe({
        next: (venta) => {
          this.aviso.set({
            tipo: 'ok',
            texto: `Venta ${venta.numeroComprobante} registrada por S/ ${venta.total.toFixed(2)} (cobro simulado y salida FEFO aplicada).`,
          });
          this.carrito.set([]);
          this.montoRecibido.set(0);
          this.cargarProductos();
          this.cargarVentas();
        },
        error: (e: HttpErrorResponse) => {
          const texto = e.status === 409 ? 'Stock vigente insuficiente para completar la venta.' : 'No se pudo registrar la venta.';
          this.aviso.set({ tipo: 'error', texto });
        },
      });
  }

  protected verDetalle(venta: Venta): void {
    this.ventaDetalle.set(venta);
    this.ventaService.listarDetalles(venta.id).subscribe({
      next: (lista) => this.detalles.set(lista),
      error: () => this.detalles.set([]),
    });
  }

  protected devolver(venta: Venta): void {
    this.ventaService.registrarDevolucion(venta.id, this.usuarioService.usuarioActual().nombre).subscribe({
      next: () => {
        this.aviso.set({ tipo: 'ok', texto: `Devolución registrada para ${venta.numeroComprobante}.` });
        this.cargarProductos();
        this.cargarVentas();
      },
      error: () => this.aviso.set({ tipo: 'error', texto: 'No se pudo registrar la devolución.' }),
    });
  }
}
