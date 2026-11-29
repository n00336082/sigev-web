import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_URL } from '../api';
import { BajaLoteSolicitud, EntradaLoteSolicitud, Lote, MovimientoKardex } from '../modelos/inventario';

@Injectable({
  providedIn: 'root',
})
export class InventarioService {
  private http = inject(HttpClient);

  listarLotes(situacion: string = ''): Observable<Lote[]> {
    let params = new HttpParams();
    if (situacion) {
      params = params.set('situacion', situacion);
    }
    return this.http.get<Lote[]>(`${API_URL}/inventario/lotes`, { params });
  }

  registrarEntrada(solicitud: EntradaLoteSolicitud): Observable<Lote> {
    return this.http.post<Lote>(`${API_URL}/inventario/entradas`, solicitud);
  }

  registrarBaja(solicitud: BajaLoteSolicitud): Observable<Lote> {
    return this.http.post<Lote>(`${API_URL}/inventario/bajas`, solicitud);
  }

  actualizarLote(id: number, solicitud: EntradaLoteSolicitud): Observable<Lote> {
    return this.http.put<Lote>(`${API_URL}/inventario/lotes/${id}`, solicitud);
  }

  eliminarLote(id: number): Observable<void> {
    return this.http.delete<void>(`${API_URL}/inventario/lotes/${id}`);
  }

  listarKardex(tipo: string = ''): Observable<MovimientoKardex[]> {
    let params = new HttpParams();
    if (tipo) {
      params = params.set('tipo', tipo);
    }
    return this.http.get<MovimientoKardex[]>(`${API_URL}/inventario/kardex`, { params });
  }
}
