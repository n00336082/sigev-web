import { inject, Injectable, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_URL } from '../api';
import { Usuario } from '../modelos/usuario';

@Injectable({
  providedIn: 'root',
})
export class UsuarioService {
  private http = inject(HttpClient);

  private _usuarios = signal<Usuario[]>([]);
  readonly usuarios = this._usuarios.asReadonly();

  private _usuarioActual = signal<Usuario>({
    id: 1,
    nombre: 'Alejandro Mora',
    correo: 'gerencia@sigev.pe',
    rol: 'DUENO',
    activo: true,
  });
  readonly usuarioActual = this._usuarioActual.asReadonly();

  cargar(): void {
    this.http.get<Usuario[]>(`${API_URL}/usuarios`).subscribe({
      next: (lista) => {
        this._usuarios.set(lista);
        if (lista.length > 0) {
          this._usuarioActual.set(lista[0]);
        }
      },
      error: () => {
        this._usuarios.set([]);
      },
    });
  }

  seleccionarActual(id: number): void {
    const encontrado = this._usuarios().find((u) => u.id === id);
    if (encontrado) {
      this._usuarioActual.set(encontrado);
    }
  }

  listar(): Observable<Usuario[]> {
    return this.http.get<Usuario[]>(`${API_URL}/usuarios`);
  }

  crear(usuario: { nombre: string; correo: string; rol: string }): Observable<Usuario> {
    return this.http.post<Usuario>(`${API_URL}/usuarios`, {
      ...usuario,
      activo: true,
    });
  }

  actualizar(
    id: number,
    usuario: { nombre: string; correo: string; rol: string; activo: boolean }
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
