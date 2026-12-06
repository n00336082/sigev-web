import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { InventarioService } from '../../servicios/inventario-service';
import { UsuarioService } from '../../servicios/usuario-service';
import { AuthService } from '../../servicios/auth-service';
import { Lote } from '../../modelos/inventario';
import { formatearFecha } from '../../fechas';
import { exportarTablaExcel } from '../../excel';

@Component({
  selector: 'app-caducidad',
  imports: [FormsModule],
  templateUrl: './caducidad.html',
  styleUrl: './caducidad.css',
})
export class Caducidad {
  private inventarioService = inject(InventarioService);
  private usuarioService = inject(UsuarioService);
  protected authService = inject(AuthService);

  protected lotes = signal<Lote[]>([]);
  protected formatearFecha = formatearFecha;
  protected aviso = signal<{ tipo: 'ok' | 'error'; texto: string } | null>(null);

  protected loteSeleccionado = signal<Lote | null>(null);
  protected cantidadBaja = 0;
  protected tipoBaja = 'BAJA_VENCIMIENTO';
  protected observacion = '';

  protected opcionesPorPagina = [5, 10, 25, 50, 100];
  protected registrosPorPagina = signal(10);
  protected paginaActual = signal(1);
  protected filtroSituacion = signal('');

  protected lotesFiltrados = computed(() => {
    const situacion = this.filtroSituacion();
    if (!situacion) {
      return this.lotes();
    }
    return this.lotes().filter((l) => l.situacion === situacion);
  });

  protected totalRegistros = computed(() => this.lotesFiltrados().length);

  protected totalPaginas = computed(() =>
    Math.max(1, Math.ceil(this.totalRegistros() / this.registrosPorPagina()))
  );

  protected lotesPaginados = computed(() => {
    const inicio = (this.paginaActual() - 1) * this.registrosPorPagina();
    return this.lotesFiltrados().slice(inicio, inicio + this.registrosPorPagina());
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

  protected vencidos = computed(() => this.lotes().filter((l) => l.situacion === 'VENCIDO'));
  protected porVencer = computed(() => this.lotes().filter((l) => l.situacion === 'POR_VENCER'));
  protected costoExpuesto = computed(() => {
    let suma = 0;
    for (const l of this.vencidos()) {
      suma += l.costoExpuesto;
    }
    return suma;
  });

  constructor() {
    this.cargar();
  }

  protected cargar(): void {
    this.inventarioService.listarLotes().subscribe({
      next: (lista) => {
        const activos = lista
          .filter((l) => l.cantidadDisponible > 0 && l.estado === 'ACTIVO')
          .sort((a, b) => {
            const cmp = a.fechaVencimiento.localeCompare(b.fechaVencimiento);
            return cmp !== 0 ? cmp : a.id - b.id;
          });
        this.lotes.set(activos);
        if (this.paginaActual() > this.totalPaginas()) {
          this.paginaActual.set(this.totalPaginas());
        }
      },
      error: () => this.aviso.set({ tipo: 'error', texto: 'No se pudo cargar el control de caducidad.' }),
    });
  }

  protected alCambiarTamano(evento: Event): void {
    const valor = Number((evento.target as HTMLSelectElement).value);
    this.registrosPorPagina.set(valor > 0 ? valor : 10);
    this.paginaActual.set(1);
  }

  protected alCambiarSituacion(evento: Event): void {
    this.filtroSituacion.set((evento.target as HTMLSelectElement).value);
    this.paginaActual.set(1);
  }

  protected exportarExcel(): void {
    const filas = this.lotesFiltrados().map((l) => {
      const situacion =
        l.situacion === 'VENCIDO'
          ? `Vencido (${-l.diasRestantes} d)`
          : l.situacion === 'POR_VENCER'
            ? `Por vencer (${l.diasRestantes} d)`
            : `Vigente (${l.diasRestantes} d)`;
      return [
        l.productoNombre,
        l.codigoLote,
        l.ubicacionCodigo,
        l.cantidadDisponible,
        this.formatearFecha(l.fechaVencimiento),
        l.costoExpuesto.toFixed(2),
        situacion,
      ];
    });
    exportarTablaExcel(
      'sigev_control_caducidad',
      'Control por lote activo (Caducidad y mermas)',
      [
        'Producto',
        'Código Lote',
        'Ubicación',
        'Unidades',
        'Vencimiento',
        'Costo Expuesto (S/)',
        'Situación',
      ],
      filas
    );
  }

  protected irAPagina(pagina: number): void {
    if (pagina < 1 || pagina > this.totalPaginas()) return;
    this.paginaActual.set(pagina);
  }

  protected prepararBaja(lote: Lote): void {
    this.loteSeleccionado.set(lote);
    this.cantidadBaja = lote.cantidadDisponible;
    this.tipoBaja = lote.situacion === 'VENCIDO' ? 'BAJA_VENCIMIENTO' : 'BAJA_DANO';
    this.observacion = '';
  }

  protected confirmarBaja(): void {
    const lote = this.loteSeleccionado();
    if (!lote) {
      return;
    }
    this.inventarioService
      .registrarBaja({
        loteId: lote.id,
        cantidad: Number(this.cantidadBaja),
        tipo: this.tipoBaja,
        usuarioResponsable: this.usuarioService.usuarioActual().nombre,
        observacion: this.observacion.trim() || `Baja formalizada de lote ${lote.codigoLote}`,
      })
      .subscribe({
        next: () => {
          this.aviso.set({
            tipo: 'ok',
            texto: `Baja registrada para el lote ${lote.codigoLote} y anotada en el Kardex.`,
          });
          this.loteSeleccionado.set(null);
          this.cargar();
        },
        error: () => this.aviso.set({ tipo: 'error', texto: 'No se pudo registrar la baja del lote.' }),
      });
  }
}
