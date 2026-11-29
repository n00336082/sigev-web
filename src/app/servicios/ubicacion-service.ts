import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_URL } from '../api';
import { Ubicacion } from '../modelos/ubicacion';

@Injectable({
  providedIn: 'root',
})
export class UbicacionService {
  private http = inject(HttpClient);

  listar(soloActivas: boolean = false): Observable<Ubicacion[]> {
    let params = new HttpParams();
    if (soloActivas) {
      params = params.set('soloActivas', 'true');
    }
    return this.http.get<Ubicacion[]>(`${API_URL}/ubicaciones`, { params });
  }

  crear(ubicacion: { codigo: string; nombre: string; zona: string }): Observable<Ubicacion> {
    return this.http.post<Ubicacion>(`${API_URL}/ubicaciones`, {
      ...ubicacion,
      activa: true,
    });
  }

  actualizar(
    id: number,
    ubicacion: { codigo: string; nombre: string; zona: string; activa: boolean }
  ): Observable<Ubicacion> {
    return this.http.put<Ubicacion>(`${API_URL}/ubicaciones/${id}`, ubicacion);
  }

  cambiarEstado(id: number, activa: boolean): Observable<Ubicacion> {
    const params = new HttpParams().set('activa', String(activa));
    return this.http.patch<Ubicacion>(`${API_URL}/ubicaciones/${id}/estado`, null, { params });
  }

  eliminar(id: number): Observable<void> {
    return this.http.delete<void>(`${API_URL}/ubicaciones/${id}`);
  }
}
