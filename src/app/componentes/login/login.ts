import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { AuthService } from '../../servicios/auth-service';

interface CuentaDemo {
  etiqueta: string;
  correo: string;
  icono: string;
}

@Component({
  selector: 'app-login',
  imports: [FormsModule],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login {
  private authService = inject(AuthService);
  private router = inject(Router);

  protected correo = '';
  protected password = '';
  protected mostrarPassword = signal(false);
  protected cargando = signal(false);
  protected error = signal<string | null>(null);

  protected readonly cuentasDemo: CuentaDemo[] = [
    { etiqueta: 'Dueño', correo: 'gerencia@sigev.pe', icono: 'bi-award' },
    { etiqueta: 'Administrador', correo: 'admin@sigev.pe', icono: 'bi-shield-check' },
    { etiqueta: 'Almacenero', correo: 'almacen@sigev.pe', icono: 'bi-box-seam' },
    { etiqueta: 'Cajero', correo: 'caja@sigev.pe', icono: 'bi-cash-coin' },
  ];

  protected seleccionarDemo(correo: string): void {
    this.correo = correo;
    this.password = '1234';
    this.error.set(null);
  }

  protected ingresar(): void {
    if (!this.correo.trim() || !this.password.trim()) {
      this.error.set('Ingresa tu correo electrónico y contraseña.');
      return;
    }

    this.cargando.set(true);
    this.error.set(null);

    this.authService.login(this.correo.trim(), this.password).subscribe({
      next: () => {
        this.cargando.set(false);
        this.router.navigate(['/inicio']);
      },
      error: (e: HttpErrorResponse) => {
        this.cargando.set(false);
        if (e.error && e.error.mensaje) {
          this.error.set(e.error.mensaje);
        } else if (e.status === 401 || e.status === 403) {
          this.error.set('Correo o contraseña incorrectos.');
        } else if (e.status === 0) {
          this.error.set('No se pudo conectar con el servidor. Intenta nuevamente en unos segundos.');
        } else {
          this.error.set('No se pudo iniciar sesión. Verifica tus credenciales.');
        }
      },
    });
  }
}
