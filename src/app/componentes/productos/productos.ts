import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { ProductoService } from '../../servicios/producto-service';
import { UbicacionService } from '../../servicios/ubicacion-service';
import { AuthService } from '../../servicios/auth-service';
import { Producto } from '../../modelos/producto';
import { Ubicacion } from '../../modelos/ubicacion';
import { exportarTablaExcel } from '../../excel';

@Component({
  selector: 'app-productos',
  imports: [FormsModule],
  templateUrl: './productos.html',
  styleUrl: './productos.css',
})
export class Productos {
  private productoService = inject(ProductoService);
  private ubicacionService = inject(UbicacionService);
  protected authService = inject(AuthService);

  protected productos = signal<Producto[]>([]);
  protected ubicaciones = signal<Ubicacion[]>([]);
  protected busqueda = signal('');
  protected cargando = signal(false);
  protected aviso = signal<{ tipo: 'ok' | 'error'; texto: string } | null>(null);
  protected editandoId = signal<number | null>(null);

  protected opcionesPorPagina = [5, 10, 25, 50, 100];
  protected registrosPorPagina = signal(10);
  protected paginaActual = signal(1);

  protected totalRegistros = computed(() => this.productos().length);

  protected totalPaginas = computed(() =>
    Math.max(1, Math.ceil(this.totalRegistros() / this.registrosPorPagina()))
  );

  protected productosPaginados = computed(() => {
    const inicio = (this.paginaActual() - 1) * this.registrosPorPagina();
    return this.productos().slice(inicio, inicio + this.registrosPorPagina());
  });

  protected desdeRegistro = computed(() => {
    if (this.totalRegistros() === 0) return 0;
    return (this.paginaActual() - 1) * this.registrosPorPagina() + 1;
  });

  protected hastaRegistro = computed(() =>
    Math.min(this.paginaActual() * this.registrosPorPagina(), this.totalRegistros())
  );

  protected paginasVisibles = computed(() => {
    const total = this.totalPaginas();
    const actual = this.paginaActual();
    const maxBotones = 5;
    let inicio = Math.max(1, actual - Math.floor(maxBotones / 2));
    let fin = Math.min(total, inicio + maxBotones - 1);
    if (fin - inicio + 1 < maxBotones) {
      inicio = Math.max(1, fin - maxBotones + 1);
    }
    const paginas: number[] = [];
    for (let i = inicio; i <= fin; i++) {
      paginas.push(i);
    }
    return paginas;
  });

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
        if (this.paginaActual() > this.totalPaginas()) {
          this.paginaActual.set(this.totalPaginas());
        }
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
    this.paginaActual.set(1);
    this.cargarProductos();
  }

  protected alCambiarTamano(evento: Event): void {
    const valor = Number((evento.target as HTMLSelectElement).value);
    this.registrosPorPagina.set(valor > 0 ? valor : 10);
    this.paginaActual.set(1);
  }

  protected exportarExcel(): void {
    const filas = this.productos().map((p) => {
      const estado = !p.activo
        ? 'Inactivo'
        : p.stockVigente <= 0
          ? 'Sin stock'
          : p.stockVigente <= p.stockMinimo
            ? 'Bajo mínimo'
            : 'Disponible';
      return [
        p.codigo,
        p.nombre,
        p.categoria,
        p.unidadMedida,
        p.ubicacionCodigo,
        p.costoUnitario.toFixed(2),
        p.precioVenta.toFixed(2),
        p.stockVigente,
        p.stockMinimo,
        estado,
      ];
    });
    exportarTablaExcel(
      'sigev_catalogo_productos',
      'Catálogo actual de productos',
      [
        'Código',
        'Producto',
        'Categoría',
        'Unidad',
        'Ubicación',
        'Costo Unit. (S/)',
        'Precio Venta (S/)',
        'Stock Vigente',
        'Stock Mínimo',
        'Estado',
      ],
      filas
    );
  }

  protected irAPagina(pagina: number): void {
    if (pagina < 1 || pagina > this.totalPaginas()) return;
    this.paginaActual.set(pagina);
  }

  protected alCambiarPrecio(): void {
    const precio = Number(this.precioVenta);
    if (precio > 0) {
      this.costoUnitario = Math.round((precio / 1.18) * 100) / 100;
    } else {
      this.costoUnitario = 0;
    }
  }

  protected guardar(): void {
    if (!this.codigo.trim() || !this.nombre.trim() || !this.ubicacionId) {
      this.aviso.set({ tipo: 'error', texto: 'Completa código, nombre y ubicación.' });
      return;
    }

    const solicitud = {
      codigo: this.codigo.trim(),
      nombre: this.nombre.trim(),
      categoria: this.categoria,
      unidadMedida: this.unidadMedida,
      precioVenta: Number(this.precioVenta),
      costoUnitario: Number(this.costoUnitario),
      stockMinimo: Number(this.stockMinimo),
      descripcion: this.descripcion.trim(),
      ubicacionId: Number(this.ubicacionId),
    };

    const id = this.editandoId();
    if (id !== null) {
      this.productoService.actualizar(id, solicitud).subscribe({
        next: (actualizado) => {
          this.aviso.set({ tipo: 'ok', texto: `Producto ${actualizado.codigo} actualizado.` });
          this.cancelarEdicion();
          this.cargarProductos();
        },
        error: (e: HttpErrorResponse) => {
          this.aviso.set({ tipo: 'error', texto: this.mensajeError(e, 'No se pudo actualizar el producto.') });
        },
      });
      return;
    }

    this.productoService.crear(solicitud).subscribe({
      next: (creado) => {
        this.aviso.set({
          tipo: 'ok',
          texto: `Producto ${creado.codigo} registrado con stock inicial 0.`,
        });
        this.limpiarFormulario();
        this.cargarProductos();
      },
      error: (e: HttpErrorResponse) => {
        this.aviso.set({ tipo: 'error', texto: this.mensajeError(e, 'No se pudo registrar el producto.') });
      },
    });
  }

  protected editar(producto: Producto): void {
    this.editandoId.set(producto.id);
    this.codigo = producto.codigo;
    this.nombre = producto.nombre;
    this.categoria = producto.categoria;
    this.unidadMedida = producto.unidadMedida;
    this.precioVenta = producto.precioVenta;
    this.alCambiarPrecio();
    this.stockMinimo = producto.stockMinimo;
    this.ubicacionId = producto.ubicacionId;
    this.descripcion = producto.descripcion;
    this.aviso.set(null);
  }

  protected cancelarEdicion(): void {
    this.editandoId.set(null);
    this.limpiarFormulario();
  }

  protected alternarEstado(producto: Producto): void {
    this.productoService.cambiarEstado(producto.id, !producto.activo).subscribe({
      next: () => this.cargarProductos(),
      error: () => this.aviso.set({ tipo: 'error', texto: 'No se pudo actualizar el estado.' }),
    });
  }

  protected eliminar(producto: Producto): void {
    if (!window.confirm(`¿Eliminar el producto ${producto.codigo} - ${producto.nombre}?`)) {
      return;
    }
    this.productoService.eliminar(producto.id).subscribe({
      next: () => {
        this.aviso.set({ tipo: 'ok', texto: `Producto ${producto.codigo} eliminado.` });
        if (this.editandoId() === producto.id) {
          this.cancelarEdicion();
        }
        this.cargarProductos();
      },
      error: (e: HttpErrorResponse) => {
        const texto =
          e.error?.mensaje ||
          'No se puede eliminar el producto porque tiene lotes, movimientos o pedidos asociados.';
        this.aviso.set({ tipo: 'error', texto });
      },
    });
  }

  private limpiarFormulario(): void {
    this.codigo = '';
    this.nombre = '';
    this.categoria = 'Abarrotes';
    this.unidadMedida = 'Unidad (u.)';
    this.precioVenta = 0;
    this.costoUnitario = 0;
    this.stockMinimo = 10;
    this.descripcion = '';
    if (this.ubicaciones().length > 0) {
      this.ubicacionId = this.ubicaciones()[0].id;
    }
  }

  private mensajeError(e: HttpErrorResponse, respaldo: string): string {
    if (e.error && e.error.errores) {
      const lista = Object.values(e.error.errores);
      if (lista.length > 0) {
        return lista.join(' · ');
      }
    }
    if (e.error && e.error.mensaje) {
      return e.error.mensaje;
    }
    if (e.status === 409) {
      return 'Ya existe un producto con ese código.';
    }
    if (e.status === 0) {
      return 'No se pudo conectar con el servidor backend (puerto 8080).';
    }
    return `${respaldo} (HTTP ${e.status})`;
  }
}
