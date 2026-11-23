import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_URL } from '../api';
import { ResumenReporte } from '../modelos/reporte';

@Injectable({
  providedIn: 'root',
})
export class ReporteService {
  private http = inject(HttpClient);

  obtenerResumen(): Observable<ResumenReporte> {
    return this.http.get<ResumenReporte>(`${API_URL}/reportes/resumen`);
  }
}
