export interface HojaExcel {
  nombreHoja: string;
  titulo: string;
  columnas: string[];
  filas: Array<Array<string | number | null | undefined>>;
}

function escaparXml(valor: string | number | null | undefined): string {
  const texto = valor === null || valor === undefined ? '' : String(valor);
  return texto
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function limpiarNombreHoja(nombre: string): string {
  const limpio = nombre.replace(/[\\/*?:[\]]/g, '').trim();
  return (limpio || 'Reporte').slice(0, 31);
}

function letraColumna(indice: number): string {
  let col = '';
  let n = indice + 1;
  while (n > 0) {
    const resto = (n - 1) % 26;
    col = String.fromCharCode(65 + resto) + col;
    n = Math.floor((n - 1) / 26);
  }
  return col;
}

const TABLA_CRC32 = (() => {
  const tabla = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    tabla[i] = c >>> 0;
  }
  return tabla;
})();

function calcularCrc32(datos: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < datos.length; i++) {
    crc = TABLA_CRC32[(crc ^ datos[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function crearZip(archivos: Array<{ nombre: string; contenido: string }>): Uint8Array<ArrayBuffer> {
  const codificador = new TextEncoder();
  const entradas = archivos.map((archivo) => {
    const nombreBytes = codificador.encode(archivo.nombre);
    const datosBytes = codificador.encode(archivo.contenido);
    return {
      nombreBytes,
      datosBytes,
      crc: calcularCrc32(datosBytes),
      offset: 0,
    };
  });

  let tamanoLocal = 0;
  for (const entrada of entradas) {
    entrada.offset = tamanoLocal;
    tamanoLocal += 30 + entrada.nombreBytes.length + entrada.datosBytes.length;
  }

  let tamanoCentral = 0;
  for (const entrada of entradas) {
    tamanoCentral += 46 + entrada.nombreBytes.length;
  }

  const total = tamanoLocal + tamanoCentral + 22;
  const buffer = new ArrayBuffer(total);
  const salida = new Uint8Array(buffer);
  const vista = new DataView(buffer);

  let pos = 0;
  for (const entrada of entradas) {
    vista.setUint32(pos, 0x04034b50, true);
    vista.setUint16(pos + 4, 20, true);
    vista.setUint16(pos + 6, 0x0800, true);
    vista.setUint16(pos + 8, 0, true);
    vista.setUint16(pos + 10, 0, true);
    vista.setUint16(pos + 12, 0, true);
    vista.setUint32(pos + 14, entrada.crc, true);
    vista.setUint32(pos + 18, entrada.datosBytes.length, true);
    vista.setUint32(pos + 22, entrada.datosBytes.length, true);
    vista.setUint16(pos + 26, entrada.nombreBytes.length, true);
    vista.setUint16(pos + 28, 0, true);
    pos += 30;
    salida.set(entrada.nombreBytes, pos);
    pos += entrada.nombreBytes.length;
    salida.set(entrada.datosBytes, pos);
    pos += entrada.datosBytes.length;
  }

  const inicioCentral = pos;
  for (const entrada of entradas) {
    vista.setUint32(pos, 0x02014b50, true);
    vista.setUint16(pos + 4, 20, true);
    vista.setUint16(pos + 6, 20, true);
    vista.setUint16(pos + 8, 0x0800, true);
    vista.setUint16(pos + 10, 0, true);
    vista.setUint16(pos + 12, 0, true);
    vista.setUint16(pos + 14, 0, true);
    vista.setUint32(pos + 16, entrada.crc, true);
    vista.setUint32(pos + 20, entrada.datosBytes.length, true);
    vista.setUint32(pos + 24, entrada.datosBytes.length, true);
    vista.setUint16(pos + 28, entrada.nombreBytes.length, true);
    vista.setUint16(pos + 30, 0, true);
    vista.setUint16(pos + 32, 0, true);
    vista.setUint16(pos + 34, 0, true);
    vista.setUint16(pos + 36, 0, true);
    vista.setUint32(pos + 38, 0, true);
    vista.setUint32(pos + 42, entrada.offset, true);
    pos += 46;
    salida.set(entrada.nombreBytes, pos);
    pos += entrada.nombreBytes.length;
  }

  vista.setUint32(pos, 0x06054b50, true);
  vista.setUint16(pos + 4, 0, true);
  vista.setUint16(pos + 6, 0, true);
  vista.setUint16(pos + 8, entradas.length, true);
  vista.setUint16(pos + 10, entradas.length, true);
  vista.setUint32(pos + 12, tamanoCentral, true);
  vista.setUint32(pos + 16, inicioCentral, true);
  vista.setUint16(pos + 20, 0, true);

  return salida;
}

function crearCeldaTexto(ref: string, valor: string | number | null | undefined, estilo: number): string {
  return `<c r="${ref}" t="inlineStr" s="${estilo}"><is><t xml:space="preserve">${escaparXml(valor)}</t></is></c>`;
}

function construirHojaXml(hoja: HojaExcel, fechaTexto: string): string {
  const anchos = hoja.columnas.map((col, idx) => {
    let max = col.length;
    for (const fila of hoja.filas) {
      const len = String(fila[idx] ?? '').length;
      if (len > max) max = len;
    }
    return Math.min(Math.max(max + 4, 12), 42);
  });

  const colsXml = anchos
    .map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`)
    .join('');

  const ultimaCol = letraColumna(Math.max(hoja.columnas.length - 1, 0));

  const filaTitulo = `<row r="1" ht="24" customHeight="1">${crearCeldaTexto(
    'A1',
    `SIGEV · Comercial La Central — ${hoja.titulo}`,
    1
  )}</row>`;

  const filaSubtitulo = `<row r="2" ht="18" customHeight="1">${crearCeldaTexto(
    'A2',
    `Generado el ${fechaTexto} · Total de registros: ${hoja.filas.length}`,
    2
  )}</row>`;

  const filaEncabezado = `<row r="4" ht="22" customHeight="1">${hoja.columnas
    .map((col, idx) => crearCeldaTexto(`${letraColumna(idx)}4`, col, 3))
    .join('')}</row>`;

  const filasDatos = hoja.filas
    .map((fila, i) => {
      const numFila = i + 5;
      const estilo = i % 2 === 1 ? 5 : 4;
      const celdas = hoja.columnas
        .map((_, idx) => crearCeldaTexto(`${letraColumna(idx)}${numFila}`, fila[idx], estilo))
        .join('');
      return `<row r="${numFila}">${celdas}</row>`;
    })
    .join('');

  const merges =
    hoja.columnas.length > 1
      ? `<mergeCells count="2"><mergeCell ref="A1:${ultimaCol}1"/><mergeCell ref="A2:${ultimaCol}2"/></mergeCells>`
      : '';

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <cols>${colsXml}</cols>
  <sheetData>
    ${filaTitulo}
    ${filaSubtitulo}
    ${filaEncabezado}
    ${filasDatos}
  </sheetData>
  ${merges}
</worksheet>`;
}

export function exportarHojasExcel(nombreArchivo: string, hojas: HojaExcel[]): void {
  const hoy = new Date();
  const anio = hoy.getFullYear();
  const mes = String(hoy.getMonth() + 1).padStart(2, '0');
  const dia = String(hoy.getDate()).padStart(2, '0');
  const hora = String(hoy.getHours()).padStart(2, '0');
  const min = String(hoy.getMinutes()).padStart(2, '0');
  const fechaTexto = `${dia}/${mes}/${anio} ${hora}:${min}`;
  const fechaArchivo = `${anio}-${mes}-${dia}`;

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="4">
    <font><sz val="11"/><name val="Calibri"/></font>
    <font><b/><sz val="13"/><color rgb="FF0F766E"/><name val="Calibri"/></font>
    <font><sz val="9.5"/><color rgb="FF64748B"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
  </fonts>
  <fills count="4">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF0F766E"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF8FAFC"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFCBD5E1"/></left>
      <right style="thin"><color rgb="FFCBD5E1"/></right>
      <top style="thin"><color rgb="FFCBD5E1"/></top>
      <bottom style="thin"><color rgb="FFCBD5E1"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="6">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="0" fontId="3" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>
  </cellXfs>
</styleSheet>`;

  const overridesHojas = hojas
    .map(
      (_, i) =>
        `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
    )
    .join('\n  ');

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  ${overridesHojas}
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`;

  const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const sheetsTags = hojas
    .map(
      (hoja, i) =>
        `<sheet name="${escaparXml(limpiarNombreHoja(hoja.nombreHoja))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`
    )
    .join('\n    ');

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    ${sheetsTags}
  </sheets>
</workbook>`;

  const relsHojas = hojas
    .map(
      (_, i) =>
        `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`
    )
    .join('\n  ');

  const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${relsHojas}
  <Relationship Id="rId${hojas.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  const archivosZip: Array<{ nombre: string; contenido: string }> = [
    { nombre: '[Content_Types].xml', contenido: contentTypesXml },
    { nombre: '_rels/.rels', contenido: relsXml },
    { nombre: 'xl/workbook.xml', contenido: workbookXml },
    { nombre: 'xl/_rels/workbook.xml.rels', contenido: workbookRelsXml },
    { nombre: 'xl/styles.xml', contenido: stylesXml },
  ];

  hojas.forEach((hoja, i) => {
    archivosZip.push({
      nombre: `xl/worksheets/sheet${i + 1}.xml`,
      contenido: construirHojaXml(hoja, fechaTexto),
    });
  });

  const zip = crearZip(archivosZip);
  const blob = new Blob([zip], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = `${nombreArchivo}_${fechaArchivo}.xlsx`;
  document.body.appendChild(enlace);
  enlace.click();
  document.body.removeChild(enlace);
  URL.revokeObjectURL(url);
}

export function exportarTablaExcel(
  nombreArchivo: string,
  titulo: string,
  columnas: string[],
  filas: Array<Array<string | number | null | undefined>>
): void {
  exportarHojasExcel(nombreArchivo, [
    {
      nombreHoja: 'Reporte',
      titulo,
      columnas,
      filas,
    },
  ]);
}
