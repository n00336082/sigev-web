SIGEV Web (sigev-web)

Frontend del proyecto SIGEV - Sistema Web Distribuido para la Gestión de Inventarios y Control de Vencimiento de Productos.

Tecnologías usadas
- Angular 21
- TypeScript
- Bootstrap 5.3

Requisitos
- Tener instalado Node.js y npm.
- Tener encendido el backend sigev-api en http://localhost:8080

Cómo ejecutar el proyecto
1. Abrir una terminal dentro de la carpeta sigev-web.
2. Instalar las dependencias (solo la primera vez):
   npm install
3. Iniciar el servidor de desarrollo:
   npm start
4. Abrir en el navegador: http://localhost:4200

Cómo compilar el proyecto
npm run build

Cuentas iniciales por defecto
1. Dueño (DUENO)
   - Correo: gerencia@sigev.pe
   - Contraseña: 1234

2. Administrador (ADMINISTRADOR)
   - Correo: admin@sigev.pe
   - Contraseña: 1234

3. Almacenero (ALMACENERO)
   - Correo: almacen@sigev.pe
   - Contraseña: 1234

4. Cajero (CAJERO)
   - Correo: caja@sigev.pe
   - Contraseña: 1234

Nota: Todas las contraseñas se almacenan encriptadas con BCrypt y pueden modificarse desde el módulo Usuarios con el perfil Administrador.
