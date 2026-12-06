import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { UsuarioService } from '../../servicios/usuario-service';
import { Usuario } from '../../modelos/usuario';

@Component({
  selector: 'app-usuarios',
  imports: [FormsModule],
  templateUrl: './usuarios.html',
  styleUrl: './usuarios.css',
})
export class Usuarios {
  private usuarioService = inject(UsuarioService);

  protected usuarios = signal<Usuario[]>([]);
  protected aviso = signal<{ tipo: 'ok' | 'error'; texto: string } | null>(null);
  protected editandoId = signal<number | null>(null);

  protected opcionesPorPagina = [5, 10, 25, 50, 100];
  protected registrosPorPagina = signal(10);
  protected paginaActual = signal(1);
  protected busqueda = signal('');
  protected filtroEstado = signal('');

  protected usuariosFiltrados = computed(() => {
    const termino = this.busqueda().trim().toLowerCase();
    const estado = this.filtroEstado();
    return this.usuarios().filter((u) => {
      if (estado === 'ACTIVO' && !u.activo) return false;
      if (estado === 'INACTIVO' && u.activo) return false;
      if (!termino) return true;
      return u.nombre.toLowerCase().includes(termino);
    });
  });

  protected totalRegistros = computed(() => this.usuariosFiltrados().length);

  protected totalPaginas = computed(() =>
    Math.max(1, Math.ceil(this.totalRegistros() / this.registrosPorPagina()))
  );

  protected usuariosPaginados = computed(() => {
    const inicio = (this.paginaActual() - 1) * this.registrosPorPagina();
    return this.usuariosFiltrados().slice(inicio, inicio + this.registrosPorPagina());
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

  protected nombre = '';
  protected correo = '';
  protected password = '';
  protected rol = 'ALMACENERO';
  protected activoEdicion = true;

  constructor() {
    this.cargar();
  }

  protected cargar(): void {
    this.usuarioService.listar().subscribe({
      next: (lista) => {
        this.usuarios.set(lista);
        if (this.paginaActual() > this.totalPaginas()) {
          this.paginaActual.set(this.totalPaginas());
        }
      },
      error: () => this.usuarios.set([]),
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

  protected irAPagina(pagina: number): void {
    if (pagina < 1 || pagina > this.totalPaginas()) return;
    this.paginaActual.set(pagina);
  }

  protected guardar(): void {
    if (!this.nombre.trim() || !this.correo.trim()) {
      this.aviso.set({ tipo: 'error', texto: 'Completa nombre y correo electrónico.' });
      return;
    }

    const id = this.editandoId();
    if (id !== null) {
      this.usuarioService
        .actualizar(id, {
          nombre: this.nombre.trim(),
          correo: this.correo.trim(),
          rol: this.rol,
          activo: this.activoEdicion,
          password: this.password.trim() || undefined,
        })
        .subscribe({
          next: (actualizado) => {
            this.aviso.set({ tipo: 'ok', texto: `Usuario ${actualizado.nombre} actualizado.` });
            this.cancelarEdicion();
            this.cargar();
            this.usuarioService.cargar();
          },
          error: (e: HttpErrorResponse) => {
            this.aviso.set({ tipo: 'error', texto: this.mensajeError(e, 'No se pudo actualizar el usuario.') });
          },
        });
      return;
    }

    this.usuarioService
      .crear({
        nombre: this.nombre.trim(),
        correo: this.correo.trim(),
        rol: this.rol,
        password: this.password.trim() || undefined,
      })
      .subscribe({
        next: (creado) => {
          this.aviso.set({ tipo: 'ok', texto: `Usuario ${creado.nombre} registrado con rol ${creado.rol}.` });
          this.limpiarFormulario();
          this.cargar();
          this.usuarioService.cargar();
        },
        error: (e: HttpErrorResponse) => {
          this.aviso.set({ tipo: 'error', texto: this.mensajeError(e, 'No se pudo registrar el usuario.') });
        },
      });
  }

  protected editar(usuario: Usuario): void {
    this.editandoId.set(usuario.id);
    this.nombre = usuario.nombre;
    this.correo = usuario.correo;
    this.password = '';
    this.rol = usuario.rol;
    this.activoEdicion = usuario.activo;
    this.aviso.set(null);
  }

  protected cancelarEdicion(): void {
    this.editandoId.set(null);
    this.limpiarFormulario();
  }

  protected alternarEstado(usuario: Usuario): void {
    this.usuarioService.cambiarEstado(usuario.id, !usuario.activo).subscribe({
      next: () => {
        this.cargar();
        this.usuarioService.cargar();
      },
      error: () => this.aviso.set({ tipo: 'error', texto: 'No se pudo cambiar el estado.' }),
    });
  }

  protected eliminar(usuario: Usuario): void {
    if (!window.confirm(`¿Eliminar al usuario ${usuario.nombre} (${usuario.correo})?`)) {
      return;
    }
    this.usuarioService.eliminar(usuario.id).subscribe({
      next: () => {
        this.aviso.set({ tipo: 'ok', texto: `Usuario ${usuario.nombre} eliminado.` });
        if (this.editandoId() === usuario.id) {
          this.cancelarEdicion();
        }
        this.cargar();
        this.usuarioService.cargar();
      },
      error: (e: HttpErrorResponse) => {
        this.aviso.set({ tipo: 'error', texto: this.mensajeError(e, 'No se pudo eliminar el usuario.') });
      },
    });
  }

  private limpiarFormulario(): void {
    this.nombre = '';
    this.correo = '';
    this.password = '';
    this.rol = 'ALMACENERO';
    this.activoEdicion = true;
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
      return 'Ya existe un usuario con ese correo.';
    }
    if (e.status === 0) {
      return 'No se pudo conectar con el servidor backend (puerto 8080).';
    }
    return `${respaldo} (HTTP ${e.status})`;
  }
}
