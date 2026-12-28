/* ==================== LÓGICA MÓDULO CONVENIOS ==================== */
const CONV_STORAGE_KEY = 'convenios_web_v1';
const CONV_TALLERES_BASE = ['REVESA 120_029', 'TECNOBUS 120_047', 'TECNOBUS 120_246'];
const CONV_MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

const CONV_DEFAULT = {
  tituloMes: 'NOVIEMBRE 2026',
  centUp: 4600,
  centVtjl: 11100,
  provUp: 10.5,
  provVtjl: 28,
  omitirVacios: true,
  talleresCustom: [],
  registros: []
};

let convState = convCargar();

function convCargar() {
  try {
    const raw = localStorage.getItem(CONV_STORAGE_KEY);
    if (raw) {
      const parsed = Object.assign(JSON.parse(JSON.stringify(CONV_DEFAULT)), JSON.parse(raw));
      if (!Array.isArray(parsed.talleresCustom)) parsed.talleresCustom = [];
      return parsed;
    }
  } catch (e) {}
  return JSON.parse(JSON.stringify(CONV_DEFAULT));
}

function convGuardar() {
  try {
    localStorage.setItem(CONV_STORAGE_KEY, JSON.stringify(convState));
  } catch (e) {}
}

function convObtenerTalleres() {
  const lista = [...CONV_TALLERES_BASE];
  (convState.talleresCustom || []).forEach(t => {
    if (t && !lista.includes(t)) lista.push(t);
  });
  (convState.registros || []).forEach(r => {
    if (r.taller && !lista.includes(r.taller)) lista.push(r.taller);
  });
  return lista;
}

function convRenderChipsCustom() {
  const cont = document.getElementById('convCustomChips');
  if (!cont) return;
  const custom = convState.talleresCustom || [];
  if (custom.length === 0) {
    cont.innerHTML = '';
    return;
  }
  cont.innerHTML = custom
    .map((t, idx) => `<span class="conv-chip">${escapeHtml(t)} <button type="button" onclick="convEliminarTallerPorIndice(${idx})" title="Eliminar taller">✕</button></span>`)
    .join('');
}

function convRenderSelectTalleres(seleccionar) {
  const sel = document.getElementById('convTaller');
  const valorActual = seleccionar || sel.value;
  const talleres = convObtenerTalleres();
  sel.innerHTML = talleres
    .map(t => `<option value="${escapeAttr(t)}">${escapeHtml(t)}</option>`)
    .join('');
  if (valorActual && talleres.includes(valorActual)) {
    sel.value = valorActual;
  }
  convRenderChipsCustom();
}

function convAgregarTaller() {
  const input = document.getElementById('convNuevoTaller');
  const nombre = input.value.trim();
  if (!nombre) {
    alert('Escribí el nombre del taller que querés añadir.');
    input.focus();
    return;
  }
  const existentes = convObtenerTalleres();
  if (!existentes.some(t => t.toLowerCase() === nombre.toLowerCase())) {
    convState.talleresCustom.push(nombre);
    convGuardar();
  }
  convRenderSelectTalleres(nombre);
  input.value = '';
  convRender();
}

function convEliminarTallerPorNombre(nombre) {
  if (!nombre) return;
  if (CONV_TALLERES_BASE.includes(nombre)) {
    alert('Los talleres pre-cargados no se pueden eliminar (solo podés eliminar los que añadiste).');
    return;
  }
  const tieneRegistros = (convState.registros || []).some(r => r.taller === nombre);
  const msg = tieneRegistros
    ? `¿Querés eliminar el taller "${nombre}" y también sus ventas cargadas?`
    : `¿Querés eliminar el taller "${nombre}" de tu lista?`;
  if (!confirm(msg)) return;

  convState.talleresCustom = (convState.talleresCustom || []).filter(t => t !== nombre);
  if (tieneRegistros) {
    convState.registros = (convState.registros || []).filter(r => r.taller !== nombre);
  }
  convGuardar();
  convRenderSelectTalleres();
  convRender();
}

function convEliminarTallerPorIndice(idx) {
  const nombre = (convState.talleresCustom || [])[idx];
  if (nombre) convEliminarTallerPorNombre(nombre);
}

function convEliminarTallerSeleccionado() {
  const sel = document.getElementById('convTaller');
  convEliminarTallerPorNombre(sel.value);
}

function convSincronizarInputs() {
  document.getElementById('convTituloMes').value = convState.tituloMes || '';
  document.getElementById('convCentUp').value = convState.centUp;
  document.getElementById('convCentVtjl').value = convState.centVtjl;
  document.getElementById('convProvUp').value = convState.provUp;
  document.getElementById('convProvVtjl').value = convState.provVtjl;
  document.getElementById('convOmitirVacios').checked = convState.omitirVacios !== false;
  document.getElementById('convFecha').value = obtenerHoyISO();
  convRenderSelectTalleres();
}

function convGuardarConfig() {
  convState.tituloMes = document.getElementById('convTituloMes').value.trim();
  convState.centUp = parseFloat(document.getElementById('convCentUp').value) || 0;
  convState.centVtjl = parseFloat(document.getElementById('convCentVtjl').value) || 0;
  convState.provUp = parseFloat(document.getElementById('convProvUp').value) || 0;
  convState.provVtjl = parseFloat(document.getElementById('convProvVtjl').value) || 0;
  convState.omitirVacios = document.getElementById('convOmitirVacios').checked;
  convGuardar();
  convRender();
}

function convAgregarRegistro(e) {
  e.preventDefault();
  const taller = document.getElementById('convTaller').value;
  const fechaISO = document.getElementById('convFecha').value;
  const up = parseFloat(document.getElementById('convUp').value) || 0;
  const vtjl = parseFloat(document.getElementById('convVtjl').value) || 0;

  if (!taller || !fechaISO) return;

  convState.registros.push({
    id: Date.now() + Math.random(),
    taller,
    fechaISO,
    up,
    vtjl
  });
  convGuardar();

  document.getElementById('convUp').value = '';
  document.getElementById('convVtjl').value = '';
  convRender();
}

function convEliminarRegistro(id) {
  convState.registros = convState.registros.filter(r => r.id !== id);
  convGuardar();
  convRender();
}

function convBorrarTodo() {
  if (convState.registros.length === 0) return;
  if (!confirm('¿Querés borrar todas las fechas y ventas cargadas en Convenios?')) return;
  convState.registros = [];
  convGuardar();
  convRender();
}

function convFormatearFechaCorta(iso) {
  if (!iso) return '';
  const p = iso.split('-');
  if (p.length !== 3) return iso;
  const dd = p[2];
  const m = parseInt(p[1], 10) - 1;
  return `${dd}-${CONV_MESES_CORTOS[m] || p[1]}`;
}

function convRender() {
  const wrap = document.getElementById('convPreviewWrap');
  const talleres = convObtenerTalleres();
  let html = '';
  let hayAlgunBloque = false;

  talleres.forEach(taller => {
    const items = convState.registros
      .filter(r => r.taller === taller)
      .sort((a, b) => a.fechaISO.localeCompare(b.fechaISO));

    if (convState.omitirVacios && items.length === 0) return;
    hayAlgunBloque = true;

    html += '<table class="conv-table" style="margin-bottom:20px;">';
    html += '<thead><tr>' +
      '<th style="width:28%;">' + escapeHtml(taller) + '</th>' +
      '<th style="width:16%;">FECHA</th>' +
      '<th style="width:18%;">UP</th>' +
      '<th style="width:18%;">VTJL</th>' +
      '<th style="width:16%;">TOTAL</th>' +
      '<th style="width:4%; text-align:center;"></th>' +
    '</tr></thead><tbody>';

    if (items.length === 0) {
      html += '<tr><td colspan="6" style="text-align:center; color:#6b7280;">Sin ventas cargadas</td></tr>';
    } else {
      items.forEach(it => {
        const centUp = it.up * convState.centUp;
        const centVtjl = it.vtjl * convState.centVtjl;
        const centTot = centUp + centVtjl;

        const provUp = it.up * convState.provUp;
        const provVtjl = it.vtjl * convState.provVtjl;
        const provTot = provUp + provVtjl;

        html += '<tr>' +
          '<td></td>' +
          '<td class="num">' + escapeHtml(convFormatearFechaCorta(it.fechaISO)) + '</td>' +
          '<td class="num">' + it.up + '</td>' +
          '<td class="num">' + it.vtjl + '</td>' +
          '<td class="num"></td>' +
          '<td style="text-align:center;"><button type="button" class="conv-btn-del" onclick="convEliminarRegistro(' + it.id + ')" title="Quitar">✕</button></td>' +
        '</tr>';

        html += '<tr>' +
          '<td>DEPOSITO CENT 100%</td>' +
          '<td></td>' +
          '<td class="num">' + formatearMonedaAR(centUp) + '</td>' +
          '<td class="num">' + formatearMonedaAR(centVtjl) + '</td>' +
          '<td class="num">' + formatearMonedaAR(centTot) + '</td>' +
          '<td></td>' +
        '</tr>';

        html += '<tr class="conv-row-prov">' +
          '<td>DEPOSITO PROVINCIAL</td>' +
          '<td></td>' +
          '<td class="num">' + formatearMonedaAR(provUp) + '</td>' +
          '<td class="num">' + formatearMonedaAR(provVtjl) + '</td>' +
          '<td class="num">' + formatearMonedaAR(provTot) + '</td>' +
          '<td></td>' +
        '</tr>';
      });
    }

    html += '</tbody></table>';
  });

  if (!hayAlgunBloque) {
    html = '<div style="text-align:center; color:#6b7280; padding:16px;">No hay ventas cargadas todavía.</div>';
  }

  wrap.innerHTML = html;
}

async function convExportarExcel() {
  if (typeof ExcelJS === 'undefined') {
    alert('No se pudo cargar la librería de Excel. Verificá tu conexión a internet.');
    return;
  }

  const talleresAExportar = convObtenerTalleres().filter(t => {
    if (!convState.omitirVacios) return true;
    return convState.registros.some(r => r.taller === t);
  });

  if (talleresAExportar.length === 0) {
    alert('No hay ventas cargadas para exportar.');
    return;
  }

  const wb = new ExcelJS.Workbook();
  wb.calcProperties.fullCalcOnLoad = true;
  const ws = wb.addWorksheet('Convenios');

  ws.columns = [
    { width: 24 }, // A: Taller / Conceptos
    { width: 14 }, // B: Fecha
    { width: 18 }, // C: UP
    { width: 18 }, // D: VTJL
    { width: 18 }  // E: TOTAL
  ];

  const bordeFino = {
    top: { style: 'thin', color: { argb: 'FF000000' } },
    left: { style: 'thin', color: { argb: 'FF000000' } },
    bottom: { style: 'thin', color: { argb: 'FF000000' } },
    right: { style: 'thin', color: { argb: 'FF000000' } }
  };

  const rellenoAmarillo = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFFFFF00' }
  };

  const formatoMoneda = '"$" #,##0.00';
  let r = 1;

  talleresAExportar.forEach((taller, idxTaller) => {
    const items = convState.registros
      .filter(reg => reg.taller === taller)
      .sort((a, b) => a.fechaISO.localeCompare(b.fechaISO));

    // Encabezado del taller
    const headerRow = ws.getRow(r);
    headerRow.getCell(1).value = taller;
    headerRow.getCell(2).value = 'FECHA';
    headerRow.getCell(3).value = 'UP';
    headerRow.getCell(4).value = 'VTJL';
    headerRow.getCell(5).value = 'TOTAL';
    for (let c = 1; c <= 5; c++) {
      const cell = headerRow.getCell(c);
      cell.font = { name: 'Calibri', size: 11 };
      cell.border = bordeFino;
      cell.alignment = { vertical: 'middle', horizontal: 'left' };
    }
    r++;

    items.forEach(it => {
      const filaCant = r;
      const filaCent = r + 1;
      const filaProv = r + 2;

      const upVal = Number(it.up) || 0;
      const vtjlVal = Number(it.vtjl) || 0;

      const centUpRes = upVal * (Number(convState.centUp) || 0);
      const centVtjlRes = vtjlVal * (Number(convState.centVtjl) || 0);
      const centTotRes = centUpRes + centVtjlRes;

      const provUpRes = upVal * (Number(convState.provUp) || 0);
      const provVtjlRes = vtjlVal * (Number(convState.provVtjl) || 0);
      const provTotRes = provUpRes + provVtjlRes;

      // Fila de cantidades
      const rc = ws.getRow(filaCant);
      rc.getCell(1).value = '';
      const p = it.fechaISO.split('-');
      rc.getCell(2).value = new Date(parseInt(p[0], 10), parseInt(p[1], 10) - 1, parseInt(p[2], 10));
      rc.getCell(2).numFmt = 'dd-mmm';
      rc.getCell(2).alignment = { horizontal: 'right', vertical: 'middle' };
      rc.getCell(3).value = upVal;
      rc.getCell(3).alignment = { horizontal: 'right', vertical: 'middle' };
      rc.getCell(4).value = vtjlVal;
      rc.getCell(4).alignment = { horizontal: 'right', vertical: 'middle' };
      rc.getCell(5).value = '';
      for (let c = 1; c <= 5; c++) {
        rc.getCell(c).font = { name: 'Calibri', size: 11 };
        rc.getCell(c).border = bordeFino;
      }

      // Fila DEPOSITO CENT 100%
      const rCent = ws.getRow(filaCent);
      rCent.getCell(1).value = 'DEPOSITO CENT 100%';
      rCent.getCell(2).value = '';
      rCent.getCell(3).value = { formula: `C${filaCant}*${Number(convState.centUp) || 0}`, result: centUpRes };
      rCent.getCell(4).value = { formula: `D${filaCant}*${Number(convState.centVtjl) || 0}`, result: centVtjlRes };
      rCent.getCell(5).value = { formula: `SUM(C${filaCent}:D${filaCent})`, result: centTotRes };
      for (let c = 1; c <= 5; c++) {
        const cell = rCent.getCell(c);
        cell.font = { name: 'Calibri', size: 11 };
        cell.border = bordeFino;
        if (c >= 3) {
          cell.numFmt = formatoMoneda;
          cell.alignment = { horizontal: 'right', vertical: 'middle' };
        }
      }

      // Fila DEPOSITO PROVINCIAL (fondo amarillo)
      const rProv = ws.getRow(filaProv);
      rProv.getCell(1).value = 'DEPOSITO PROVINCIAL';
      rProv.getCell(2).value = '';
      rProv.getCell(3).value = { formula: `C${filaCant}*${Number(convState.provUp) || 0}`, result: provUpRes };
      rProv.getCell(4).value = { formula: `D${filaCant}*${Number(convState.provVtjl) || 0}`, result: provVtjlRes };
      rProv.getCell(5).value = { formula: `SUM(C${filaProv}:D${filaProv})`, result: provTotRes };
      for (let c = 1; c <= 5; c++) {
        const cell = rProv.getCell(c);
        cell.font = { name: 'Calibri', size: 11 };
        cell.fill = rellenoAmarillo;
        cell.border = bordeFino;
        if (c >= 3) {
          cell.numFmt = formatoMoneda;
          cell.alignment = { horizontal: 'right', vertical: 'middle' };
        }
      }

      r += 3;
    });

    // 2 filas vacías entre bloques de talleres
    if (idxTaller < talleresAExportar.length - 1) {
      r += 2;
    }
  });

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const tituloLimpio = (convState.tituloMes || 'CONVENIOS').replace(/[\\/:*?"<>|]/g, '').trim();
  const nombreArchivo = `resumen ${tituloLimpio}.xlsx`;

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombreArchivo;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

convSincronizarInputs();
convRender();
