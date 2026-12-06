import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { ProductoService } from '../../servicios/producto-service';
import { VentaService } from '../../servicios/venta-service';
import { UsuarioService } from '../../servicios/usuario-service';
import { AuthService } from '../../servicios/auth-service';
import { Producto } from '../../modelos/producto';
import { DetalleVenta, Venta } from '../../modelos/venta';
import { formatearFecha, formatearFechaHora } from '../../fechas';
import { exportarTablaExcel } from '../../excel';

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
  protected authService = inject(AuthService);

  protected productos = signal<Producto[]>([]);
  protected formatearFecha = formatearFecha;
  protected formatearFechaHora = formatearFechaHora;
  protected carrito = signal<ItemCarrito[]>([]);
  protected ventas = signal<Venta[]>([]);
  protected detalles = signal<DetalleVenta[]>([]);
  protected ventaDetalle = signal<Venta | null>(null);
  protected ventaDevolucion = signal<Venta | null>(null);
  protected motivosDevolucion = [
    'Error en el cobro o digitación',
    'Producto defectuoso o empaque dañado',
    'Producto equivocado',
    'Cliente desistió de la compra',
    'Fecha de vencimiento próxima',
    'Otros motivos',
  ];
  protected motivoDevolucionSeleccionado = 'Error en el cobro o digitación';
  protected otroMotivoDevolucion = '';
  protected busqueda = signal('');
  protected aviso = signal<{ tipo: 'ok' | 'error'; texto: string } | null>(null);

  protected cliente = 'Público en general';
  protected metodoPago = signal('EFECTIVO');
  protected montoRecibido = signal(0);

  protected opcionesPorPagina = [5, 10, 25, 50, 100];
  protected registrosPorPagina = signal(10);
  protected paginaActual = signal(1);
  protected filtroEstado = signal('');
  protected busquedaComprobante = signal('');

  protected ventasFiltradas = computed(() => {
    const estado = this.filtroEstado();
    const termino = this.busquedaComprobante().trim().toLowerCase();
    return this.ventas().filter((v) => {
      if (estado && v.estado !== estado) return false;
      if (!termino) return true;
      return v.numeroComprobante.toLowerCase().includes(termino);
    });
  });

  protected totalRegistros = computed(() => this.ventasFiltradas().length);

  protected totalPaginas = computed(() =>
    Math.max(1, Math.ceil(this.totalRegistros() / this.registrosPorPagina()))
  );

  protected ventasPaginadas = computed(() => {
    const inicio = (this.paginaActual() - 1) * this.registrosPorPagina();
    return this.ventasFiltradas().slice(inicio, inicio + this.registrosPorPagina());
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
      next: (lista) => {
        this.ventas.set(lista);
        if (this.paginaActual() > this.totalPaginas()) {
          this.paginaActual.set(this.totalPaginas());
        }
      },
      error: () => this.ventas.set([]),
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

  protected alBuscarComprobante(evento: Event): void {
    this.busquedaComprobante.set((evento.target as HTMLInputElement).value);
    this.paginaActual.set(1);
  }

  protected exportarExcel(): void {
    const filas = this.ventasFiltradas().map((v) => [
      v.numeroComprobante,
      this.formatearFechaHora(v.fechaHora),
      v.cliente,
      v.metodoPago === 'EFECTIVO'
        ? 'Efectivo'
        : v.metodoPago === 'TARJETA'
          ? 'Tarjeta'
          : 'Pago con QR',
      v.subtotal.toFixed(2),
      v.igv.toFixed(2),
      v.total.toFixed(2),
      v.estado === 'COMPLETADA' ? 'Completada' : 'Devuelta',
      v.usuarioResponsable,
      v.motivoDevolucion ?? '',
    ]);
    exportarTablaExcel(
      'sigev_comprobantes_ventas',
      'Comprobantes / Facturas emitidas',
      [
        'Comprobante',
        'Fecha / Hora',
        'Cliente',
        'Método Pago',
        'Subtotal (S/)',
        'IGV (S/)',
        'Total (S/)',
        'Estado',
        'Usuario',
        'Motivo Devolución',
      ],
      filas
    );
  }

  protected irAPagina(pagina: number): void {
    if (pagina < 1 || pagina > this.totalPaginas()) return;
    this.paginaActual.set(pagina);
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
      } else {
        existente.cantidad = producto.stockVigente;
        this.aviso.set({
          tipo: 'error',
          texto: `Superaste el stock disponible de ${producto.nombre}. Stock máximo: ${producto.stockVigente} u.`,
        });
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
        if (nueva <= 0) {
          continue;
        }
        if (nueva > item.producto.stockVigente) {
          lista.push({ producto: item.producto, cantidad: item.producto.stockVigente });
          this.aviso.set({
            tipo: 'error',
            texto: `Superaste el stock disponible de ${item.producto.nombre}. Stock máximo: ${item.producto.stockVigente} u.`,
          });
        } else {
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
    this.ventaDevolucion.set(null);
    this.ventaDetalle.set(venta);
    this.ventaService.listarDetalles(venta.id).subscribe({
      next: (lista) => this.detalles.set(lista),
      error: () => this.detalles.set([]),
    });
  }

  protected abrirDevolucion(venta: Venta): void {
    if (!this.esDeHoy(venta.fechaHora) || venta.estado !== 'COMPLETADA') {
      return;
    }
    this.ventaDetalle.set(null);
    this.ventaDevolucion.set(venta);
    this.motivoDevolucionSeleccionado = this.motivosDevolucion[0];
    this.otroMotivoDevolucion = '';
    this.aviso.set(null);
  }

  protected cancelarDevolucion(): void {
    this.ventaDevolucion.set(null);
    this.otroMotivoDevolucion = '';
  }

  protected confirmarDevolucion(): void {
    const venta = this.ventaDevolucion();
    if (!venta || !this.esDeHoy(venta.fechaHora) || venta.estado !== 'COMPLETADA') {
      return;
    }
    const motivoFinal =
      this.motivoDevolucionSeleccionado === 'Otros motivos'
        ? this.otroMotivoDevolucion.trim()
        : this.motivoDevolucionSeleccionado;
    if (!motivoFinal) {
      this.aviso.set({ tipo: 'error', texto: 'Especifica el motivo de la devolución antes de confirmar.' });
      return;
    }
    this.ventaService
      .registrarDevolucion(venta.id, this.usuarioService.usuarioActual().nombre, motivoFinal)
      .subscribe({
        next: () => {
          this.aviso.set({
            tipo: 'ok',
            texto: `Devolución registrada para ${venta.numeroComprobante} (${motivoFinal}).`,
          });
          this.ventaDevolucion.set(null);
          this.otroMotivoDevolucion = '';
          this.cargarProductos();
          this.cargarVentas();
        },
        error: (e: HttpErrorResponse) => {
          const texto = e.error?.mensaje || 'No se pudo registrar la devolución.';
          this.aviso.set({ tipo: 'error', texto });
        },
      });
  }

  protected esDeHoy(fechaHora: string): boolean {
    if (!fechaHora) {
      return false;
    }
    const hoy = new Date();
    const anio = hoy.getFullYear();
    const mes = String(hoy.getMonth() + 1).padStart(2, '0');
    const dia = String(hoy.getDate()).padStart(2, '0');
    return fechaHora.slice(0, 10) === `${anio}-${mes}-${dia}`;
  }

  protected imprimirVoucher(venta: Venta): void {
    this.ventaService.listarDetalles(venta.id).subscribe({
      next: (detalles) => this.abrirVentanaVoucher(venta, detalles),
      error: () => this.aviso.set({ tipo: 'error', texto: 'No se pudo obtener el detalle del comprobante.' }),
    });
  }

  private abrirVentanaVoucher(venta: Venta, detalles: DetalleVenta[]): void {
    const ventana = window.open('', '_blank', 'width=380,height=680');
    if (!ventana) {
      this.aviso.set({ tipo: 'error', texto: 'Permite las ventanas emergentes para imprimir el voucher.' });
      return;
    }

    const titulo = venta.estado === 'DEVUELTA' ? 'COMPROBANTE DE DEVOLUCIÓN' : 'VOUCHER DE VENTA';
    const metodo = venta.metodoPago === 'PAGO_QR' ? 'PAGO CON QR' : venta.metodoPago;
    const cliente = venta.cliente && venta.cliente.trim() ? venta.cliente : 'Público en general';
    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=140x140&data=${encodeURIComponent(venta.numeroComprobante)}`;

    let filas = '';
    for (const d of detalles) {
      filas += `
        <tr>
          <td>${d.producto.nombre}<br><small>Lote: ${d.lote.codigoLote}</small></td>
          <td class="num">${d.cantidad}</td>
          <td class="num">${d.precioUnitario.toFixed(2)}</td>
          <td class="num">${d.subtotal.toFixed(2)}</td>
        </tr>`;
    }

    const bloqueDevolucion =
      venta.estado === 'DEVUELTA' && venta.fechaDevolucion
        ? `<div class="fila"><span>Fecha devolución:</span><span>${this.formatearFechaHora(venta.fechaDevolucion)}</span></div>`
        : '';

    const bloqueEfectivo =
      venta.metodoPago === 'EFECTIVO'
        ? `<div class="fila"><span>Recibido:</span><span>S/ ${venta.montoRecibido.toFixed(2)}</span></div>
           <div class="fila"><span>Vuelto:</span><span>S/ ${venta.vuelto.toFixed(2)}</span></div>`
        : '';

    const bloqueMotivo =
      venta.estado === 'DEVUELTA' && venta.motivoDevolucion
        ? `<div class="linea"></div>
           <div class="motivo"><strong>Motivo de devolución:</strong><br>${venta.motivoDevolucion}</div>`
        : '';

    const html = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <title>${titulo} ${venta.numeroComprobante}</title>
  <style>
    @page { size: 80mm auto; margin: 2mm; }
    body {
      font-family: 'Courier New', Courier, monospace;
      font-size: 12px;
      color: #000;
      width: 74mm;
      margin: 0 auto;
      padding: 4px;
    }
    .centro { text-align: center; }
    .titulo { font-size: 14px; font-weight: bold; margin-bottom: 2px; }
    .subtitulo { font-size: 12px; font-weight: bold; margin: 6px 0; }
    .linea { border-top: 1px dashed #000; margin: 8px 0; }
    .fila { display: flex; justify-content: space-between; margin: 2px 0; }
    table { width: 100%; border-collapse: collapse; margin: 6px 0; }
    th, td { padding: 3px 0; vertical-align: top; font-size: 11px; }
    th { border-bottom: 1px dashed #000; text-align: left; }
    .num { text-align: right; white-space: nowrap; }
    .total { font-size: 14px; font-weight: bold; margin-top: 4px; }
    .qr { text-align: center; margin-top: 10px; }
    .qr img { width: 130px; height: 130px; }
    .motivo { font-size: 11px; margin: 6px 0; word-break: break-word; }
    .pie { text-align: center; font-size: 11px; margin-top: 8px; }
  </style>
</head>
<body>
  <div class="centro">
    <div class="titulo">COMERCIAL LA CENTRAL</div>
    <div>SIGEV - Tienda Principal</div>
    <div class="subtitulo">${titulo}</div>
    <div><strong>${venta.numeroComprobante}</strong></div>
  </div>

  <div class="linea"></div>
  <div class="fila"><span>Fecha compra:</span><span>${this.formatearFechaHora(venta.fechaHora)}</span></div>
  ${bloqueDevolucion}
  <div class="fila"><span>Cliente:</span><span>${cliente}</span></div>
  <div class="fila"><span>Usuario:</span><span>${venta.usuarioResponsable}</span></div>
  <div class="fila"><span>Tipo de pago:</span><span>${metodo}</span></div>
  <div class="fila"><span>Estado:</span><span>${venta.estado}</span></div>

  <div class="linea"></div>
  <table>
    <thead>
      <tr>
        <th>Producto</th>
        <th class="num">Cant</th>
        <th class="num">P.U.</th>
        <th class="num">Imp.</th>
      </tr>
    </thead>
    <tbody>${filas}</tbody>
  </table>

  <div class="linea"></div>
  <div class="fila"><span>Subtotal:</span><span>S/ ${venta.subtotal.toFixed(2)}</span></div>
  <div class="fila"><span>IGV (18%):</span><span>S/ ${venta.igv.toFixed(2)}</span></div>
  <div class="fila total"><span>TOTAL:</span><span>S/ ${venta.total.toFixed(2)}</span></div>
  ${bloqueEfectivo}

  <div class="linea"></div>
  <div class="qr">
    <img src="${qrUrl}" alt="QR ${venta.numeroComprobante}" onload="window.print()" onerror="window.print()" />
    <div><small>Código: ${venta.numeroComprobante}</small></div>
  </div>
  ${bloqueMotivo}
  <div class="pie">Gracias por su preferencia</div>
</body>
</html>`;

    ventana.document.open();
    ventana.document.write(html);
    ventana.document.close();
  }
}
