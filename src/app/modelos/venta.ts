export interface Venta {
  id: number;
  numeroComprobante: string;
  fechaHora: string;
  cliente: string;
  metodoPago: string;
  subtotal: number;
  igv: number;
  total: number;
  montoRecibido: number;
  vuelto: number;
  usuarioResponsable: string;
  estado: string;
  fechaDevolucion?: string | null;
  motivoDevolucion?: string | null;
}

export interface DetalleVenta {
  id: number;
  producto: {
    id: number;
    codigo: string;
    nombre: string;
  };
  lote: {
    id: number;
    codigoLote: string;
    fechaVencimiento: string;
  };
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
}

export interface ItemVentaSolicitud {
  productoId: number;
  cantidad: number;
}

export interface VentaSolicitud {
  cliente: string;
  metodoPago: string;
  montoRecibido: number;
  usuarioResponsable: string;
  items: ItemVentaSolicitud[];
}
