import { Component, inject } from '@angular/core';
import { AuthService } from '../../servicios/auth-service';

@Component({
  selector: 'app-barra-superior',
  imports: [],
  templateUrl: './barra-superior.html',
  styleUrl: './barra-superior.css',
})
export class BarraSuperior {
  protected authService = inject(AuthService);
}
