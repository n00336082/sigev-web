import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { InventarioService } from '../../servicios/inventario-service';
import { ProductoService } from '../../servicios/producto-service';
import { UsuarioService } from '../../servicios/usuario-service';
import { AuthService } from '../../servicios/auth-service';
import { Lote } from '../../modelos/inventario';
import { Producto } from '../../modelos/producto';
import { formatearFecha } from '../../fechas';
import { exportarTablaExcel } from '../../excel';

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
  protected authService = inject(AuthService);

  protected lotes = signal<Lote[]>([]);
  protected formatearFecha = formatearFecha;
  protected productos = signal<Producto[]>([]);
  protected filtroSituacion = signal('');
  protected aviso = signal<{ tipo: 'ok' | 'error'; texto: string } | null>(null);
  protected editandoId = signal<number | null>(null);
  protected fechaIngresoEdicion = signal<string | null>(null);
  protected fechaMinimaVencimiento = computed(() =>
    this.calcularFechaMinima(this.fechaIngresoEdicion())
  );

  protected opcionesPorPagina = [5, 10, 25, 50, 100];
  protected registrosPorPagina = signal(10);
  protected paginaActual = signal(1);

  protected totalRegistros = computed(() => this.lotes().length);

  protected totalPaginas = computed(() =>
    Math.max(1, Math.ceil(this.totalRegistros() / this.registrosPorPagina()))
  );

  protected lotesPaginados = computed(() => {
    const inicio = (this.paginaActual() - 1) * this.registrosPorPagina();
    return this.lotes().slice(inicio, inicio + this.registrosPorPagina());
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
      next: (lista) => {
        const ordenados = [...lista].sort((a, b) => {
          const cmp = b.fechaIngreso.localeCompare(a.fechaIngreso);
          return cmp !== 0 ? cmp : b.id - a.id;
        });
        this.lotes.set(ordenados);
        if (this.paginaActual() > this.totalPaginas()) {
          this.paginaActual.set(this.totalPaginas());
        }
      },
      error: () => this.aviso.set({ tipo: 'error', texto: 'No se pudieron cargar los lotes.' }),
    });
  }

  protected alCambiarFiltro(evento: Event): void {
    this.filtroSituacion.set((evento.target as HTMLSelectElement).value);
    this.paginaActual.set(1);
    this.cargarLotes();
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
    const filas = this.lotes().map((l) => {
      const situacion =
        l.situacion === 'VIGENTE'
          ? `Vigente (${l.diasRestantes} d)`
          : l.situacion === 'POR_VENCER'
            ? `Por vencer (${l.diasRestantes} d)`
            : l.situacion === 'VENCIDO'
              ? 'Vencido'
              : l.situacion === 'AGOTADO'
                ? 'Agotado'
                : 'Dado de baja';
      return [
        l.productoCodigo,
        l.productoNombre,
        l.codigoLote,
        l.ubicacionCodigo,
        this.formatearFecha(l.fechaIngreso),
        this.formatearFecha(l.fechaVencimiento),
        l.cantidadDisponible,
        l.cantidadInicial,
        l.costoUnitario.toFixed(2),
        l.costoExpuesto.toFixed(2),
        situacion,
        l.observacion ?? '',
      ];
    });
    exportarTablaExcel(
      'sigev_lotes_registrados',
      'Existencias por lote registrados',
      [
        'Código Producto',
        'Producto',
        'Lote',
        'Ubicación',
        'Ingreso',
        'Vencimiento',
        'Disponible',
        'Inicial',
        'Costo Unit. (S/)',
        'Valor (S/)',
        'Situación',
        'Observación',
      ],
      filas
    );
  }

  protected alCambiarProducto(): void {
    const encontrado = this.productos().find((p) => p.id === Number(this.productoId));
    if (encontrado) {
      this.costoUnitario = encontrado.costoUnitario;
    }
  }

  protected guardar(): void {
    if (!this.productoId || !this.codigoLote.trim() || !this.fechaVencimiento || this.cantidad <= 0) {
      this.aviso.set({ tipo: 'error', texto: 'Completa producto, código de lote, fecha de vencimiento y cantidad.' });
      return;
    }
    const minima = this.fechaMinimaVencimiento();
    if (this.fechaVencimiento < minima) {
      const referencia = this.editandoId() !== null ? 'la fecha de ingreso del lote' : 'hoy';
      this.aviso.set({
        tipo: 'error',
        texto: `La fecha de vencimiento debe ser al menos 6 meses posterior a ${referencia} (desde ${this.formatearFecha(minima)}).`,
      });
      return;
    }

    const solicitud = {
      productoId: Number(this.productoId),
      codigoLote: this.codigoLote.trim(),
      fechaVencimiento: this.fechaVencimiento,
      cantidad: Number(this.cantidad),
      costoUnitario: Number(this.costoUnitario),
      usuarioResponsable: this.usuarioService.usuarioActual().nombre,
      observacion: this.observacion.trim(),
    };

    const id = this.editandoId();
    if (id !== null) {
      this.inventarioService.actualizarLote(id, solicitud).subscribe({
        next: (actualizado) => {
          this.aviso.set({ tipo: 'ok', texto: `Lote ${actualizado.codigoLote} actualizado.` });
          this.cancelarEdicion();
          this.cargarLotes();
        },
        error: (e: HttpErrorResponse) => {
          this.aviso.set({ tipo: 'error', texto: this.mensajeError(e, 'No se pudo actualizar el lote.') });
        },
      });
      return;
    }

    this.inventarioService.registrarEntrada(solicitud).subscribe({
      next: (nuevo) => {
        this.aviso.set({
          tipo: 'ok',
          texto: `Entrada registrada: lote ${nuevo.codigoLote} (+${nuevo.cantidadInicial} u.).`,
        });
        this.limpiarFormulario();
        this.cargarLotes();
      },
      error: (e: HttpErrorResponse) => {
        this.aviso.set({ tipo: 'error', texto: this.mensajeError(e, 'No se pudo registrar la entrada.') });
      },
    });
  }

  protected editar(lote: Lote): void {
    this.editandoId.set(lote.id);
    this.fechaIngresoEdicion.set(lote.fechaIngreso);
    this.productoId = lote.productoId;
    this.codigoLote = lote.codigoLote;
    this.fechaVencimiento = lote.fechaVencimiento;
    this.cantidad = lote.cantidadDisponible > 0 ? lote.cantidadDisponible : 1;
    this.costoUnitario = lote.costoUnitario;
    this.observacion = lote.observacion ?? '';
    this.aviso.set(null);
  }

  protected cancelarEdicion(): void {
    this.editandoId.set(null);
    this.fechaIngresoEdicion.set(null);
    this.limpiarFormulario();
  }

  protected eliminar(lote: Lote): void {
    if (!window.confirm(`¿Eliminar el lote ${lote.codigoLote} (${lote.productoNombre})?`)) {
      return;
    }
    this.inventarioService.eliminarLote(lote.id).subscribe({
      next: () => {
        this.aviso.set({ tipo: 'ok', texto: `Lote ${lote.codigoLote} eliminado.` });
        if (this.editandoId() === lote.id) {
          this.cancelarEdicion();
        }
        this.cargarLotes();
      },
      error: (e: HttpErrorResponse) => {
        this.aviso.set({ tipo: 'error', texto: this.mensajeError(e, 'No se pudo eliminar el lote.') });
      },
    });
  }

  private limpiarFormulario(): void {
    this.codigoLote = '';
    this.fechaVencimiento = '';
    this.cantidad = 10;
    this.observacion = '';
    if (this.productos().length > 0) {
      this.productoId = this.productos()[0].id;
      this.costoUnitario = this.productos()[0].costoUnitario;
    }
  }

  private calcularFechaMinima(baseIso?: string | null): string {
    let fecha: Date;
    if (baseIso && /^\d{4}-\d{2}-\d{2}/.test(baseIso)) {
      const [a, m, d] = baseIso.slice(0, 10).split('-').map(Number);
      fecha = new Date(a, m - 1, d);
    } else {
      fecha = new Date();
    }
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
    if (e.status === 409) {
      return 'Ya existe un lote con ese código o tiene ventas asociadas.';
    }
    if (e.status === 0) {
      return 'No se pudo conectar con el servidor backend (puerto 8080).';
    }
    return `${respaldo} (HTTP ${e.status})`;
  }
}
