export interface LoginSolicitud {
  correo: string;
  password: string;
}

export interface LoginRespuesta {
  token: string;
  usuarioId: number;
  nombre: string;
  correo: string;
  rol: string;
}

export interface SesionUsuario {
  id: number;
  nombre: string;
  correo: string;
  rol: string;
}
