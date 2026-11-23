import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_URL } from '../api';
import { Pedido, PedidoSolicitud } from '../modelos/pedido';

@Injectable({
  providedIn: 'root',
})
export class PedidoService {
  private http = inject(HttpClient);

  listar(): Observable<Pedido[]> {
    return this.http.get<Pedido[]>(`${API_URL}/pedidos`);
  }

  crear(solicitud: PedidoSolicitud): Observable<Pedido> {
    return this.http.post<Pedido>(`${API_URL}/pedidos`, solicitud);
  }

  registrarRecepcion(id: number, cantidad: number): Observable<Pedido> {
    const params = new HttpParams().set('cantidad', String(cantidad));
    return this.http.patch<Pedido>(`${API_URL}/pedidos/${id}/recepcion`, null, { params });
  }
}
