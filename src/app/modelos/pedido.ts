export interface Pedido {
  id: number;
  proveedor: string;
  producto: {
    id: number;
    codigo: string;
    nombre: string;
  };
  cantidadSolicitada: number;
  cantidadRecibida: number;
  precioProveedor: number;
  tipoCredito: string;
  fechaEmision: string;
  estado: string;
  observacion: string;
  usuarioResponsable: string;
}

export interface PedidoSolicitud {
  proveedor: string;
  productoId: number;
  cantidadSolicitada: number;
  precioProveedor: number;
  tipoCredito: string;
  observacion: string;
  usuarioResponsable: string;
}

export interface RecepcionPedidoSolicitud {
  cantidad: number;
  codigoLote: string;
  fechaVencimiento: string;
  usuarioResponsable: string;
}
