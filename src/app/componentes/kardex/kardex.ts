import { Component, computed, inject, signal } from '@angular/core';
import { InventarioService } from '../../servicios/inventario-service';
import { ProductoService } from '../../servicios/producto-service';
import { AuthService } from '../../servicios/auth-service';
import { MovimientoKardex } from '../../modelos/inventario';
import { Producto } from '../../modelos/producto';
import { formatearFechaHora } from '../../fechas';
import { exportarTablaExcel } from '../../excel';

@Component({
  selector: 'app-kardex',
  imports: [],
  templateUrl: './kardex.html',
  styleUrl: './kardex.css',
})
export class Kardex {
  private inventarioService = inject(InventarioService);
  private productoService = inject(ProductoService);
  protected authService = inject(AuthService);

  protected movimientos = signal<MovimientoKardex[]>([]);
  protected formatearFechaHora = formatearFechaHora;
  protected reposicion = signal<Producto[]>([]);
  protected filtroTipo = signal('');

  protected opcionesPorPagina = [5, 10, 25, 50, 100];
  protected registrosPorPagina = signal(10);
  protected paginaActual = signal(1);

  protected totalRegistros = computed(() => this.movimientos().length);

  protected totalPaginas = computed(() =>
    Math.max(1, Math.ceil(this.totalRegistros() / this.registrosPorPagina()))
  );

  protected movimientosPaginados = computed(() => {
    const inicio = (this.paginaActual() - 1) * this.registrosPorPagina();
    return this.movimientos().slice(inicio, inicio + this.registrosPorPagina());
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

  constructor() {
    this.cargar();
  }

  protected cargar(): void {
    this.inventarioService.listarKardex(this.filtroTipo()).subscribe({
      next: (lista) => {
        this.movimientos.set(lista);
        this.paginaActual.set(1);
      },
      error: () => {
        this.movimientos.set([]);
        this.paginaActual.set(1);
      },
    });
    this.productoService.listarReposicion().subscribe({
      next: (lista) => this.reposicion.set(lista),
      error: () => this.reposicion.set([]),
    });
  }

  protected alCambiarTipo(evento: Event): void {
    this.filtroTipo.set((evento.target as HTMLSelectElement).value);
    this.paginaActual.set(1);
    this.cargar();
  }

  protected alCambiarTamano(evento: Event): void {
    const valor = Number((evento.target as HTMLSelectElement).value);
    this.registrosPorPagina.set(valor > 0 ? valor : 10);
    this.paginaActual.set(1);
  }

  protected irAPagina(pagina: number): void {
    if (pagina < 1 || pagina > this.totalPaginas()) return;
    this.paginaActual.set(pagina);
  }

  protected exportarExcel(): void {
    const etiquetas: Record<string, string> = {
      ENTRADA: 'Entrada',
      VENTA: 'Venta (FEFO)',
      BAJA_VENCIMIENTO: 'Baja por vencimiento',
      BAJA_DANO: 'Baja por daño',
      DEVOLUCION: 'Devolución',
    };
    const filas = this.movimientos().map((m) => [
      this.formatearFechaHora(m.fechaHora),
      etiquetas[m.tipo] ?? m.tipo,
      m.producto.codigo,
      m.producto.nombre,
      m.lote ? m.lote.codigoLote : '-',
      m.cantidad > 0 ? `+${m.cantidad}` : m.cantidad,
      m.stockResultante,
      m.usuarioResponsable,
      m.observacion ?? '',
    ]);
    exportarTablaExcel(
      'sigev_kardex_movimientos',
      'Historial de movimientos del Kardex',
      [
        'Fecha / Hora',
        'Tipo',
        'Código Producto',
        'Producto',
        'Lote',
        'Cantidad',
        'Stock Resultante',
        'Usuario',
        'Observación',
      ],
      filas
    );
  }
}
