export interface Producto {
  id: number;
  codigo: string;
  nombre: string;
  categoria: string;
  unidadMedida: string;
  precioVenta: number;
  costoUnitario: number;
  stockMinimo: number;
  descripcion: string;
  activo: boolean;
  ubicacionId: number;
  ubicacionCodigo: string;
  ubicacionNombre: string;
  stockVigente: number;
  stockVencido: number;
  bajoMinimo: boolean;
}

export interface ProductoSolicitud {
  codigo: string;
  nombre: string;
  categoria: string;
  unidadMedida: string;
  precioVenta: number;
  costoUnitario: number;
  stockMinimo: number;
  descripcion: string;
  ubicacionId: number;
}
