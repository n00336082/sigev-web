import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_URL } from '../api';
import { Producto, ProductoSolicitud } from '../modelos/producto';

@Injectable({
  providedIn: 'root',
})
export class ProductoService {
  private http = inject(HttpClient);

  listar(texto: string = ''): Observable<Producto[]> {
    let params = new HttpParams();
    if (texto.trim()) {
      params = params.set('q', texto.trim());
    }
    return this.http.get<Producto[]>(`${API_URL}/productos`, { params });
  }

  listarReposicion(): Observable<Producto[]> {
    return this.http.get<Producto[]>(`${API_URL}/productos/reposicion`);
  }

  crear(solicitud: ProductoSolicitud): Observable<Producto> {
    return this.http.post<Producto>(`${API_URL}/productos`, solicitud);
  }

  actualizar(id: number, solicitud: ProductoSolicitud): Observable<Producto> {
    return this.http.put<Producto>(`${API_URL}/productos/${id}`, solicitud);
  }

  cambiarEstado(id: number, activo: boolean): Observable<Producto> {
    const params = new HttpParams().set('activo', String(activo));
    return this.http.patch<Producto>(`${API_URL}/productos/${id}/estado`, null, { params });
  }

  eliminar(id: number): Observable<void> {
    return this.http.delete<void>(`${API_URL}/productos/${id}`);
  }
}
