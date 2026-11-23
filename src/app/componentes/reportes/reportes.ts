import { Component, inject, signal } from '@angular/core';
import { ReporteService } from '../../servicios/reporte-service';
import { VentaService } from '../../servicios/venta-service';
import { InventarioService } from '../../servicios/inventario-service';
import { ResumenReporte } from '../../modelos/reporte';
import { Venta } from '../../modelos/venta';
import { MovimientoKardex } from '../../modelos/inventario';

@Component({
  selector: 'app-reportes',
  imports: [],
  templateUrl: './reportes.html',
  styleUrl: './reportes.css',
})
export class Reportes {
  private reporteService = inject(ReporteService);
  private ventaService = inject(VentaService);
  private inventarioService = inject(InventarioService);

  protected resumen = signal<ResumenReporte | null>(null);
  protected ventas = signal<Venta[]>([]);
  protected mermas = signal<MovimientoKardex[]>([]);

  constructor() {
    this.cargar();
  }

  protected cargar(): void {
    this.reporteService.obtenerResumen().subscribe({
      next: (r) => this.resumen.set(r),
      error: () => this.resumen.set(null),
    });
    this.ventaService.listar().subscribe({
      next: (lista) => this.ventas.set(lista),
      error: () => this.ventas.set([]),
    });
    this.inventarioService.listarKardex().subscribe({
      next: (lista) => {
        this.mermas.set(
          lista.filter((m) => m.tipo === 'BAJA_VENCIMIENTO' || m.tipo === 'BAJA_DANO')
        );
      },
      error: () => this.mermas.set([]),
    });
  }

  protected exportarExcel(): void {
    const filas: string[] = [];
    filas.push('Comprobante,Fecha,Cliente,MetodoPago,Total,Estado');
    for (const v of this.ventas()) {
      filas.push(
        `${v.numeroComprobante},${v.fechaHora},"${v.cliente}",${v.metodoPago},${v.total.toFixed(2)},${v.estado}`
      );
    }
    const contenido = '\uFEFF' + filas.join('\n');
    const archivo = new Blob([contenido], { type: 'text/csv;charset=utf-8;' });
    const enlace = document.createElement('a');
    enlace.href = URL.createObjectURL(archivo);
    enlace.download = 'reporte-sigev.csv';
    enlace.click();
    URL.revokeObjectURL(enlace.href);
  }

  protected exportarPdf(): void {
    window.print();
  }
}
