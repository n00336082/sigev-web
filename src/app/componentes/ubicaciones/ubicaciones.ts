import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { UbicacionService } from '../../servicios/ubicacion-service';
import { Ubicacion } from '../../modelos/ubicacion';

@Component({
  selector: 'app-ubicaciones',
  imports: [FormsModule],
  templateUrl: './ubicaciones.html',
  styleUrl: './ubicaciones.css',
})
export class Ubicaciones {
  private ubicacionService = inject(UbicacionService);

  protected ubicaciones = signal<Ubicacion[]>([]);
  protected activas = computed(() => this.ubicaciones().filter((u) => u.activa).length);
  protected aviso = signal<{ tipo: 'ok' | 'error'; texto: string } | null>(null);

  protected codigo = '';
  protected nombre = '';
  protected zona = 'Almacén principal';

  constructor() {
    this.cargar();
  }

  protected cargar(): void {
    this.ubicacionService.listar().subscribe({
      next: (lista) => this.ubicaciones.set(lista),
      error: () => this.aviso.set({ tipo: 'error', texto: 'No se pudieron cargar las ubicaciones.' }),
    });
  }

  protected crear(): void {
    if (!this.codigo.trim() || !this.nombre.trim()) {
      this.aviso.set({ tipo: 'error', texto: 'Completa el código y el nombre de la ubicación.' });
      return;
    }
    this.ubicacionService
      .crear({
        codigo: this.codigo.trim(),
        nombre: this.nombre.trim(),
        zona: this.zona,
      })
      .subscribe({
        next: (creada) => {
          this.aviso.set({ tipo: 'ok', texto: `Ubicación ${creada.codigo} creada.` });
          this.codigo = '';
          this.nombre = '';
          this.cargar();
        },
        error: (e: HttpErrorResponse) => {
          const texto = e.status === 409 ? 'Ese código de ubicación ya existe.' : 'No se pudo crear la ubicación.';
          this.aviso.set({ tipo: 'error', texto });
        },
      });
  }

  protected alternarEstado(ubicacion: Ubicacion): void {
    this.ubicacionService.cambiarEstado(ubicacion.id, !ubicacion.activa).subscribe({
      next: () => this.cargar(),
      error: () => this.aviso.set({ tipo: 'error', texto: 'No se pudo actualizar el estado.' }),
    });
  }
}
