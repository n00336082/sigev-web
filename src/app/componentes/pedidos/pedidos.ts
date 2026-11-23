import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { PedidoService } from '../../servicios/pedido-service';
import { ProductoService } from '../../servicios/producto-service';
import { UsuarioService } from '../../servicios/usuario-service';
import { Pedido } from '../../modelos/pedido';
import { Producto } from '../../modelos/producto';

@Component({
  selector: 'app-pedidos',
  imports: [FormsModule],
  templateUrl: './pedidos.html',
  styleUrl: './pedidos.css',
})
export class Pedidos {
  private pedidoService = inject(PedidoService);
  private productoService = inject(ProductoService);
  private usuarioService = inject(UsuarioService);

  protected pedidos = signal<Pedido[]>([]);
  protected productos = signal<Producto[]>([]);
  protected aviso = signal<{ tipo: 'ok' | 'error'; texto: string } | null>(null);

  protected proveedor = '';
  protected productoId = 0;
  protected cantidadSolicitada = 30;
  protected precioProveedor = 0;
  protected tipoCredito = 'CONTADO';
  protected observacion = '';

  constructor() {
    this.cargarProductos();
    this.cargarPedidos();
  }

  protected cargarProductos(): void {
    this.productoService.listar().subscribe({
      next: (lista) => {
        this.productos.set(lista);
        if (lista.length > 0 && this.productoId === 0) {
          this.productoId = lista[0].id;
          this.precioProveedor = lista[0].costoUnitario;
        }
      },
      error: () => this.productos.set([]),
    });
  }

  protected cargarPedidos(): void {
    this.pedidoService.listar().subscribe({
      next: (lista) => this.pedidos.set(lista),
      error: () => this.pedidos.set([]),
    });
  }

  protected crear(): void {
    if (!this.proveedor.trim() || !this.productoId || this.cantidadSolicitada <= 0) {
      this.aviso.set({ tipo: 'error', texto: 'Completa proveedor, producto y cantidad solicitada.' });
      return;
    }
    this.pedidoService
      .crear({
        proveedor: this.proveedor.trim(),
        productoId: Number(this.productoId),
        cantidadSolicitada: Number(this.cantidadSolicitada),
        precioProveedor: Number(this.precioProveedor),
        tipoCredito: this.tipoCredito,
        observacion: this.observacion.trim(),
        usuarioResponsable: this.usuarioService.usuarioActual().nombre,
      })
      .subscribe({
        next: () => {
          this.aviso.set({ tipo: 'ok', texto: 'Pedido a proveedor registrado.' });
          this.proveedor = '';
          this.observacion = '';
          this.cargarPedidos();
        },
        error: () => this.aviso.set({ tipo: 'error', texto: 'No se pudo registrar el pedido.' }),
      });
  }

  protected recibir(pedido: Pedido, cantidad: number): void {
    this.pedidoService.registrarRecepcion(pedido.id, cantidad).subscribe({
      next: () => {
        this.aviso.set({ tipo: 'ok', texto: `Recepción actualizada para pedido #${pedido.id}.` });
        this.cargarPedidos();
      },
      error: () => this.aviso.set({ tipo: 'error', texto: 'No se pudo actualizar la recepción.' }),
    });
  }

  protected recibirParcial(pedido: Pedido): void {
    const faltante = pedido.cantidadSolicitada - pedido.cantidadRecibida;
    const parcial = faltante > 1 ? Math.floor(faltante / 2) : 1;
    this.recibir(pedido, parcial);
  }
}
