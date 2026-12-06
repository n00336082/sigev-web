import { computed, inject, Injectable, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_URL } from '../api';
import { Usuario } from '../modelos/usuario';
import { AuthService } from './auth-service';

@Injectable({
  providedIn: 'root',
})
export class UsuarioService {
  private http = inject(HttpClient);
  private authService = inject(AuthService);

  private _usuarios = signal<Usuario[]>([]);
  readonly usuarios = this._usuarios.asReadonly();

  readonly usuarioActual = computed<Usuario>(() => {
    const sesion = this.authService.usuario();
    if (sesion) {
      return {
        id: sesion.id,
        nombre: sesion.nombre,
        correo: sesion.correo,
        rol: sesion.rol,
        activo: true,
      };
    }
    return {
      id: 0,
      nombre: '',
      correo: '',
      rol: '',
      activo: false,
    };
  });

  cargar(): void {
    if (!this.authService.tieneRol('DUENO', 'ADMINISTRADOR')) {
      this._usuarios.set([]);
      return;
    }
    this.http.get<Usuario[]>(`${API_URL}/usuarios`).subscribe({
      next: (lista) => this._usuarios.set(lista),
      error: () => this._usuarios.set([]),
    });
  }

  listar(): Observable<Usuario[]> {
    return this.http.get<Usuario[]>(`${API_URL}/usuarios`);
  }

  crear(usuario: {
    nombre: string;
    correo: string;
    rol: string;
    password?: string;
  }): Observable<Usuario> {
    return this.http.post<Usuario>(`${API_URL}/usuarios`, {
      ...usuario,
      activo: true,
    });
  }

  actualizar(
    id: number,
    usuario: {
      nombre: string;
      correo: string;
      rol: string;
      activo: boolean;
      password?: string;
    }
  ): Observable<Usuario> {
    return this.http.put<Usuario>(`${API_URL}/usuarios/${id}`, usuario);
  }

  cambiarEstado(id: number, activo: boolean): Observable<Usuario> {
    const params = new HttpParams().set('activo', String(activo));
    return this.http.patch<Usuario>(`${API_URL}/usuarios/${id}/estado`, null, { params });
  }

  eliminar(id: number): Observable<void> {
    return this.http.delete<void>(`${API_URL}/usuarios/${id}`);
  }
}
