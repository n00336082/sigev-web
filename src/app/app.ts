import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { MenuLateral } from './componentes/menu-lateral/menu-lateral';
import { BarraSuperior } from './componentes/barra-superior/barra-superior';
import { UsuarioService } from './servicios/usuario-service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, MenuLateral, BarraSuperior],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  constructor() {
    inject(UsuarioService).cargar();
  }
}
