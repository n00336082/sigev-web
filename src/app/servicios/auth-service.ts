import { computed, inject, Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { API_URL } from '../api';
import { LoginRespuesta, SesionUsuario } from '../modelos/auth';

const CLAVE_TOKEN = 'sigev_token';
const CLAVE_USUARIO = 'sigev_usuario';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);

  private _token = signal<string | null>(this.leerTokenInicial());
  private _usuario = signal<SesionUsuario | null>(this.leerUsuarioInicial());

  readonly token = this._token.asReadonly();
  readonly usuario = this._usuario.asReadonly();
  readonly estaAutenticado = computed(() => Boolean(this._token() && this._usuario()));

  login(correo: string, password: string): Observable<LoginRespuesta> {
    return this.http
      .post<LoginRespuesta>(`${API_URL}/auth/login`, { correo, password })
      .pipe(
        tap((respuesta) => {
          const sesion: SesionUsuario = {
            id: respuesta.usuarioId,
            nombre: respuesta.nombre,
            correo: respuesta.correo,
            rol: respuesta.rol,
          };
          localStorage.setItem(CLAVE_TOKEN, respuesta.token);
          localStorage.setItem(CLAVE_USUARIO, JSON.stringify(sesion));
          this._token.set(respuesta.token);
          this._usuario.set(sesion);
        })
      );
  }

  cerrarSesion(): void {
    localStorage.removeItem(CLAVE_TOKEN);
    localStorage.removeItem(CLAVE_USUARIO);
    this._token.set(null);
    this._usuario.set(null);
    this.router.navigate(['/login']);
  }

  obtenerToken(): string | null {
    return this._token();
  }

  tieneRol(...roles: string[]): boolean {
    const actual = this._usuario();
    return actual !== null && roles.includes(actual.rol);
  }

  etiquetaRol(rol?: string): string {
    switch (rol) {
      case 'DUENO':
        return 'Dueño';
      case 'ADMINISTRADOR':
        return 'Administrador';
      case 'ALMACENERO':
        return 'Almacenero';
      case 'CAJERO':
        return 'Cajero';
      default:
        return rol ?? '';
    }
  }

  private leerTokenInicial(): string | null {
    return localStorage.getItem(CLAVE_TOKEN);
  }

  private leerUsuarioInicial(): SesionUsuario | null {
    const guardado = localStorage.getItem(CLAVE_USUARIO);
    if (!guardado) {
      return null;
    }
    try {
      return JSON.parse(guardado) as SesionUsuario;
    } catch {
      localStorage.removeItem(CLAVE_USUARIO);
      return null;
    }
  }
}
