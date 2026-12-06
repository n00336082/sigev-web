export interface Lote {
  id: number;
  codigoLote: string;
  productoId: number;
  productoCodigo: string;
  productoNombre: string;
  ubicacionCodigo: string;
  fechaIngreso: string;
  fechaVencimiento: string;
  cantidadInicial: number;
  cantidadDisponible: number;
  costoUnitario: number;
  costoExpuesto: number;
  diasRestantes: number;
  estado: string;
  situacion: string;
  observacion?: string;
}

export interface EntradaLoteSolicitud {
  productoId: number;
  codigoLote: string;
  fechaVencimiento: string;
  cantidad: number;
  costoUnitario: number;
  usuarioResponsable: string;
  observacion: string;
}

export interface BajaLoteSolicitud {
  loteId: number;
  cantidad: number;
  tipo: string;
  usuarioResponsable: string;
  observacion: string;
}

export interface MovimientoKardex {
  id: number;
  fechaHora: string;
  tipo: string;
  producto: {
    id: number;
    codigo: string;
    nombre: string;
  };
  lote: {
    id: number;
    codigoLote: string;
  } | null;
  cantidad: number;
  stockResultante: number;
  costoTotal: number;
  usuarioResponsable: string;
  observacion: string;
}
