import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { PedidoService } from '../../servicios/pedido-service';
import { ProductoService } from '../../servicios/producto-service';
import { ProveedorService } from '../../servicios/proveedor-service';
import { UsuarioService } from '../../servicios/usuario-service';
import { AuthService } from '../../servicios/auth-service';
import { Pedido } from '../../modelos/pedido';
import { Producto } from '../../modelos/producto';
import { Proveedor } from '../../modelos/proveedor';
import { formatearFecha } from '../../fechas';
import { exportarTablaExcel } from '../../excel';

@Component({
  selector: 'app-pedidos',
  imports: [FormsModule],
  templateUrl: './pedidos.html',
  styleUrl: './pedidos.css',
})
export class Pedidos {
  private pedidoService = inject(PedidoService);
  private productoService = inject(ProductoService);
  private proveedorService = inject(ProveedorService);
  private usuarioService = inject(UsuarioService);
  protected authService = inject(AuthService);

  protected pedidos = signal<Pedido[]>([]);
  protected formatearFecha = formatearFecha;
  protected productos = signal<Producto[]>([]);
  protected reposicion = signal<Producto[]>([]);
  protected proveedores = signal<Proveedor[]>([]);
  protected proveedoresActivos = computed(() => this.proveedores().filter((p) => p.activo));
  protected mostrarReposicion = signal(false);
  protected mostrarProveedores = signal(false);
  protected aviso = signal<{ tipo: 'ok' | 'error'; texto: string } | null>(null);
  protected editandoId = signal<number | null>(null);

  protected editandoProveedorId = signal<number | null>(null);
  protected rucProveedor = '';
  protected razonSocialProveedor = '';
  protected activoProveedorEdicion = true;

  protected opcionesPorPagina = [5, 10, 25, 50, 100];
  protected registrosPorPagina = signal(10);
  protected paginaActual = signal(1);
  protected filtroEstado = signal('');
  protected busquedaPedido = signal('');

  protected pedidosFiltrados = computed(() => {
    const estado = this.filtroEstado();
    const termino = this.busquedaPedido().trim().toLowerCase();
    return this.pedidos().filter((ped) => {
      if (estado && ped.estado !== estado) return false;
      if (!termino) return true;
      return (
        ped.producto.nombre.toLowerCase().includes(termino) ||
        ped.producto.codigo.toLowerCase().includes(termino) ||
        ped.proveedor.toLowerCase().includes(termino)
      );
    });
  });

  protected totalRegistros = computed(() => this.pedidosFiltrados().length);

  protected totalPaginas = computed(() =>
    Math.max(1, Math.ceil(this.totalRegistros() / this.registrosPorPagina()))
  );

  protected pedidosPaginados = computed(() => {
    const inicio = (this.paginaActual() - 1) * this.registrosPorPagina();
    return this.pedidosFiltrados().slice(inicio, inicio + this.registrosPorPagina());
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

  protected pedidoRecepcion = signal<Pedido | null>(null);
  protected modoRecepcion = signal<'PARCIAL' | 'TOTAL'>('TOTAL');
  protected cantidadRecepcion = 1;
  protected codigoLoteRecepcion = '';
  protected fechaVencimientoRecepcion = '';
  protected fechaMinimaVencimiento = this.calcularFechaMinima();

  protected proveedor = '';
  protected productoId = 0;
  protected cantidadSolicitada = 0;
  protected precioProveedor = 0;
  protected tipoCredito = 'CONTADO';
  protected observacion = '';

  constructor() {
    this.cargarProductos();
    this.cargarProveedores();
    this.cargarReposicion();
    this.cargarPedidos();
  }

  protected cargarProveedores(): void {
    this.proveedorService.listar().subscribe({
      next: (lista) => {
        this.proveedores.set(lista);
      },
      error: () => this.proveedores.set([]),
    });
  }

  protected alternarProveedores(): void {
    this.mostrarProveedores.set(!this.mostrarProveedores());
    if (this.mostrarProveedores()) {
      this.cargarProveedores();
    }
  }

  protected proveedorActualEnLista(): boolean {
    if (!this.proveedor) {
      return true;
    }
    return this.proveedoresActivos().some((p) => p.razonSocial === this.proveedor);
  }

  protected guardarProveedor(): void {
    const ruc = this.rucProveedor.trim();
    const razonSocial = this.razonSocialProveedor.trim();
    if (!/^\d{11}$/.test(ruc)) {
      this.aviso.set({ tipo: 'error', texto: 'El RUC debe contener exactamente 11 dígitos numéricos.' });
      return;
    }
    if (!razonSocial) {
      this.aviso.set({ tipo: 'error', texto: 'Ingresa la razón social del proveedor.' });
      return;
    }

    const id = this.editandoProveedorId();
    if (id !== null) {
      this.proveedorService
        .actualizar(id, { ruc, razonSocial, activo: this.activoProveedorEdicion })
        .subscribe({
          next: (actualizado) => {
            this.aviso.set({
              tipo: 'ok',
              texto: `Proveedor ${actualizado.razonSocial} (RUC ${actualizado.ruc}) actualizado.`,
            });
            this.cancelarEdicionProveedor();
            this.cargarProveedores();
          },
          error: (e: HttpErrorResponse) => {
            this.aviso.set({ tipo: 'error', texto: this.mensajeError(e, 'No se pudo actualizar el proveedor.') });
          },
        });
      return;
    }

    this.proveedorService.crear({ ruc, razonSocial }).subscribe({
      next: (creado) => {
        this.aviso.set({
          tipo: 'ok',
          texto: `Proveedor ${creado.razonSocial} (RUC ${creado.ruc}) registrado.`,
        });
        this.proveedor = creado.razonSocial;
        this.cancelarEdicionProveedor();
        this.cargarProveedores();
      },
      error: (e: HttpErrorResponse) => {
        this.aviso.set({ tipo: 'error', texto: this.mensajeError(e, 'No se pudo registrar el proveedor.') });
      },
    });
  }

  protected editarProveedor(prov: Proveedor): void {
    this.editandoProveedorId.set(prov.id);
    this.rucProveedor = prov.ruc;
    this.razonSocialProveedor = prov.razonSocial;
    this.activoProveedorEdicion = prov.activo;
    this.aviso.set(null);
  }

  protected cancelarEdicionProveedor(): void {
    this.editandoProveedorId.set(null);
    this.rucProveedor = '';
    this.razonSocialProveedor = '';
    this.activoProveedorEdicion = true;
  }

  protected esProveedorProtegido(prov: Proveedor): boolean {
    return (
      prov.ruc === '20512345678' ||
      prov.razonSocial.trim().toLowerCase() === 'distribuidora central sac'
    );
  }

  protected puedeDesactivarProveedor(prov: Proveedor): boolean {
    if (!prov.activo) {
      return true;
    }
    if (this.esProveedorProtegido(prov)) {
      return false;
    }
    return this.proveedoresActivos().length > 1;
  }

  protected puedeEliminarProveedor(prov: Proveedor): boolean {
    if (this.esProveedorProtegido(prov)) {
      return false;
    }
    return this.proveedores().length > 1;
  }

  protected alternarEstadoProveedor(prov: Proveedor): void {
    if (prov.activo && !this.puedeDesactivarProveedor(prov)) {
      return;
    }
    this.proveedorService.cambiarEstado(prov.id, !prov.activo).subscribe({
      next: () => this.cargarProveedores(),
      error: (e: HttpErrorResponse) => {
        this.aviso.set({
          tipo: 'error',
          texto: this.mensajeError(e, 'No se pudo cambiar el estado del proveedor.'),
        });
      },
    });
  }

  protected eliminarProveedor(prov: Proveedor): void {
    if (!this.puedeEliminarProveedor(prov)) {
      return;
    }
    if (!window.confirm(`¿Eliminar al proveedor ${prov.razonSocial} (RUC ${prov.ruc})?`)) {
      return;
    }
    this.proveedorService.eliminar(prov.id).subscribe({
      next: () => {
        this.aviso.set({ tipo: 'ok', texto: `Proveedor ${prov.razonSocial} eliminado.` });
        if (this.editandoProveedorId() === prov.id) {
          this.cancelarEdicionProveedor();
        }
        this.cargarProveedores();
      },
      error: (e: HttpErrorResponse) => {
        this.aviso.set({ tipo: 'error', texto: this.mensajeError(e, 'No se pudo eliminar el proveedor.') });
      },
    });
  }

  protected seleccionarProveedor(prov: Proveedor): void {
    this.proveedor = prov.razonSocial;
    this.mostrarProveedores.set(false);
    this.aviso.set({
      tipo: 'ok',
      texto: `Proveedor ${prov.razonSocial} (RUC ${prov.ruc}) seleccionado para el pedido.`,
    });
  }

  protected cargarProductos(): void {
    this.productoService.listar().subscribe({
      next: (lista) => {
        this.productos.set(lista);
      },
      error: () => this.productos.set([]),
    });
  }

  protected alCambiarProducto(): void {
    const producto = this.productoSeleccionado();
    this.precioProveedor = producto ? this.calcularPrecioRecomendado(producto.precioVenta) : 0;
  }

  protected productoSeleccionado(): Producto | undefined {
    return this.productos().find((p) => p.id === Number(this.productoId));
  }

  protected precioRecomendadoActual(): number {
    const producto = this.productoSeleccionado();
    return producto ? this.calcularPrecioRecomendado(producto.precioVenta) : 0;
  }

  private calcularPrecioRecomendado(precioVenta: number): number {
    if (precioVenta <= 0) {
      return 0;
    }
    return Math.round(((precioVenta / 1.18) * 0.8) * 100) / 100;
  }

  protected cargarReposicion(): void {
    this.productoService.listarReposicion().subscribe({
      next: (lista) => this.reposicion.set(lista),
      error: () => this.reposicion.set([]),
    });
  }

  protected alternarReposicion(): void {
    this.mostrarReposicion.set(!this.mostrarReposicion());
    if (this.mostrarReposicion()) {
      this.cargarReposicion();
    }
  }

  protected seleccionarParaReposicion(producto: Producto): void {
    this.editandoId.set(null);
    this.productoId = producto.id;
    this.cantidadSolicitada = producto.stockMinimo > 0 ? producto.stockMinimo : 1;
    this.precioProveedor = this.calcularPrecioRecomendado(producto.precioVenta);
    if (!this.observacion.trim()) {
      this.observacion = 'Reposición por stock bajo mínimo';
    }
    this.mostrarReposicion.set(false);
    this.aviso.set({
      tipo: 'ok',
      texto: `Producto ${producto.codigo} - ${producto.nombre} cargado en el formulario con cantidad ${this.cantidadSolicitada}.`,
    });
  }

  protected cantidadPendienteIngreso(productoId: number): number {
    let total = 0;
    for (const ped of this.pedidos()) {
      if (ped.producto.id === productoId && ped.estado === 'PENDIENTE') {
        total += ped.cantidadSolicitada;
      }
    }
    return total;
  }

  protected cargarPedidos(): void {
    this.pedidoService.listar().subscribe({
      next: (lista) => {
        this.pedidos.set(lista);
        if (this.paginaActual() > this.totalPaginas()) {
          this.paginaActual.set(this.totalPaginas());
        }
      },
      error: () => this.pedidos.set([]),
    });
  }

  protected alCambiarTamano(evento: Event): void {
    const valor = Number((evento.target as HTMLSelectElement).value);
    this.registrosPorPagina.set(valor > 0 ? valor : 10);
    this.paginaActual.set(1);
  }

  protected alCambiarEstado(evento: Event): void {
    this.filtroEstado.set((evento.target as HTMLSelectElement).value);
    this.paginaActual.set(1);
  }

  protected alBuscarPedido(evento: Event): void {
    this.busquedaPedido.set((evento.target as HTMLInputElement).value);
    this.paginaActual.set(1);
  }

  protected exportarExcel(): void {
    const filas = this.pedidosFiltrados().map((ped) => [
      ped.id,
      this.formatearFecha(ped.fechaEmision),
      ped.producto.codigo,
      ped.producto.nombre,
      ped.proveedor,
      ped.precioProveedor.toFixed(2),
      ped.tipoCredito === 'CONTADO' ? 'Al contado' : 'Depósito en plazos',
      ped.cantidadRecibida,
      ped.cantidadSolicitada,
      ped.estado === 'COMPLETADO'
        ? 'Completado'
        : ped.estado === 'PARCIAL'
          ? 'Parcial'
          : 'Pendiente',
      ped.usuarioResponsable,
      ped.observacion ?? '',
    ]);
    exportarTablaExcel(
      'sigev_pedidos_proveedores',
      'Pedidos registrados a proveedores',
      [
        'ID',
        'Fecha Emisión',
        'Código Producto',
        'Producto',
        'Proveedor',
        'Precio Prov. (S/)',
        'Crédito',
        'Recibido',
        'Solicitado',
        'Estado',
        'Usuario',
        'Observación',
      ],
      filas
    );
  }

  protected irAPagina(pagina: number): void {
    if (pagina < 1 || pagina > this.totalPaginas()) return;
    this.paginaActual.set(pagina);
  }

  protected guardar(): void {
    if (!this.proveedor.trim() || !this.productoId || this.cantidadSolicitada <= 0) {
      this.aviso.set({ tipo: 'error', texto: 'Completa proveedor, producto y cantidad solicitada.' });
      return;
    }

    const solicitud = {
      proveedor: this.proveedor.trim(),
      productoId: Number(this.productoId),
      cantidadSolicitada: Number(this.cantidadSolicitada),
      precioProveedor: Number(this.precioProveedor),
      tipoCredito: this.tipoCredito,
      observacion: this.observacion.trim(),
      usuarioResponsable: this.usuarioService.usuarioActual().nombre,
    };

    const id = this.editandoId();
    if (id !== null) {
      this.pedidoService.actualizar(id, solicitud).subscribe({
        next: () => {
          this.aviso.set({ tipo: 'ok', texto: `Pedido #${id} actualizado.` });
          this.cancelarEdicion();
          this.cargarPedidos();
        },
        error: (e: HttpErrorResponse) => {
          this.aviso.set({ tipo: 'error', texto: this.mensajeError(e, 'No se pudo actualizar el pedido.') });
        },
      });
      return;
    }

    this.pedidoService.crear(solicitud).subscribe({
      next: () => {
        this.aviso.set({ tipo: 'ok', texto: 'Pedido a proveedor registrado.' });
        this.limpiarFormulario();
        this.cargarPedidos();
      },
      error: (e: HttpErrorResponse) => {
        this.aviso.set({ tipo: 'error', texto: this.mensajeError(e, 'No se pudo registrar el pedido.') });
      },
    });
  }

  protected editar(pedido: Pedido): void {
    this.pedidoRecepcion.set(null);
    this.editandoId.set(pedido.id);
    this.proveedor = pedido.proveedor;
    this.productoId = pedido.producto.id;
    this.cantidadSolicitada = pedido.cantidadSolicitada;
    this.precioProveedor = pedido.precioProveedor;
    this.tipoCredito = pedido.tipoCredito;
    this.observacion = pedido.observacion;
    this.aviso.set(null);
  }

  protected cancelarEdicion(): void {
    this.editandoId.set(null);
    this.limpiarFormulario();
  }

  protected abrirRecepcion(pedido: Pedido, modo: 'PARCIAL' | 'TOTAL'): void {
    this.editandoId.set(null);
    this.pedidoRecepcion.set(pedido);
    this.modoRecepcion.set(modo);
    if (modo === 'TOTAL') {
      this.cantidadRecepcion = pedido.cantidadSolicitada;
    } else {
      this.cantidadRecepcion = pedido.cantidadSolicitada > 1 ? Math.floor(pedido.cantidadSolicitada / 2) : 1;
    }
    this.codigoLoteRecepcion = '';
    this.fechaVencimientoRecepcion = '';
    this.aviso.set(null);
  }

  protected ajustarCantidadRecepcion(delta: number): void {
    const ped = this.pedidoRecepcion();
    if (!ped || this.modoRecepcion() === 'TOTAL') {
      return;
    }
    const max = ped.cantidadSolicitada > 1 ? ped.cantidadSolicitada - 1 : 1;
    const nueva = Number(this.cantidadRecepcion) + delta;
    if (nueva >= 1 && nueva <= max) {
      this.cantidadRecepcion = nueva;
    }
  }

  protected confirmarRecepcion(): void {
    const ped = this.pedidoRecepcion();
    if (!ped) {
      return;
    }
    const cantidad = Number(this.cantidadRecepcion);
    if (!cantidad || cantidad < 1 || cantidad > ped.cantidadSolicitada) {
      this.aviso.set({
        tipo: 'error',
        texto: `La cantidad debe estar entre 1 y ${ped.cantidadSolicitada}.`,
      });
      return;
    }
    if (this.modoRecepcion() === 'PARCIAL' && cantidad === ped.cantidadSolicitada && ped.cantidadSolicitada > 1) {
      this.aviso.set({
        tipo: 'error',
        texto: 'Para recepción parcial la cantidad debe ser menor al total solicitado.',
      });
      return;
    }
    if (!this.codigoLoteRecepcion.trim() || !this.fechaVencimientoRecepcion) {
      this.aviso.set({
        tipo: 'error',
        texto: 'Ingresa el código de lote y la fecha de vencimiento antes de guardar.',
      });
      return;
    }
    if (this.fechaVencimientoRecepcion < this.fechaMinimaVencimiento) {
      this.aviso.set({
        tipo: 'error',
        texto: `La fecha de vencimiento debe ser al menos 6 meses posterior a hoy (desde ${this.formatearFecha(this.fechaMinimaVencimiento)}).`,
      });
      return;
    }

    this.pedidoService
      .registrarRecepcion(ped.id, {
        cantidad,
        codigoLote: this.codigoLoteRecepcion.trim(),
        fechaVencimiento: this.fechaVencimientoRecepcion,
        usuarioResponsable: this.usuarioService.usuarioActual().nombre,
      })
      .subscribe({
        next: (actualizado) => {
          const dif = ped.cantidadSolicitada - cantidad;
          const texto =
            dif > 0
              ? `Recepción parcial registrada (+${cantidad} u. al lote ${this.codigoLoteRecepcion.trim().toUpperCase()}). Se generó un nuevo pedido PENDIENTE por ${dif} u.`
              : `Recepción total completada para pedido #${actualizado.id} (+${cantidad} u. ingresadas al lote ${this.codigoLoteRecepcion.trim().toUpperCase()}).`;
          this.aviso.set({ tipo: 'ok', texto });
          this.pedidoRecepcion.set(null);
          this.cargarPedidos();
          this.cargarReposicion();
          this.cargarProductos();
        },
        error: (e: HttpErrorResponse) => {
          this.aviso.set({ tipo: 'error', texto: this.mensajeError(e, 'No se pudo registrar la recepción.') });
        },
      });
  }

  protected cancelarRecepcion(): void {
    this.pedidoRecepcion.set(null);
  }

  protected eliminar(pedido: Pedido): void {
    if (!window.confirm(`¿Eliminar el pedido #${pedido.id} de ${pedido.proveedor}?`)) {
      return;
    }
    this.pedidoService.eliminar(pedido.id).subscribe({
      next: () => {
        this.aviso.set({ tipo: 'ok', texto: `Pedido #${pedido.id} eliminado.` });
        if (this.editandoId() === pedido.id) {
          this.cancelarEdicion();
        }
        if (this.pedidoRecepcion()?.id === pedido.id) {
          this.pedidoRecepcion.set(null);
        }
        this.cargarPedidos();
      },
      error: (e: HttpErrorResponse) => {
        this.aviso.set({ tipo: 'error', texto: this.mensajeError(e, 'No se pudo eliminar el pedido.') });
      },
    });
  }

  private limpiarFormulario(): void {
    this.proveedor = '';
    this.productoId = 0;
    this.precioProveedor = 0;
    this.cantidadSolicitada = 0;
    this.tipoCredito = 'CONTADO';
    this.observacion = '';
  }

  private calcularFechaMinima(): string {
    const fecha = new Date();
    fecha.setMonth(fecha.getMonth() + 6);
    const anio = fecha.getFullYear();
    const mes = String(fecha.getMonth() + 1).padStart(2, '0');
    const dia = String(fecha.getDate()).padStart(2, '0');
    return `${anio}-${mes}-${dia}`;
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
    if (e.status === 0) {
      return 'No se pudo conectar con el servidor backend (puerto 8080).';
    }
    return `${respaldo} (HTTP ${e.status})`;
  }
}
