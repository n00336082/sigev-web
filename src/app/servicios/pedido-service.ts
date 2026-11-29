import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_URL } from '../api';
import { Pedido, PedidoSolicitud, RecepcionPedidoSolicitud } from '../modelos/pedido';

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

  registrarRecepcion(id: number, solicitud: RecepcionPedidoSolicitud): Observable<Pedido> {
    return this.http.patch<Pedido>(`${API_URL}/pedidos/${id}/recepcion`, solicitud);
  }

  actualizar(id: number, solicitud: PedidoSolicitud): Observable<Pedido> {
    return this.http.put<Pedido>(`${API_URL}/pedidos/${id}`, solicitud);
  }

  eliminar(id: number): Observable<void> {
    return this.http.delete<void>(`${API_URL}/pedidos/${id}`);
  }
}
