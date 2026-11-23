import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { InventarioService } from '../../servicios/inventario-service';
import { UsuarioService } from '../../servicios/usuario-service';
import { Lote } from '../../modelos/inventario';

@Component({
  selector: 'app-caducidad',
  imports: [FormsModule],
  templateUrl: './caducidad.html',
  styleUrl: './caducidad.css',
})
export class Caducidad {
  private inventarioService = inject(InventarioService);
  private usuarioService = inject(UsuarioService);

  protected lotes = signal<Lote[]>([]);
  protected aviso = signal<{ tipo: 'ok' | 'error'; texto: string } | null>(null);

  protected loteSeleccionado = signal<Lote | null>(null);
  protected cantidadBaja = 0;
  protected tipoBaja = 'BAJA_VENCIMIENTO';
  protected observacion = '';

  protected vencidos = computed(() => this.lotes().filter((l) => l.situacion === 'VENCIDO'));
  protected porVencer = computed(() => this.lotes().filter((l) => l.situacion === 'POR_VENCER'));
  protected costoExpuesto = computed(() => {
    let suma = 0;
    for (const l of this.vencidos()) {
      suma += l.costoExpuesto;
    }
    return suma;
  });

  constructor() {
    this.cargar();
  }

  protected cargar(): void {
    this.inventarioService.listarLotes().subscribe({
      next: (lista) => {
        const activos = lista.filter((l) => l.cantidadDisponible > 0 && l.estado === 'ACTIVO');
        this.lotes.set(activos);
      },
      error: () => this.aviso.set({ tipo: 'error', texto: 'No se pudo cargar el control de caducidad.' }),
    });
  }

  protected prepararBaja(lote: Lote): void {
    this.loteSeleccionado.set(lote);
    this.cantidadBaja = lote.cantidadDisponible;
    this.tipoBaja = lote.situacion === 'VENCIDO' ? 'BAJA_VENCIMIENTO' : 'BAJA_DANO';
    this.observacion = '';
  }

  protected confirmarBaja(): void {
    const lote = this.loteSeleccionado();
    if (!lote) {
      return;
    }
    this.inventarioService
      .registrarBaja({
        loteId: lote.id,
        cantidad: Number(this.cantidadBaja),
        tipo: this.tipoBaja,
        usuarioResponsable: this.usuarioService.usuarioActual().nombre,
        observacion: this.observacion.trim() || `Baja formalizada de lote ${lote.codigoLote}`,
      })
      .subscribe({
        next: () => {
          this.aviso.set({
            tipo: 'ok',
            texto: `Baja registrada para el lote ${lote.codigoLote} y anotada en el Kardex.`,
          });
          this.loteSeleccionado.set(null);
          this.cargar();
        },
        error: () => this.aviso.set({ tipo: 'error', texto: 'No se pudo registrar la baja del lote.' }),
      });
  }
}
