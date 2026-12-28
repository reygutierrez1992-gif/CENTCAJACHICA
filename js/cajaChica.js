/* ==================== LÓGICA MÓDULO CAJA CHICA ==================== */
const STORAGE_KEY = 'caja_chica_web_v4';

const DEFAULT_STATE = {
  nroCaja: '6',
  periodo: 'Noviembre - Diciembre / 2026',
  usarFechaHoy: true,
  fechaActaCustom: '',
  ciudadActa: 'San Miguel de Tucumán',
  responsable: 'Felipe Agustin Cruz',
  auditoria: 'Auditoria Regional Tucumán',
  ocultarAuditoria: false,
  leyendaAnio: '“2026 – AÑO DE LA GRANDEZA ARGENTINA”',
  montoAsignado: 300000,
  topeActa: 3000,
  filas: [
    { foja: '', nroComp: '', fecha: '', detalle: '', importe: '' }
  ]
};

let state = cargarEstado();

function filaVacia() {
  return { foja: '', nroComp: '', fecha: '', detalle: '', importe: '' };
}

function filaTieneDatos(f) {
  return (
    String(f.foja || '').trim() !== '' ||
    String(f.nroComp || '').trim() !== '' ||
    String(f.fecha || '').trim() !== '' ||
    String(f.detalle || '').trim() !== '' ||
    (f.importe !== '' && f.importe !== null && f.importe !== undefined)
  );
}

function asegurarFilaVaciaAlFinal() {
  if (!Array.isArray(state.filas) || state.filas.length === 0) {
    state.filas = [filaVacia()];
    return;
  }
  if (filaTieneDatos(state.filas[state.filas.length - 1])) {
    state.filas.push(filaVacia());
  }
}

function cargarEstado() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('caja_chica_web_v3');
    if (raw) {
      return Object.assign(JSON.parse(JSON.stringify(DEFAULT_STATE)), JSON.parse(raw));
    }
  } catch (e) {}
  return JSON.parse(JSON.stringify(DEFAULT_STATE));
}

function guardarEstado() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {}
}

function formatearDetalle(texto) {
  if (!texto) return '';
  let limpio = texto.trim();
  limpio = limpio.charAt(0).toUpperCase() + limpio.slice(1);
  if (!limpio.endsWith('.')) limpio += '.';
  return limpio;
}

function entraEnActa(fila, tope) {
  const detalle = String(fila.detalle || '').trim().toLowerCase();
  const importe = parsearImporte(fila.importe);
  return !detalle.includes('movilidad') && !isNaN(importe) && importe >= tope;
}

function sincronizarInputsConfig() {
  document.getElementById('nroCaja').value = state.nroCaja || '';
  document.getElementById('periodo').value = state.periodo || '';
  document.getElementById('usarFechaHoy').checked = state.usarFechaHoy !== false;
  const inputFecha = document.getElementById('fechaActa');
  if (state.usarFechaHoy !== false) {
    inputFecha.value = obtenerHoyISO();
    inputFecha.disabled = true;
  } else {
    inputFecha.value = state.fechaActaCustom || obtenerHoyISO();
    inputFecha.disabled = false;
  }
  document.getElementById('ciudadActa').value = state.ciudadActa || 'San Miguel de Tucumán';
  document.getElementById('responsable').value = state.responsable || '';
  document.getElementById('auditoria').value = state.auditoria !== undefined ? state.auditoria : 'Auditoria Regional Tucumán';
  document.getElementById('ocultarAuditoria').checked = !!state.ocultarAuditoria;
  document.getElementById('auditoria').disabled = !!state.ocultarAuditoria;
  document.getElementById('montoAsignado').value = state.montoAsignado ?? 300000;
  document.getElementById('topeActa').value = state.topeActa ?? 3000;
  const inputLeyenda = document.getElementById('leyendaAnio');
  if (inputLeyenda) {
    inputLeyenda.value = state.leyendaAnio || DEFAULT_STATE.leyendaAnio;
  }
  actualizarLeyendaImpresion();
  actualizarSubtituloApp();
}

function alternarPanelLeyenda() {
  const panel = document.getElementById('panelLeyendaAnio');
  const btn = document.getElementById('btnToggleLeyenda');
  if (!panel) return;
  const visible = panel.style.display !== 'none';
  panel.style.display = visible ? 'none' : 'block';
  if (btn) {
    btn.textContent = visible ? '⚙ Editar leyenda oficial del año' : '⚙ Ocultar leyenda oficial del año';
  }
}

function restaurarLeyendaDefault() {
  state.leyendaAnio = DEFAULT_STATE.leyendaAnio;
  const inputLeyenda = document.getElementById('leyendaAnio');
  if (inputLeyenda) inputLeyenda.value = state.leyendaAnio;
  guardarEstado();
  actualizarLeyendaImpresion();
}

function actualizarLeyendaImpresion() {
  const texto = String(state.leyendaAnio || DEFAULT_STATE.leyendaAnio).trim();
  document.querySelectorAll('.inst-year').forEach(el => {
    el.textContent = texto;
  });
}

function actualizarSubtituloApp() {
  const el = document.getElementById('subtituloApp');
  if (state.ocultarAuditoria || !String(state.auditoria || '').trim()) {
    el.textContent = 'Todos los datos se guardan solo en tu navegador.';
  } else {
    el.textContent = `${state.auditoria.trim()} — Todos los datos se guardan solo en tu navegador.`;
  }
}

function alternarFechaHoy() {
  const checked = document.getElementById('usarFechaHoy').checked;
  const inputFecha = document.getElementById('fechaActa');
  state.usarFechaHoy = checked;
  if (checked) {
    inputFecha.value = obtenerHoyISO();
    inputFecha.disabled = true;
  } else {
    inputFecha.value = state.fechaActaCustom || obtenerHoyISO();
    inputFecha.disabled = false;
  }
  guardarEstado();
}

function leerConfigDesdeDOM() {
  state.nroCaja = document.getElementById('nroCaja').value.trim();
  state.periodo = document.getElementById('periodo').value.trim();
  state.usarFechaHoy = document.getElementById('usarFechaHoy').checked;
  if (!state.usarFechaHoy) {
    state.fechaActaCustom = document.getElementById('fechaActa').value;
  }
  state.ciudadActa = document.getElementById('ciudadActa').value.trim();
  state.responsable = document.getElementById('responsable').value.trim();
  state.ocultarAuditoria = document.getElementById('ocultarAuditoria').checked;
  document.getElementById('auditoria').disabled = state.ocultarAuditoria;
  if (!state.ocultarAuditoria) {
    state.auditoria = document.getElementById('auditoria').value.trim();
  }
  state.montoAsignado = parsearImporte(document.getElementById('montoAsignado').value) || 0;
  const topeRaw = parsearImporte(document.getElementById('topeActa').value);
  state.topeActa = !isNaN(topeRaw) && topeRaw >= 0 ? topeRaw : 3000;
  const inputLeyenda = document.getElementById('leyendaAnio');
  if (inputLeyenda) {
    const val = inputLeyenda.value.trim();
    state.leyendaAnio = val || DEFAULT_STATE.leyendaAnio;
  }
  actualizarLeyendaImpresion();
  actualizarSubtituloApp();
}

function crearElementoFila(fila, i) {
  const enActa = entraEnActa(fila, state.topeActa);
  const tr = document.createElement('tr');
  tr.innerHTML = `
    <td><input type="text" value="${escapeAttr(fila.foja)}" oninput="actualizarFila(${i}, 'foja', this.value)"></td>
    <td><input type="text" value="${escapeAttr(fila.nroComp)}" oninput="actualizarFila(${i}, 'nroComp', this.value)"></td>
    <td><input type="date" value="${escapeAttr(fila.fecha)}" oninput="actualizarFila(${i}, 'fecha', this.value)"></td>
    <td><input type="text" value="${escapeAttr(fila.detalle)}" oninput="actualizarFila(${i}, 'detalle', this.value)"></td>
    <td><input type="number" step="0.01" value="${fila.importe === '' ? '' : fila.importe}" oninput="actualizarFila(${i}, 'importe', this.value)"></td>
    <td style="text-align:center;">${enActa ? '<span class="badge-acta">Sí (≥ tope)</span>' : '—'}</td>
    <td style="text-align:center;"><button class="btn-secondary btn-small" onclick="eliminarFila(${i})">✕</button></td>
  `;
  return tr;
}

function renderTabla() {
  asegurarFilaVaciaAlFinal();
  const tbody = document.getElementById('tbodyGastos');
  tbody.innerHTML = '';
  state.filas.forEach((fila, i) => tbody.appendChild(crearElementoFila(fila, i)));
  actualizarResumen();
}

function actualizarBadgesActa() {
  const rows = document.getElementById('tbodyGastos').rows;
  for (let i = 0; i < state.filas.length; i++) {
    if (rows[i]) {
      const enActa = entraEnActa(state.filas[i], state.topeActa);
      rows[i].cells[5].innerHTML = enActa ? '<span class="badge-acta">Sí (≥ tope)</span>' : '—';
    }
  }
}

function actualizarFila(index, campo, valor) {
  state.filas[index][campo] = campo === 'importe' ? (valor === '' ? '' : parsearImporte(valor)) : valor;

  const tbody = document.getElementById('tbodyGastos');
  if (tbody.rows[index]) {
    const enActa = entraEnActa(state.filas[index], state.topeActa);
    tbody.rows[index].cells[5].innerHTML = enActa ? '<span class="badge-acta">Sí (≥ tope)</span>' : '—';
  }

  if (index === state.filas.length - 1 && filaTieneDatos(state.filas[index])) {
    const nueva = filaVacia();
    state.filas.push(nueva);
    tbody.appendChild(crearElementoFila(nueva, state.filas.length - 1));
  }

  guardarEstado();
  actualizarResumen();
}

function eliminarFila(index) {
  state.filas.splice(index, 1);
  asegurarFilaVaciaAlFinal();
  guardarEstado();
  renderTabla();
}

function ordenarPorFecha() {
  const conDatos = state.filas.filter(filaTieneDatos);
  conDatos.sort((a, b) => {
    if (!a.fecha && !b.fecha) return 0;
    if (!a.fecha) return 1;
    if (!b.fecha) return -1;
    return a.fecha.localeCompare(b.fecha);
  });
  state.filas = conDatos;
  asegurarFilaVaciaAlFinal();
  guardarEstado();
  renderTabla();
}

function nuevaCajaChica() {
  if (!confirm('¿Estás seguro de que querés borrar todos los gastos cargados para empezar una nueva Caja Chica?')) return;
  state.filas = [filaVacia()];
  state.nroCaja = '';
  guardarEstado();
  sincronizarInputsConfig();
  renderTabla();
}

function guardarYRecalcular() {
  leerConfigDesdeDOM();
  guardarEstado();
  actualizarBadgesActa();
  actualizarResumen();
}

function calcularTotales() {
  const totalGastado = state.filas.reduce((acc, f) => {
    const n = parsearImporte(f.importe);
    return acc + (isNaN(n) ? 0 : n);
  }, 0);
  const saldo = state.montoAsignado - totalGastado;
  const comprobantesActa = state.filas.filter(f => entraEnActa(f, state.topeActa));
  return { totalGastado, saldo, comprobantesActa };
}

function actualizarResumen() {
  const { totalGastado, saldo, comprobantesActa } = calcularTotales();
  document.getElementById('statTotal').textContent = formatearMonedaAR(totalGastado);
  const elSaldo = document.getElementById('statSaldo');
  elSaldo.textContent = formatearMonedaAR(saldo);
  elSaldo.classList.toggle('negative', saldo < 0);
  document.getElementById('statAsignado').textContent = formatearMonedaAR(state.montoAsignado);
  document.getElementById('statActaCount').textContent = comprobantesActa.length;
}

function prepararVistaImpresion() {
  const { totalGastado, saldo, comprobantesActa } = calcularTotales();
  const periodoRaw = state.periodo || '';
  const periodoMinuscula = periodoRaw.toLowerCase().replace(/\//g, ' ').replace(/\s+/g, ' ').trim();
  const totalFmtAR = formatearMonedaAR(totalGastado);
  const fechaISO = state.usarFechaHoy !== false ? obtenerHoyISO() : (state.fechaActaCustom || obtenerHoyISO());
  const fechaLarga = formatearFechaLarga(fechaISO);
  const ciudadTexto = state.ciudadActa || 'San Miguel de Tucumán';
  const mostrarAuditoria = !state.ocultarAuditoria && String(state.auditoria || '').trim() !== '';
  const auditoriaTexto = mostrarAuditoria ? state.auditoria.trim() : '';

  actualizarLeyendaImpresion();

  // Carátula
  const pCarAud = document.getElementById('pCaratulaAuditoria');
  pCarAud.textContent = auditoriaTexto.toUpperCase();
  pCarAud.style.display = mostrarAuditoria ? 'block' : 'none';
  document.getElementById('pCaratulaPeriodo').textContent = periodoRaw;
  document.getElementById('pCaratulaTotal').textContent = 'Importe rendido ' + totalFmtAR;

  // Nota
  document.getElementById('pNotaParrafo1').innerHTML = mostrarAuditoria
    ? `De acuerdo con las instrucciones recibidas, procedo a efectuar la rendición de gastos efectuados durante los meses de <strong>${escapeHtml(periodoMinuscula)}</strong> para atender el funcionamiento de esta Auditoría Regional.`
    : `De acuerdo con las instrucciones recibidas, procedo a efectuar la rendición de gastos efectuados durante los meses de <strong>${escapeHtml(periodoMinuscula)}</strong> para atender el funcionamiento.`;
  document.getElementById('pNotaTotal').textContent = totalFmtAR;
  const pNotaAudCenter = document.getElementById('pNotaAuditoriaCenter');
  pNotaAudCenter.textContent = auditoriaTexto.toUpperCase();
  pNotaAudCenter.style.display = mostrarAuditoria ? 'block' : 'none';
  document.getElementById('pNotaResponsable').textContent = state.responsable || '';
  const pNotaFirmaAud = document.getElementById('pNotaFirmaAuditoria');
  pNotaFirmaAud.textContent = auditoriaTexto;
  pNotaFirmaAud.style.display = mostrarAuditoria ? 'block' : 'none';

  // Acta
  document.getElementById('pActaFecha').textContent = (ciudadTexto ? ciudadTexto + ', ' : '') + fechaLarga + '.-';
  const numeros = comprobantesActa
    .map(c => String(c.nroComp || '').trim())
    .filter(n => n !== '');
  const textoNumeros =
    numeros.length === 0 ? 's/n' :
    numeros.length === 1 ? numeros[0] :
    numeros.slice(0, -1).join(', ') + ' y ' + numeros[numeros.length - 1];

  const deLaCajaTexto = mostrarAuditoria ? ` de la caja ${auditoriaTexto}` : '';
  document.getElementById('pActaIntro').textContent =
    `En virtud a lo dispuesto en el Art. 3° de la Resolución N° 827 del Rectorado de la UTN, dejamos expresa constancia que los comprobantes N°: ${textoNumeros}${deLaCajaTexto}. El Monto de los mismos se debe a gasto para el pago de:`;

  const listaEl = document.getElementById('pActaLista');
  if (comprobantesActa.length === 0) {
    listaEl.innerHTML = '<p>No se registran comprobantes que alcancen o superen el tope.</p>';
  } else {
    listaEl.innerHTML = comprobantesActa
      .map(c => {
        const nro = String(c.nroComp || '').trim();
        const prefijo = nro ? `Comprobante n°${escapeHtml(nro)}: ` : 'Comprobante s/n: ';
        return `<p>${prefijo}${escapeHtml(formatearDetalle(c.detalle))}</p>`;
      })
      .join('');
  }
  document.getElementById('pActaResponsable').textContent = state.responsable || '';
  const pActaFirmaAud = document.getElementById('pActaFirmaAuditoria');
  pActaFirmaAud.textContent = auditoriaTexto;
  pActaFirmaAud.style.display = mostrarAuditoria ? 'block' : 'none';

  // Planilla Anexo II
  const pSheetAud = document.getElementById('pSheetAuditoria');
  pSheetAud.textContent = auditoriaTexto.toUpperCase();
  pSheetAud.style.display = mostrarAuditoria ? 'block' : 'none';
  document.getElementById('pSheetResponsable').textContent = state.responsable || '';
  document.getElementById('pSheetCaja').textContent = state.nroCaja || '';

  const tbody = document.getElementById('pSheetBody');
  const filasImpresion = state.filas.filter(filaTieneDatos);

  tbody.innerHTML = filasImpresion
    .map(f => `
      <tr>
        <td class="num">${escapeHtml(f.foja)}</td>
        <td class="num">${escapeHtml(f.nroComp)}</td>
        <td class="center">${escapeHtml(formatearFechaAR(f.fecha))}</td>
        <td colspan="2">${escapeHtml(f.detalle)}</td>
        <td class="num">${f.importe === '' ? '' : formatearMonedaExcel(f.importe)}</td>
        <td></td><td></td><td></td>
      </tr>
    `).join('') + `
      <tr>
        <td>&nbsp;</td><td></td><td></td><td colspan="2"></td><td></td><td></td><td></td><td></td>
      </tr>
      <tr class="total-row">
        <td colspan="3" class="total-label">(A) TOTAL GASTADO</td>
        <td colspan="2" class="sign">$</td>
        <td class="num">${formatearMonedaExcel(totalGastado)}</td>
        <td></td><td></td><td></td>
      </tr>
      <tr class="total-row">
        <td colspan="3" class="total-label">(B) SALDO EN CAJA</td>
        <td colspan="2" class="sign">$</td>
        <td class="num">${formatearMonedaExcel(saldo)}</td>
        <td></td><td></td><td></td>
      </tr>
      <tr class="total-row">
        <td colspan="3" class="total-label">(A)+(B) TOTAL ASIGNADO</td>
        <td colspan="2" class="sign">$</td>
        <td class="num">${formatearMonedaExcel(state.montoAsignado)}</td>
        <td></td><td></td><td></td>
      </tr>
    `;
}

function generarPDF() {
  leerConfigDesdeDOM();
  if (state.usarFechaHoy !== false) {
    document.getElementById('fechaActa').value = obtenerHoyISO();
  }
  ordenarPorFecha();
  prepararVistaImpresion();
  const slug = (state.periodo || 'caja_chica').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  const tituloAnterior = document.title;
  document.title = 'rendicion_' + (slug || 'caja_chica');
  window.print();
  document.title = tituloAnterior;
}

sincronizarInputsConfig();
renderTabla();
