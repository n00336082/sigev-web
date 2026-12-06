import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { UbicacionService } from '../../servicios/ubicacion-service';
import { AuthService } from '../../servicios/auth-service';
import { Ubicacion } from '../../modelos/ubicacion';
import { exportarTablaExcel } from '../../excel';

@Component({
  selector: 'app-ubicaciones',
  imports: [FormsModule],
  templateUrl: './ubicaciones.html',
  styleUrl: './ubicaciones.css',
})
export class Ubicaciones {
  private ubicacionService = inject(UbicacionService);
  protected authService = inject(AuthService);

  protected ubicaciones = signal<Ubicacion[]>([]);
  protected activas = computed(() => this.ubicaciones().filter((u) => u.activa).length);
  protected aviso = signal<{ tipo: 'ok' | 'error'; texto: string } | null>(null);
  protected editandoId = signal<number | null>(null);

  protected opcionesPorPagina = [5, 10, 25, 50, 100];
  protected registrosPorPagina = signal(10);
  protected paginaActual = signal(1);
  protected busqueda = signal('');
  protected filtroEstado = signal('');

  protected ubicacionesFiltradas = computed(() => {
    const termino = this.busqueda().trim().toLowerCase();
    const estado = this.filtroEstado();
    return this.ubicaciones().filter((u) => {
      if (estado === 'ACTIVA' && !u.activa) return false;
      if (estado === 'INACTIVA' && u.activa) return false;
      if (!termino) return true;
      return u.nombre.toLowerCase().includes(termino);
    });
  });

  protected totalRegistros = computed(() => this.ubicacionesFiltradas().length);

  protected totalPaginas = computed(() =>
    Math.max(1, Math.ceil(this.totalRegistros() / this.registrosPorPagina()))
  );

  protected ubicacionesPaginadas = computed(() => {
    const inicio = (this.paginaActual() - 1) * this.registrosPorPagina();
    return this.ubicacionesFiltradas().slice(inicio, inicio + this.registrosPorPagina());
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
  protected zona = 'Almacén principal';
  protected activaEdicion = true;

  constructor() {
    this.cargar();
  }

  protected cargar(): void {
    this.ubicacionService.listar().subscribe({
      next: (lista) => {
        this.ubicaciones.set(lista);
        if (this.paginaActual() > this.totalPaginas()) {
          this.paginaActual.set(this.totalPaginas());
        }
      },
      error: () => this.aviso.set({ tipo: 'error', texto: 'No se pudieron cargar las ubicaciones.' }),
    });
  }

  protected alCambiarTamano(evento: Event): void {
    const valor = Number((evento.target as HTMLSelectElement).value);
    this.registrosPorPagina.set(valor > 0 ? valor : 10);
    this.paginaActual.set(1);
  }

  protected alBuscar(evento: Event): void {
    this.busqueda.set((evento.target as HTMLInputElement).value);
    this.paginaActual.set(1);
  }

  protected alCambiarEstado(evento: Event): void {
    this.filtroEstado.set((evento.target as HTMLSelectElement).value);
    this.paginaActual.set(1);
  }

  protected exportarExcel(): void {
    const filas = this.ubicacionesFiltradas().map((u) => [
      u.codigo,
      u.nombre,
      u.zona,
      u.activa ? 'Activa' : 'Inactiva',
    ]);
    exportarTablaExcel(
      'sigev_ubicaciones',
      'Ubicaciones existentes',
      ['Código', 'Nombre / Estante', 'Zona', 'Estado'],
      filas
    );
  }

  protected irAPagina(pagina: number): void {
    if (pagina < 1 || pagina > this.totalPaginas()) return;
    this.paginaActual.set(pagina);
  }

  protected guardar(): void {
    if (!this.codigo.trim() || !this.nombre.trim()) {
      this.aviso.set({ tipo: 'error', texto: 'Completa el código y el nombre de la ubicación.' });
      return;
    }

    const id = this.editandoId();
    if (id !== null) {
      this.ubicacionService
        .actualizar(id, {
          codigo: this.codigo.trim(),
          nombre: this.nombre.trim(),
          zona: this.zona,
          activa: this.activaEdicion,
        })
        .subscribe({
          next: (actualizada) => {
            this.aviso.set({ tipo: 'ok', texto: `Ubicación ${actualizada.codigo} actualizada.` });
            this.cancelarEdicion();
            this.cargar();
          },
          error: (e: HttpErrorResponse) => {
            this.aviso.set({ tipo: 'error', texto: this.mensajeError(e, 'No se pudo actualizar la ubicación.') });
          },
        });
      return;
    }

    this.ubicacionService
      .crear({
        codigo: this.codigo.trim(),
        nombre: this.nombre.trim(),
        zona: this.zona,
      })
      .subscribe({
        next: (creada) => {
          this.aviso.set({ tipo: 'ok', texto: `Ubicación ${creada.codigo} creada.` });
          this.limpiarFormulario();
          this.cargar();
        },
        error: (e: HttpErrorResponse) => {
          this.aviso.set({ tipo: 'error', texto: this.mensajeError(e, 'No se pudo crear la ubicación.') });
        },
      });
  }

  protected editar(ubicacion: Ubicacion): void {
    this.editandoId.set(ubicacion.id);
    this.codigo = ubicacion.codigo;
    this.nombre = ubicacion.nombre;
    this.zona = ubicacion.zona;
    this.activaEdicion = ubicacion.activa;
    this.aviso.set(null);
  }

  protected cancelarEdicion(): void {
    this.editandoId.set(null);
    this.limpiarFormulario();
  }

  protected alternarEstado(ubicacion: Ubicacion): void {
    this.ubicacionService.cambiarEstado(ubicacion.id, !ubicacion.activa).subscribe({
      next: () => this.cargar(),
      error: () => this.aviso.set({ tipo: 'error', texto: 'No se pudo actualizar el estado.' }),
    });
  }

  protected eliminar(ubicacion: Ubicacion): void {
    if (!window.confirm(`¿Eliminar la ubicación ${ubicacion.codigo} - ${ubicacion.nombre}?`)) {
      return;
    }
    this.ubicacionService.eliminar(ubicacion.id).subscribe({
      next: () => {
        this.aviso.set({ tipo: 'ok', texto: `Ubicación ${ubicacion.codigo} eliminada.` });
        if (this.editandoId() === ubicacion.id) {
          this.cancelarEdicion();
        }
        this.cargar();
      },
      error: (e: HttpErrorResponse) => {
        const texto =
          e.error?.mensaje ||
          'No se puede eliminar la ubicación porque tiene productos asignados.';
        this.aviso.set({ tipo: 'error', texto });
      },
    });
  }

  private limpiarFormulario(): void {
    this.codigo = '';
    this.nombre = '';
    this.zona = 'Almacén principal';
    this.activaEdicion = true;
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
      return 'Ya existe una ubicación con ese código.';
    }
    if (e.status === 0) {
      return 'No se pudo conectar con el servidor backend (puerto 8080).';
    }
    return `${respaldo} (HTTP ${e.status})`;
  }
}
