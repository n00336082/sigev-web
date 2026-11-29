export function formatearFecha(valor: string): string {
  if (!valor) {
    return '';
  }
  const partes = valor.slice(0, 10).split('-');
  if (partes.length !== 3) {
    return valor;
  }
  return `${partes[2]}/${partes[1]}/${partes[0]}`;
}

export function formatearFechaHora(valor: string): string {
  if (!valor) {
    return '';
  }
  const fecha = formatearFecha(valor);
  if (valor.includes('T') && valor.length >= 16) {
    return `${fecha} ${valor.slice(11, 16)}`;
  }
  return fecha;
}
