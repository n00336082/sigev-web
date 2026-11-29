import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_URL } from '../api';
import { Proveedor } from '../modelos/proveedor';

@Injectable({
  providedIn: 'root',
})
export class ProveedorService {
  private http = inject(HttpClient);
  private url = `${API_URL}/proveedores`;

  listar(soloActivos?: boolean): Observable<Proveedor[]> {
    let params = new HttpParams();
    if (soloActivos) {
      params = params.set('soloActivos', 'true');
    }
    return this.http.get<Proveedor[]>(this.url, { params });
  }

  crear(datos: { ruc: string; razonSocial: string }): Observable<Proveedor> {
    return this.http.post<Proveedor>(this.url, { ...datos, activo: true });
  }

  actualizar(
    id: number,
    datos: { ruc: string; razonSocial: string; activo: boolean }
  ): Observable<Proveedor> {
    return this.http.put<Proveedor>(`${this.url}/${id}`, datos);
  }

  cambiarEstado(id: number, activo: boolean): Observable<Proveedor> {
    return this.http.patch<Proveedor>(`${this.url}/${id}/estado`, null, {
      params: { activo },
    });
  }

  eliminar(id: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
}
