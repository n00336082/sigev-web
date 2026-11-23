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

Conexión con el backend
La dirección de la API está en el archivo src/app/api.ts apuntando a http://localhost:8080/api
