import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_URL } from '../api';
import { DetalleVenta, Venta, VentaSolicitud } from '../modelos/venta';

@Injectable({
  providedIn: 'root',
})
export class VentaService {
  private http = inject(HttpClient);

  listar(): Observable<Venta[]> {
    return this.http.get<Venta[]>(`${API_URL}/ventas`);
  }

  listarDetalles(ventaId: number): Observable<DetalleVenta[]> {
    return this.http.get<DetalleVenta[]>(`${API_URL}/ventas/${ventaId}/detalles`);
  }

  registrarVenta(solicitud: VentaSolicitud): Observable<Venta> {
    return this.http.post<Venta>(`${API_URL}/ventas`, solicitud);
  }

  registrarDevolucion(ventaId: number, usuario: string, motivo: string): Observable<Venta> {
    const params = new HttpParams().set('usuario', usuario).set('motivo', motivo);
    return this.http.post<Venta>(`${API_URL}/ventas/${ventaId}/devolucion`, null, { params });
  }
}
