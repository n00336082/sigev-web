import { Component, computed, inject, signal } from '@angular/core';
import { ReporteService } from '../../servicios/reporte-service';
import { VentaService } from '../../servicios/venta-service';
import { InventarioService } from '../../servicios/inventario-service';
import { ResumenReporte } from '../../modelos/reporte';
import { Venta } from '../../modelos/venta';
import { MovimientoKardex } from '../../modelos/inventario';
import { formatearFecha, formatearFechaHora } from '../../fechas';
import { exportarHojasExcel } from '../../excel';

@Component({
  selector: 'app-reportes',
  imports: [],
  templateUrl: './reportes.html',
  styleUrl: './reportes.css',
})
export class Reportes {
  private reporteService = inject(ReporteService);
  private ventaService = inject(VentaService);
  private inventarioService = inject(InventarioService);

  protected resumen = signal<ResumenReporte | null>(null);
  protected formatearFecha = formatearFecha;
  protected ventas = signal<Venta[]>([]);
  protected mermas = signal<MovimientoKardex[]>([]);

  protected opcionesPorPagina = [5, 10, 25, 50, 100];

  protected registrosVentas = signal(10);
  protected paginaVentas = signal(1);
  protected totalVentas = computed(() => this.ventas().length);
  protected totalPaginasVentas = computed(() =>
    Math.max(1, Math.ceil(this.totalVentas() / this.registrosVentas()))
  );
  protected ventasPaginadas = computed(() => {
    const inicio = (this.paginaVentas() - 1) * this.registrosVentas();
    return this.ventas().slice(inicio, inicio + this.registrosVentas());
  });
  protected desdeVenta = computed(() => {
    if (this.totalVentas() === 0) return 0;
    return (this.paginaVentas() - 1) * this.registrosVentas() + 1;
  });
  protected hastaVenta = computed(() =>
    Math.min(this.paginaVentas() * this.registrosVentas(), this.totalVentas())
  );
  protected paginasVisiblesVentas = computed(() =>
    this.calcularPaginasVisibles(this.paginaVentas(), this.totalPaginasVentas())
  );

  protected registrosMermas = signal(10);
  protected paginaMermas = signal(1);
  protected totalMermas = computed(() => this.mermas().length);
  protected totalPaginasMermas = computed(() =>
    Math.max(1, Math.ceil(this.totalMermas() / this.registrosMermas()))
  );
  protected mermasPaginadas = computed(() => {
    const inicio = (this.paginaMermas() - 1) * this.registrosMermas();
    return this.mermas().slice(inicio, inicio + this.registrosMermas());
  });
  protected desdeMerma = computed(() => {
    if (this.totalMermas() === 0) return 0;
    return (this.paginaMermas() - 1) * this.registrosMermas() + 1;
  });
  protected hastaMerma = computed(() =>
    Math.min(this.paginaMermas() * this.registrosMermas(), this.totalMermas())
  );
  protected paginasVisiblesMermas = computed(() =>
    this.calcularPaginasVisibles(this.paginaMermas(), this.totalPaginasMermas())
  );

  constructor() {
    this.cargar();
  }

  protected cargar(): void {
    this.reporteService.obtenerResumen().subscribe({
      next: (r) => this.resumen.set(r),
      error: () => this.resumen.set(null),
    });
    this.ventaService.listar().subscribe({
      next: (lista) => {
        this.ventas.set(lista);
        if (this.paginaVentas() > this.totalPaginasVentas()) {
          this.paginaVentas.set(this.totalPaginasVentas());
        }
      },
      error: () => this.ventas.set([]),
    });
    this.inventarioService.listarKardex().subscribe({
      next: (lista) => {
        this.mermas.set(
          lista.filter((m) => m.tipo === 'BAJA_VENCIMIENTO' || m.tipo === 'BAJA_DANO')
        );
        if (this.paginaMermas() > this.totalPaginasMermas()) {
          this.paginaMermas.set(this.totalPaginasMermas());
        }
      },
      error: () => this.mermas.set([]),
    });
  }

  protected alCambiarTamanoVentas(evento: Event): void {
    const valor = Number((evento.target as HTMLSelectElement).value);
    this.registrosVentas.set(valor > 0 ? valor : 10);
    this.paginaVentas.set(1);
  }

  protected irAPaginaVentas(pagina: number): void {
    if (pagina < 1 || pagina > this.totalPaginasVentas()) return;
    this.paginaVentas.set(pagina);
  }

  protected alCambiarTamanoMermas(evento: Event): void {
    const valor = Number((evento.target as HTMLSelectElement).value);
    this.registrosMermas.set(valor > 0 ? valor : 10);
    this.paginaMermas.set(1);
  }

  protected irAPaginaMermas(pagina: number): void {
    if (pagina < 1 || pagina > this.totalPaginasMermas()) return;
    this.paginaMermas.set(pagina);
  }

  private calcularPaginasVisibles(actual: number, total: number): number[] {
    const maxBotones = 5;
    let inicio = Math.max(1, actual - Math.floor(maxBotones / 2));
    let fin = Math.min(total, inicio + maxBotones - 1);
    if (fin - inicio + 1 < maxBotones) {
      inicio = Math.max(1, fin - maxBotones + 1);
    }
    const paginas: number[] = [];
    for (let i = inicio; i <= fin; i++) {
      paginas.push(i);
    }
    return paginas;
  }

  protected exportarExcel(): void {
    const filasVentas = this.ventas().map((v) => [
      v.numeroComprobante,
      formatearFechaHora(v.fechaHora),
      v.cliente,
      v.metodoPago === 'EFECTIVO'
        ? 'Efectivo'
        : v.metodoPago === 'TARJETA'
          ? 'Tarjeta'
          : 'Pago con QR',
      v.subtotal.toFixed(2),
      v.igv.toFixed(2),
      v.total.toFixed(2),
      v.estado === 'COMPLETADA' ? 'Completada' : 'Devuelta',
      v.usuarioResponsable,
      v.motivoDevolucion ?? '',
    ]);

    const filasBajas = this.mermas().map((m) => [
      formatearFechaHora(m.fechaHora),
      m.tipo === 'BAJA_VENCIMIENTO' ? 'Baja por vencimiento' : 'Baja por daño',
      m.producto.codigo,
      m.producto.nombre,
      m.lote ? m.lote.codigoLote : '-',
      Math.abs(m.cantidad),
      m.usuarioResponsable,
      m.observacion ?? '',
    ]);

    exportarHojasExcel('sigev_ventas_y_bajas', [
      {
        nombreHoja: 'Detalle de ventas',
        titulo: 'Detalle de ventas',
        columnas: [
          'Comprobante',
          'Fecha / Hora',
          'Cliente',
          'Método Pago',
          'Subtotal (S/)',
          'IGV (S/)',
          'Total (S/)',
          'Estado',
          'Usuario',
          'Motivo Devolución',
        ],
        filas: filasVentas,
      },
      {
        nombreHoja: 'Bajas y mermas',
        titulo: 'Bajas y mermas registradas',
        columnas: [
          'Fecha / Hora',
          'Tipo',
          'Código Producto',
          'Producto',
          'Lote',
          'Unidades',
          'Usuario',
          'Observación',
        ],
        filas: filasBajas,
      },
    ]);
  }

  protected exportarPdf(): void {
    const r = this.resumen();
    if (!r) {
      return;
    }

    const ventana = window.open('', '_blank', 'width=980,height=840');
    if (!ventana) {
      window.print();
      return;
    }

    const ahora = new Date();
    const fechaEmision =
      String(ahora.getDate()).padStart(2, '0') +
      '/' +
      String(ahora.getMonth() + 1).padStart(2, '0') +
      '/' +
      ahora.getFullYear() +
      ' ' +
      String(ahora.getHours()).padStart(2, '0') +
      ':' +
      String(ahora.getMinutes()).padStart(2, '0');

    const baseVentas = r.totalVentas > 0 ? r.totalVentas : 1;
    const margenBruto = r.totalVentas > 0 ? (r.gananciaBruta / r.totalVentas) * 100 : 0;
    const margenNeto = r.totalVentas > 0 ? (r.gananciaNeta / r.totalVentas) * 100 : 0;

    const pctCosto = Math.min(100, Math.max(0, (r.costoVentas / baseVentas) * 100));
    const pctBruta = Math.min(100, Math.max(0, (r.gananciaBruta / baseVentas) * 100));
    const pctMermas = Math.min(100, Math.max(0, (r.costoTotalMermas / baseVentas) * 100));
    const pctNeta = Math.min(100, Math.max(0, (r.gananciaNeta / baseVentas) * 100));

    let totalEfectivo = 0;
    let totalTarjeta = 0;
    let totalQr = 0;
    for (const v of this.ventas()) {
      if (v.estado !== 'COMPLETADA') continue;
      if (v.metodoPago === 'EFECTIVO') totalEfectivo += v.total;
      else if (v.metodoPago === 'TARJETA') totalTarjeta += v.total;
      else totalQr += v.total;
    }
    const sumaPagos = totalEfectivo + totalTarjeta + totalQr;
    const pctEfectivo = sumaPagos > 0 ? (totalEfectivo / sumaPagos) * 100 : 0;
    const pctTarjeta = sumaPagos > 0 ? (totalTarjeta / sumaPagos) * 100 : 0;
    const pctQr = sumaPagos > 0 ? (totalQr / sumaPagos) * 100 : 0;

    const totalUnidades = r.unidadesDisponibles + r.unidadesVencidas;
    const pctVigente = totalUnidades > 0 ? (r.unidadesDisponibles / totalUnidades) * 100 : 100;
    const pctVencido = totalUnidades > 0 ? (r.unidadesVencidas / totalUnidades) * 100 : 0;

    let filasVentas = '';
    for (const v of this.ventas()) {
      const pago =
        v.metodoPago === 'EFECTIVO'
          ? 'Efectivo'
          : v.metodoPago === 'TARJETA'
            ? 'Tarjeta'
            : 'Pago con QR';
      const pill =
        v.estado === 'COMPLETADA'
          ? '<span class="pill pill-ok">Completada</span>'
          : '<span class="pill pill-no">Devuelta</span>';
      filasVentas += `
        <tr>
          <td><span class="chip">${v.numeroComprobante}</span></td>
          <td class="muted">${formatearFechaHora(v.fechaHora)}</td>
          <td class="bold">${v.cliente}</td>
          <td class="center">${pago}</td>
          <td class="center bold num">S/ ${v.total.toFixed(2)}</td>
          <td class="center">${pill}</td>
        </tr>`;
    }
    if (!filasVentas) {
      filasVentas = '<tr><td colspan="6" class="center muted">Sin ventas registradas</td></tr>';
    }

    let filasMermas = '';
    for (const m of this.mermas()) {
      const motivo =
        m.tipo === 'BAJA_VENCIMIENTO'
          ? '<span class="pill pill-no">Vencimiento</span>'
          : '<span class="pill pill-warn">Daño</span>';
      filasMermas += `
        <tr>
          <td class="muted">${formatearFecha(m.fechaHora)}</td>
          <td class="center">${motivo}</td>
          <td class="bold">${m.producto.nombre}</td>
          <td class="center bold num">${-m.cantidad} u.</td>
          <td class="center bold danger num">S/ ${m.costoTotal.toFixed(2)}</td>
        </tr>`;
    }
    if (!filasMermas) {
      filasMermas = '<tr><td colspan="5" class="center muted">Sin bajas registradas</td></tr>';
    }

    const html = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <title>Reporte Gerencial SIGEV</title>
  <style>
    @page { size: A4; margin: 12mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body {
      margin: 0;
      font-family: 'Segoe UI', Arial, sans-serif;
      color: #0f172a;
      background: #f1f5f9;
      font-size: 11px;
      line-height: 1.4;
    }
    .hoja {
      max-width: 820px;
      margin: 14px auto;
      background: #ffffff;
      border-radius: 14px;
      overflow: hidden;
      box-shadow: 0 10px 30px rgba(15, 23, 42, 0.08);
    }
    .barra-accion {
      max-width: 820px;
      margin: 14px auto 0;
      display: flex;
      justify-content: flex-end;
      gap: 8px;
    }
    .btn-imp {
      background: #0f766e;
      color: #fff;
      border: 0;
      border-radius: 8px;
      padding: 8px 16px;
      font-weight: 600;
      cursor: pointer;
      font-size: 12px;
    }
    .hero {
      background: linear-gradient(135deg, #0f766e 0%, #115e59 55%, #0f172a 100%);
      color: #ffffff;
      padding: 22px 26px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
    }
    .etiqueta-hero {
      display: inline-block;
      background: rgba(255, 255, 255, 0.16);
      border: 1px solid rgba(255, 255, 255, 0.25);
      padding: 3px 10px;
      border-radius: 999px;
      font-size: 9.5px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      margin-bottom: 6px;
    }
    .hero h1 {
      margin: 0;
      font-size: 20px;
      font-weight: 800;
      letter-spacing: -0.01em;
    }
    .hero-sub {
      margin-top: 4px;
      font-size: 11px;
      color: #ccfbf1;
    }
    .hero-meta {
      text-align: right;
      background: rgba(15, 23, 42, 0.35);
      border: 1px solid rgba(255, 255, 255, 0.15);
      padding: 10px 14px;
      border-radius: 10px;
      white-space: nowrap;
    }
    .hero-meta .label { font-size: 9px; text-transform: uppercase; letter-spacing: 0.06em; color: #99f6e4; }
    .hero-meta .val { font-size: 12px; font-weight: 700; margin-top: 2px; }
    .contenido { padding: 20px 24px 24px; }
    .seccion-titulo {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 11px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #0f766e;
      margin: 0 0 12px;
    }
    .seccion-titulo::after {
      content: '';
      flex: 1;
      height: 1px;
      background: #e2e8f0;
    }
    .grid-kpi {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 10px;
      margin-bottom: 18px;
    }
    .kpi {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-top: 3px solid #0f766e;
      border-radius: 10px;
      padding: 11px 13px;
    }
    .kpi.info { border-top-color: #0284c7; }
    .kpi.warn { border-top-color: #d97706; }
    .kpi.danger { border-top-color: #dc2626; }
    .kpi-label {
      font-size: 9.5px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: #64748b;
    }
    .kpi-val {
      font-size: 18px;
      font-weight: 800;
      margin: 4px 0 2px;
      font-variant-numeric: tabular-nums;
      color: #0f172a;
    }
    .kpi-val.ok { color: #0f766e; }
    .kpi-val.danger { color: #dc2626; }
    .kpi-sub { font-size: 9.5px; color: #64748b; }
    .grid-graficos {
      display: grid;
      grid-template-columns: 1.15fr 1fr;
      gap: 12px;
      margin-bottom: 20px;
    }
    .panel {
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 13px 15px;
      background: #ffffff;
    }
    .panel-titulo {
      font-size: 11px;
      font-weight: 700;
      color: #0f172a;
      margin: 0 0 10px;
    }
    .fila-barra { margin-bottom: 8px; }
    .fila-barra:last-child { margin-bottom: 0; }
    .barra-top {
      display: flex;
      justify-content: space-between;
      font-size: 10px;
      margin-bottom: 3px;
    }
    .pista {
      height: 8px;
      background: #f1f5f9;
      border-radius: 999px;
      overflow: hidden;
    }
    .relleno { height: 100%; border-radius: 999px; }
    .c-teal { background: #0f766e; }
    .c-blue { background: #0284c7; }
    .c-slate { background: #475569; }
    .c-amber { background: #d97706; }
    .c-red { background: #dc2626; }
    .c-green { background: #16a34a; }
    .barra-apilada {
      display: flex;
      height: 12px;
      border-radius: 999px;
      overflow: hidden;
      background: #f1f5f9;
      margin-bottom: 10px;
    }
    .leyenda {
      display: grid;
      grid-template-columns: 1fr 1fr 1fr;
      gap: 6px;
      margin-bottom: 12px;
    }
    .leyenda-item {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 6px 8px;
    }
    .punto {
      display: inline-block;
      width: 7px;
      height: 7px;
      border-radius: 50%;
      margin-right: 4px;
    }
    .bloque-tabla { margin-bottom: 18px; page-break-inside: auto; }
    table {
      width: 100%;
      border-collapse: collapse;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      overflow: hidden;
    }
    thead th {
      background: #f8fafc;
      color: #64748b;
      font-size: 9px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      padding: 7px 8px;
      border-bottom: 1px solid #e2e8f0;
      text-align: left;
    }
    tbody td {
      padding: 6px 8px;
      border-bottom: 1px solid #f1f5f9;
      font-size: 10px;
    }
    tbody tr:last-child td { border-bottom: 0; }
    .center { text-align: center; }
    .bold { font-weight: 700; }
    .muted { color: #64748b; }
    .danger { color: #dc2626; }
    .num { font-variant-numeric: tabular-nums; white-space: nowrap; }
    .chip {
      display: inline-block;
      background: #f1f5f9;
      border: 1px solid #e2e8f0;
      border-radius: 4px;
      padding: 1px 6px;
      font-weight: 700;
      font-size: 9.5px;
      color: #334155;
    }
    .pill {
      display: inline-block;
      padding: 2px 7px;
      border-radius: 999px;
      font-size: 9px;
      font-weight: 700;
    }
    .pill-ok { background: #dcfce7; color: #166534; }
    .pill-warn { background: #fef3c7; color: #92400e; }
    .pill-no { background: #fee2e2; color: #991b1b; }
    .pie {
      border-top: 1px solid #e2e8f0;
      padding: 10px 24px;
      background: #f8fafc;
      display: flex;
      justify-content: space-between;
      font-size: 9.5px;
      color: #64748b;
    }
    @media print {
      body { background: #ffffff; }
      .barra-accion { display: none; }
      .hoja { margin: 0; box-shadow: none; border-radius: 0; max-width: none; }
    }
  </style>
</head>
<body>
  <div class="barra-accion">
    <button type="button" class="btn-imp" onclick="window.print()">Guardar como PDF / Imprimir</button>
  </div>

  <div class="hoja">
    <div class="hero">
      <div>
        <div class="etiqueta-hero">SIGEV · Reporte Gerencial</div>
        <h1>Informe Financiero y de Mermas</h1>
        <div class="hero-sub">Comercial La Central · Resumen consolidado de ventas, rentabilidad e inventario FEFO</div>
      </div>
      <div class="hero-meta">
        <div class="label">Emitido el</div>
        <div class="val">${fechaEmision}</div>
      </div>
    </div>

    <div class="contenido">
      <div class="seccion-titulo">Indicadores Clave de Desempeño</div>
      <div class="grid-kpi">
        <div class="kpi info">
          <div class="kpi-label">Ventas consolidadas</div>
          <div class="kpi-val">S/ ${r.totalVentas.toFixed(2)}</div>
          <div class="kpi-sub">${r.cantidadVentas} comprobante(s) completado(s)</div>
        </div>
        <div class="kpi">
          <div class="kpi-label">Ganancia bruta</div>
          <div class="kpi-val ${r.gananciaBruta >= 0 ? 'ok' : 'danger'}">S/ ${r.gananciaBruta.toFixed(2)}</div>
          <div class="kpi-sub">Margen ${margenBruto.toFixed(1)}% · Costo S/ ${r.costoVentas.toFixed(2)}</div>
        </div>
        <div class="kpi">
          <div class="kpi-label">Ganancia neta</div>
          <div class="kpi-val ${r.gananciaNeta >= 0 ? 'ok' : 'danger'}">S/ ${r.gananciaNeta.toFixed(2)}</div>
          <div class="kpi-sub">Margen neto ${margenNeto.toFixed(1)}% (desc. mermas)</div>
        </div>
        <div class="kpi info">
          <div class="kpi-label">Inventario valorizado</div>
          <div class="kpi-val">S/ ${r.valorInventario.toFixed(2)}</div>
          <div class="kpi-sub">${r.unidadesDisponibles} unidad(es) vigente(s)</div>
        </div>
        <div class="kpi danger">
          <div class="kpi-label">Costo expuesto (vencidos)</div>
          <div class="kpi-val danger">S/ ${r.costoExpuestoVencidos.toFixed(2)}</div>
          <div class="kpi-sub">${r.unidadesVencidas} unidad(es) vencida(s)</div>
        </div>
        <div class="kpi warn">
          <div class="kpi-label">Mermas formalizadas</div>
          <div class="kpi-val">S/ ${r.costoTotalMermas.toFixed(2)}</div>
          <div class="kpi-sub">${this.mermas().length} baja(s) por caducidad o daño</div>
        </div>
      </div>

      <div class="seccion-titulo">Análisis Visual</div>
      <div class="grid-graficos">
        <div class="panel">
          <div class="panel-titulo">Estructura financiera sobre ventas</div>
          <div class="fila-barra">
            <div class="barra-top"><span>Ventas consolidadas</span><strong class="num">S/ ${r.totalVentas.toFixed(2)} (100%)</strong></div>
            <div class="pista"><div class="relleno c-blue" style="width: 100%"></div></div>
          </div>
          <div class="fila-barra">
            <div class="barra-top"><span>Costo de compra al proveedor</span><strong class="num">S/ ${r.costoVentas.toFixed(2)} (${pctCosto.toFixed(1)}%)</strong></div>
            <div class="pista"><div class="relleno c-slate" style="width: ${pctCosto.toFixed(1)}%"></div></div>
          </div>
          <div class="fila-barra">
            <div class="barra-top"><span>Ganancia bruta</span><strong class="num">S/ ${r.gananciaBruta.toFixed(2)} (${pctBruta.toFixed(1)}%)</strong></div>
            <div class="pista"><div class="relleno c-teal" style="width: ${pctBruta.toFixed(1)}%"></div></div>
          </div>
          <div class="fila-barra">
            <div class="barra-top"><span>Mermas formalizadas</span><strong class="num">S/ ${r.costoTotalMermas.toFixed(2)} (${pctMermas.toFixed(1)}%)</strong></div>
            <div class="pista"><div class="relleno c-amber" style="width: ${pctMermas.toFixed(1)}%"></div></div>
          </div>
          <div class="fila-barra">
            <div class="barra-top"><span>Ganancia neta</span><strong class="num">S/ ${r.gananciaNeta.toFixed(2)} (${pctNeta.toFixed(1)}%)</strong></div>
            <div class="pista"><div class="relleno c-green" style="width: ${pctNeta.toFixed(1)}%"></div></div>
          </div>
        </div>

        <div class="panel">
          <div class="panel-titulo">Ventas por método de pago</div>
          <div class="barra-apilada">
            <div class="c-teal" style="width: ${pctEfectivo.toFixed(1)}%"></div>
            <div class="c-blue" style="width: ${pctTarjeta.toFixed(1)}%"></div>
            <div class="c-slate" style="width: ${pctQr.toFixed(1)}%"></div>
          </div>
          <div class="leyenda">
            <div class="leyenda-item">
              <div class="muted" style="font-size:9px"><span class="punto c-teal"></span>Efectivo</div>
              <div class="bold num">S/ ${totalEfectivo.toFixed(2)}</div>
              <div class="muted" style="font-size:9px">${pctEfectivo.toFixed(1)}%</div>
            </div>
            <div class="leyenda-item">
              <div class="muted" style="font-size:9px"><span class="punto c-blue"></span>Tarjeta</div>
              <div class="bold num">S/ ${totalTarjeta.toFixed(2)}</div>
              <div class="muted" style="font-size:9px">${pctTarjeta.toFixed(1)}%</div>
            </div>
            <div class="leyenda-item">
              <div class="muted" style="font-size:9px"><span class="punto c-slate"></span>Pago QR</div>
              <div class="bold num">S/ ${totalQr.toFixed(2)}</div>
              <div class="muted" style="font-size:9px">${pctQr.toFixed(1)}%</div>
            </div>
          </div>

          <div class="panel-titulo" style="margin-top: 6px">Salud del inventario (${totalUnidades} u.)</div>
          <div class="barra-apilada" style="margin-bottom: 6px">
            <div class="c-green" style="width: ${pctVigente.toFixed(1)}%"></div>
            <div class="c-red" style="width: ${pctVencido.toFixed(1)}%"></div>
          </div>
          <div class="barra-top">
            <span><span class="punto c-green"></span>Vigente: <strong>${r.unidadesDisponibles} u.</strong> (${pctVigente.toFixed(1)}%)</span>
            <span><span class="punto c-red"></span>Vencido: <strong>${r.unidadesVencidas} u.</strong> (${pctVencido.toFixed(1)}%)</span>
          </div>
        </div>
      </div>

      <div class="bloque-tabla">
        <div class="seccion-titulo">Detalle de Ventas (${this.ventas().length})</div>
        <table>
          <thead>
            <tr>
              <th>Comprobante</th>
              <th>Fecha / Hora</th>
              <th>Cliente</th>
              <th class="center">Pago</th>
              <th class="center">Total (S/)</th>
              <th class="center">Estado</th>
            </tr>
          </thead>
          <tbody>${filasVentas}</tbody>
        </table>
      </div>

      <div class="bloque-tabla">
        <div class="seccion-titulo">Bajas y Mermas Registradas (${this.mermas().length})</div>
        <table>
          <thead>
            <tr>
              <th>Fecha</th>
              <th class="center">Motivo</th>
              <th>Producto</th>
              <th class="center">Unidades</th>
              <th class="center">Costo (S/)</th>
            </tr>
          </thead>
          <tbody>${filasMermas}</tbody>
        </table>
      </div>
    </div>

    <div class="pie">
      <span>SIGEV · Sistema Web Distribuido para la Gestión de Inventarios y Control de Vencimiento</span>
      <span>Generado el ${fechaEmision}</span>
    </div>
  </div>

  <script>
    window.onload = function () {
      window.print();
    };
  </script>
</body>
</html>`;

    ventana.document.open();
    ventana.document.write(html);
    ventana.document.close();
  }
}
