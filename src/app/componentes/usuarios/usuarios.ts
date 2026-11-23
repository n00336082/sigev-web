import { Component, inject, signal } from '@angular/core';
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

  protected nombre = '';
  protected correo = '';
  protected rol = 'ALMACENERO';

  constructor() {
    this.cargar();
  }

  protected cargar(): void {
    this.usuarioService.listar().subscribe({
      next: (lista) => this.usuarios.set(lista),
      error: () => this.usuarios.set([]),
    });
  }

  protected crear(): void {
    if (!this.nombre.trim() || !this.correo.trim()) {
      this.aviso.set({ tipo: 'error', texto: 'Completa nombre y correo electrónico.' });
      return;
    }
    this.usuarioService
      .crear({
        nombre: this.nombre.trim(),
        correo: this.correo.trim(),
        rol: this.rol,
      })
      .subscribe({
        next: (creado) => {
          this.aviso.set({ tipo: 'ok', texto: `Usuario ${creado.nombre} registrado con rol ${creado.rol}.` });
          this.nombre = '';
          this.correo = '';
          this.cargar();
          this.usuarioService.cargar();
        },
        error: (e: HttpErrorResponse) => {
          const texto = e.status === 409 ? 'Ya existe un usuario con ese correo.' : 'No se pudo registrar el usuario.';
          this.aviso.set({ tipo: 'error', texto });
        },
      });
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
}
