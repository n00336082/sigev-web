import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { InventarioService } from '../../servicios/inventario-service';
import { ProductoService } from '../../servicios/producto-service';
import { UsuarioService } from '../../servicios/usuario-service';
import { Lote } from '../../modelos/inventario';
import { Producto } from '../../modelos/producto';

@Component({
  selector: 'app-inventario',
  imports: [FormsModule],
  templateUrl: './inventario.html',
  styleUrl: './inventario.css',
})
export class Inventario {
  private inventarioService = inject(InventarioService);
  private productoService = inject(ProductoService);
  private usuarioService = inject(UsuarioService);

  protected lotes = signal<Lote[]>([]);
  protected productos = signal<Producto[]>([]);
  protected filtroSituacion = signal('');
  protected aviso = signal<{ tipo: 'ok' | 'error'; texto: string } | null>(null);

  protected productoId = 0;
  protected codigoLote = '';
  protected fechaVencimiento = '';
  protected cantidad = 10;
  protected costoUnitario = 0;
  protected observacion = '';

  constructor() {
    this.cargarProductos();
    this.cargarLotes();
  }

  protected cargarProductos(): void {
    this.productoService.listar().subscribe({
      next: (lista) => {
        this.productos.set(lista);
        if (lista.length > 0 && this.productoId === 0) {
          this.productoId = lista[0].id;
          this.costoUnitario = lista[0].costoUnitario;
        }
      },
      error: () => this.productos.set([]),
    });
  }

  protected cargarLotes(): void {
    this.inventarioService.listarLotes(this.filtroSituacion()).subscribe({
      next: (lista) => this.lotes.set(lista),
      error: () => this.aviso.set({ tipo: 'error', texto: 'No se pudieron cargar los lotes.' }),
    });
  }

  protected alCambiarFiltro(evento: Event): void {
    this.filtroSituacion.set((evento.target as HTMLSelectElement).value);
    this.cargarLotes();
  }

  protected alCambiarProducto(): void {
    const encontrado = this.productos().find((p) => p.id === Number(this.productoId));
    if (encontrado) {
      this.costoUnitario = encontrado.costoUnitario;
    }
  }

  protected registrarEntrada(): void {
    if (!this.productoId || !this.codigoLote.trim() || !this.fechaVencimiento || this.cantidad <= 0) {
      this.aviso.set({ tipo: 'error', texto: 'Completa producto, código de lote, fecha de vencimiento y cantidad.' });
      return;
    }
    this.inventarioService
      .registrarEntrada({
        productoId: Number(this.productoId),
        codigoLote: this.codigoLote.trim(),
        fechaVencimiento: this.fechaVencimiento,
        cantidad: Number(this.cantidad),
        costoUnitario: Number(this.costoUnitario),
        usuarioResponsable: this.usuarioService.usuarioActual().nombre,
        observacion: this.observacion.trim(),
      })
      .subscribe({
        next: (nuevo) => {
          this.aviso.set({
            tipo: 'ok',
            texto: `Entrada registrada: lote ${nuevo.codigoLote} (+${nuevo.cantidadInicial} u.).`,
          });
          this.codigoLote = '';
          this.fechaVencimiento = '';
          this.cantidad = 10;
          this.observacion = '';
          this.cargarLotes();
        },
        error: (e: HttpErrorResponse) => {
          const texto = e.status === 409 ? 'Ya existe un lote con ese código.' : 'No se pudo registrar la entrada.';
          this.aviso.set({ tipo: 'error', texto });
        },
      });
  }
}
