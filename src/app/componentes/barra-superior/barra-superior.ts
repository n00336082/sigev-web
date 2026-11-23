import { Component, inject } from '@angular/core';
import { UsuarioService } from '../../servicios/usuario-service';

@Component({
  selector: 'app-barra-superior',
  imports: [],
  templateUrl: './barra-superior.html',
  styleUrl: './barra-superior.css',
})
export class BarraSuperior {
  protected usuarioService = inject(UsuarioService);

  protected alCambiarUsuario(evento: Event): void {
    const id = Number((evento.target as HTMLSelectElement).value);
    this.usuarioService.seleccionarActual(id);
  }
}
