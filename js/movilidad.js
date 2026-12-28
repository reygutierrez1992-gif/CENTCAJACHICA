/* ==================== LÓGICA MÓDULO MOVILIDAD ==================== */
const MOV_STORAGE_KEY = 'movilidad_carga_v1';
const MOV_AGENTE_KEY = 'movilidad_agente_v1';
const MOV_MAX_FILAS_ANEXO3 = 24;
const tieneGAS = (typeof google !== 'undefined' && google.script && google.script.run);
let movEditandoId = null;

function movGenerarId() {
  return 'mov_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
}

function movCargarAgente() {
  try {
    const guardado = localStorage.getItem(MOV_AGENTE_KEY) || '';
    document.getElementById('movAgente').value = guardado;
    movActualizarCamposAgente(guardado);
  } catch (e) {
    document.getElementById('movAgente').value = '';
    movActualizarCamposAgente('');
  }
}

function movActualizarCamposAgente(nombre) {
  const limpio = String(nombre || '').trim();
  document.getElementById('pMovAgente').textContent = limpio;
  document.getElementById('pMovFirmaCaption').textContent = limpio || 'Nombre agente';
}

function movSincronizarAgente() {
  const valor = document.getElementById('movAgente').value;
  try {
    localStorage.setItem(MOV_AGENTE_KEY, valor);
  } catch (e) {}
  movActualizarCamposAgente(valor);
}

movCargarAgente();

document.getElementById('movFecha').valueAsDate = new Date();

function movSetDesc(texto) {
  document.getElementById('movDescripcion').value = texto;
}

function movSetBotonesBloqueados(bloqueado) {
  document.getElementById('movBtnGuardar').disabled = bloqueado;
  document.getElementById('movBtnNuevo').disabled = bloqueado;
  document.getElementById('movBtnPdf').disabled = bloqueado;
}

function movFormatearPesos(num) {
  return '$ ' + Number(num || 0).toLocaleString('es-AR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function movLeerLocal() {
  try {
    const raw = localStorage.getItem(MOV_STORAGE_KEY);
    const lista = raw ? JSON.parse(raw) : [];
    let modificado = false;
    lista.forEach((item, idx) => {
      if (!item.id) {
        item.id = 'mov_legacy_' + idx + '_' + Date.now();
        modificado = true;
      }
    });
    if (modificado) movGuardarLocal(lista);
    return lista;
  } catch (e) {
    return [];
  }
}

function movGuardarLocal(lista) {
  try {
    localStorage.setItem(MOV_STORAGE_KEY, JSON.stringify(lista));
  } catch (e) {}
}

function movObtenerPreviaLocal() {
  const filas = movLeerLocal().sort((a, b) => String(a.fechaISO || '').localeCompare(String(b.fechaISO || '')));
  let total = 0;
  const items = filas.map(f => {
    const p = String(f.fechaISO || '').split('-');
    const fechaStr = p.length === 3 ? `${p[2]}/${p[1]}/${p[0].slice(-2)}` : '';
    const imp = Number(f.importe) || 0;
    total += imp;
    return { id: f.id, fechaISO: f.fechaISO, fecha: fechaStr, descripcion: f.descripcion, importe: imp };
  });
  return { items, total };
}

function movRenderizarPrevia(data) {
  const lista = document.getElementById('movListaPrevia');
  const totalBox = document.getElementById('movTotalBox');
  const totalMonto = document.getElementById('movTotalMonto');
  const contador = document.getElementById('movContador');

  const items = (data && data.items) ? data.items : [];
  contador.textContent = items.length + (items.length === 1 ? ' fila' : ' filas');

  if (items.length === 0) {
    lista.innerHTML = '<li class="mov-vacio" style="display:block; border:none;">No hay gastos cargados todavía.</li>';
    totalBox.style.display = 'none';
    return;
  }

  lista.innerHTML = items.map(function(item) {
    const editandoClase = (item.id && item.id === movEditandoId) ? ' class="mov-item-editing"' : '';
    const accionesHtml = (!tieneGAS && item.id)
      ? '<span class="mov-item-actions">' +
          '<button type="button" class="mov-btn-edit" onclick="movEditarFila(\'' + escapeAttr(item.id) + '\')" title="Editar traslado">✎</button>' +
          '<button type="button" class="mov-btn-del" onclick="movEliminarFila(\'' + escapeAttr(item.id) + '\')" title="Eliminar traslado">✕</button>' +
        '</span>'
      : '';
    return '<li' + editandoClase + '>' +
      '<div class="detalle"><span class="fecha">' + escapeHtml(item.fecha) + '</span> ' + escapeHtml(item.descripcion) + '</div>' +
      '<div class="mov-item-right">' +
        '<div class="monto">' + movFormatearPesos(item.importe) + '</div>' +
        accionesHtml +
      '</div>' +
    '</li>';
  }).join('');

  totalMonto.textContent = movFormatearPesos(data.total);
  totalBox.style.display = 'flex';
}

function movEditarFila(id) {
  const filas = movLeerLocal();
  const item = filas.find(f => f.id === id);
  if (!item) return;

  movEditandoId = id;
  document.getElementById('movFecha').value = item.fechaISO || '';
  document.getElementById('movDescripcion').value = item.descripcion || '';
  document.getElementById('movImporte').value = item.importe !== undefined ? item.importe : '';
  document.getElementById('movBtnGuardar').textContent = 'Guardar cambios';
  document.getElementById('movBtnCancelarEdicion').style.display = 'block';

  const msg = document.getElementById('movMsg');
  msg.style.color = '#1967d2';
  msg.textContent = 'Editando traslado seleccionado...';

  movRenderizarPrevia(movObtenerPreviaLocal());
  document.getElementById('movForm').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function movCancelarEdicion() {
  movEditandoId = null;
  document.getElementById('movBtnGuardar').textContent = 'Guardar y ordenar';
  document.getElementById('movBtnCancelarEdicion').style.display = 'none';
  document.getElementById('movDescripcion').value = '';
  document.getElementById('movImporte').value = '';
  document.getElementById('movFecha').valueAsDate = new Date();
  document.getElementById('movMsg').textContent = '';
  movRenderizarPrevia(movObtenerPreviaLocal());
}

function movEliminarFila(id) {
  if (!confirm('¿Querés eliminar este traslado?')) return;
  const filas = movLeerLocal().filter(f => f.id !== id);
  movGuardarLocal(filas);
  if (movEditandoId === id) {
    movCancelarEdicion();
  } else {
    movRenderizarPrevia(movObtenerPreviaLocal());
  }
  const msg = document.getElementById('movMsg');
  msg.style.color = '#1a73e8';
  msg.textContent = '✓ Traslado eliminado.';
}

function movCargarPrevia() {
  if (tieneGAS) {
    google.script.run
      .withSuccessHandler(movRenderizarPrevia)
      .withFailureHandler(function() {
        document.getElementById('movListaPrevia').innerHTML =
          '<li class="mov-vacio" style="display:block; border:none;">No se pudo cargar la vista previa.</li>';
      })
      .obtenerVistaPrevia();
  } else {
    movRenderizarPrevia(movObtenerPreviaLocal());
  }
}

document.getElementById('movForm').addEventListener('submit', function(e) {
  e.preventDefault();
  const btn = document.getElementById('movBtnGuardar');
  const msg = document.getElementById('movMsg');
  movSetBotonesBloqueados(true);
  btn.textContent = 'Guardando...';
  msg.textContent = '';

  const datos = {
    fecha: document.getElementById('movFecha').value,
    descripcion: document.getElementById('movDescripcion').value,
    importe: document.getElementById('movImporte').value
  };

  if (tieneGAS) {
    google.script.run
      .withSuccessHandler(function(previa) {
        msg.style.color = '#137333';
        msg.textContent = '✓ Guardado y ordenado por fecha en la planilla.';
        document.getElementById('movImporte').value = '';
        movRenderizarPrevia(previa);
        btn.textContent = 'Guardar y ordenar';
        movSetBotonesBloqueados(false);
      })
      .withFailureHandler(function(err) {
        msg.style.color = '#c5221f';
        msg.textContent = 'Error: ' + err.message;
        btn.textContent = 'Guardar y ordenar';
        movSetBotonesBloqueados(false);
      })
      .guardarGasto(datos);
  } else {
    const monto = parseFloat(String(datos.importe).replace(',', '.'));
    if (!datos.fecha || !datos.descripcion || isNaN(monto)) {
      msg.style.color = '#c5221f';
      msg.textContent = 'Error: Completá fecha, descripción e importe válido.';
    } else {
      const filas = movLeerLocal();
      if (movEditandoId) {
        const idx = filas.findIndex(f => f.id === movEditandoId);
        if (idx !== -1) {
          filas[idx] = { id: movEditandoId, fechaISO: datos.fecha, descripcion: datos.descripcion.trim(), importe: monto };
        }
        movEditandoId = null;
        document.getElementById('movBtnCancelarEdicion').style.display = 'none';
        document.getElementById('movDescripcion').value = '';
        msg.style.color = '#137333';
        msg.textContent = '✓ Traslado actualizado y ordenado por fecha.';
      } else {
        filas.push({ id: movGenerarId(), fechaISO: datos.fecha, descripcion: datos.descripcion.trim(), importe: monto });
        msg.style.color = '#137333';
        msg.textContent = '✓ Guardado y ordenado por fecha.';
      }
      movGuardarLocal(filas);
      movRenderizarPrevia(movObtenerPreviaLocal());
      document.getElementById('movImporte').value = '';
    }
    btn.textContent = 'Guardar y ordenar';
    movSetBotonesBloqueados(false);
  }
});

document.getElementById('movBtnNuevo').addEventListener('click', function() {
  const confirmar = confirm('¿Querés borrar todos los gastos anteriores de la planilla para empezar de cero?');
  if (!confirmar) return;

  const btn = document.getElementById('movBtnNuevo');
  const msg = document.getElementById('movMsg');
  const box = document.getElementById('movResultadoPdf');
  movSetBotonesBloqueados(true);
  btn.textContent = 'Borrando...';
  msg.textContent = '';
  box.style.display = 'none';

  const finalizarBorrado = function() {
    movEditandoId = null;
    document.getElementById('movBtnGuardar').textContent = 'Guardar y ordenar';
    document.getElementById('movBtnCancelarEdicion').style.display = 'none';
    document.getElementById('movDescripcion').value = '';
    document.getElementById('movImporte').value = '';
    document.getElementById('movFecha').valueAsDate = new Date();
    movRenderizarPrevia({ items: [], total: 0 });
    msg.style.color = '#1a73e8';
    msg.textContent = '✓ Planilla vaciada. Ya podés cargar datos nuevos.';
    btn.textContent = 'Nuevo (borrar planilla anterior)';
    movSetBotonesBloqueados(false);
  };

  if (tieneGAS) {
    google.script.run
      .withSuccessHandler(finalizarBorrado)
      .withFailureHandler(function(err) {
        msg.style.color = '#c5221f';
        msg.textContent = 'Error al borrar: ' + err.message;
        btn.textContent = 'Nuevo (borrar planilla anterior)';
        movSetBotonesBloqueados(false);
      })
      .limpiarTodo();
  } else {
    movGuardarLocal([]);
    finalizarBorrado();
  }
});

function movAbrirVistaPreviaAnexo3() {
  const data = movObtenerPreviaLocal();
  const hoy = new Date();
  const fechaArchivo = String(hoy.getDate()).padStart(2, '0') + '-' + String(hoy.getMonth() + 1).padStart(2, '0') + '-' + hoy.getFullYear();
  const agente = document.getElementById('movAgente').value.trim();

  movActualizarCamposAgente(agente);
  document.getElementById('pMovFechaBox').textContent = '';

  let filasHtml = '';
  const totalFilas = Math.max(MOV_MAX_FILAS_ANEXO3, data.items.length);
  for (let i = 0; i < totalFilas; i++) {
    const it = data.items[i];
    if (it) {
      filasHtml += '<tr>' +
        '<td colspan="2">' + escapeHtml(it.fecha + ' ' + it.descripcion) + '</td>' +
        '<td class="imp">' + formatearMonedaExcel(it.importe) + '</td>' +
      '</tr>';
    } else {
      filasHtml += '<tr>' +
        '<td colspan="2">&nbsp;</td>' +
        '<td class="imp"></td>' +
      '</tr>';
    }
  }

  filasHtml += '<tr class="total-anexo3">' +
    '<td class="total-empty"></td>' +
    '<td class="total-lbl-box">TOTAL</td>' +
    '<td class="total-val-box">' + formatearMonedaExcel(data.total) + '</td>' +
  '</tr>';

  document.getElementById('pMovBody').innerHTML = filasHtml;

  const tituloAnterior = document.title;
  document.title = 'Planilla_Movilidad_' + fechaArchivo;
  document.body.classList.add('printing-movilidad');
  window.print();
  document.body.classList.remove('printing-movilidad');
  document.title = tituloAnterior;
}

async function movCompartirPdfWhatsApp() {
  const data = movObtenerPreviaLocal();
  if (data.items.length === 0) {
    alert('No hay traslados cargados para compartir.');
    return;
  }

  const hoy = new Date();
  const fechaArchivo = String(hoy.getDate()).padStart(2, '0') + '-' + String(hoy.getMonth() + 1).padStart(2, '0') + '-' + hoy.getFullYear();
  const nombreArchivo = 'Planilla_Movilidad_' + fechaArchivo + '.pdf';
  const agente = document.getElementById('movAgente').value.trim();

  movActualizarCamposAgente(agente);
  document.getElementById('pMovFechaBox').textContent = '';

  let filasHtml = '';
  const totalFilas = Math.max(MOV_MAX_FILAS_ANEXO3, data.items.length);
  for (let i = 0; i < totalFilas; i++) {
    const it = data.items[i];
    if (it) {
      filasHtml += '<tr>' +
        '<td colspan="2">' + escapeHtml(it.fecha + ' ' + it.descripcion) + '</td>' +
        '<td class="imp">' + formatearMonedaExcel(it.importe) + '</td>' +
      '</tr>';
    } else {
      filasHtml += '<tr><td colspan="2">&nbsp;</td><td class="imp"></td></tr>';
    }
  }

  filasHtml += '<tr class="total-anexo3">' +
    '<td class="total-empty"></td>' +
    '<td class="total-lbl-box">TOTAL</td>' +
    '<td class="total-val-box">' + formatearMonedaExcel(data.total) + '</td>' +
  '</tr>';

  document.getElementById('pMovBody').innerHTML = filasHtml;

  const area = document.getElementById('print-movilidad-area');
  const hoja = area.querySelector('.anexo3-page');
  const estiloAnterior = area.style.display;
  area.style.display = 'block';

  const opt = {
    margin: 0,
    filename: nombreArchivo,
    image: { type: 'jpeg', quality: 0.98 },
    html2canvas: { scale: 2, useCORS: true, windowWidth: 794 },
    jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
  };

  try {
    const blob = await html2pdf().set(opt).from(hoja).outputPdf('blob');
    const archivo = new File([blob], nombreArchivo, { type: 'application/pdf' });

    if (navigator.canShare && navigator.canShare({ files: [archivo] })) {
      await navigator.share({
        files: [archivo],
        title: nombreArchivo,
        text: 'Planilla de movilidad (' + fechaArchivo + ')'
      });
    } else {
      const urlDescarga = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = urlDescarga;
      a.download = nombreArchivo;
      a.click();
      URL.revokeObjectURL(urlDescarga);

      let texto = `Planilla de movilidad (${fechaArchivo}):\n`;
      data.items.forEach(it => {
        texto += `• ${it.fecha} ${it.descripcion}: ${movFormatearPesos(it.importe)}\n`;
      });
      texto += `\nTOTAL: ${movFormatearPesos(data.total)}`;
      window.open('https://wa.me/?text=' + encodeURIComponent(texto), '_blank');
    }
  } catch (err) {
    if (err && err.name !== 'AbortError') {
      alert('No se pudo generar el PDF para compartir: ' + err.message);
    }
  } finally {
    area.style.display = estiloAnterior || 'none';
  }
}

document.getElementById('movBtnPdf').addEventListener('click', function() {
  const btn = document.getElementById('movBtnPdf');
  const msg = document.getElementById('movMsg');
  const box = document.getElementById('movResultadoPdf');
  movSetBotonesBloqueados(true);
  btn.textContent = 'Generando PDF...';
  msg.textContent = '';
  box.style.display = 'none';

  if (tieneGAS) {
    google.script.run
      .withSuccessHandler(function(res) {
        msg.style.color = '#137333';
        msg.textContent = '✓ PDF generado: ' + res.nombre;
        box.innerHTML =
          '<div class="mov-resultado-acciones">' +
            '<a class="mov-btn-preview" href="' + res.pdfUrl + '" target="_blank">👁️ Vista previa PDF</a>' +
            '<a class="mov-btn-wa" href="' + res.whatsappUrl + '" target="_blank">📲 Compartir por WhatsApp</a>' +
          '</div>';
        box.style.display = 'block';
        btn.textContent = 'Generar PDF';
        movSetBotonesBloqueados(false);
      })
      .withFailureHandler(function(err) {
        msg.style.color = '#c5221f';
        msg.textContent = 'Error al generar PDF: ' + err.message;
        btn.textContent = 'Generar PDF';
        movSetBotonesBloqueados(false);
      })
      .exportarPdfYWhatsApp();
  } else {
    const data = movObtenerPreviaLocal();
    if (data.items.length === 0) {
      msg.style.color = '#c5221f';
      msg.textContent = 'No hay traslados cargados para exportar.';
      btn.textContent = 'Generar PDF';
      movSetBotonesBloqueados(false);
      return;
    }

    movAbrirVistaPreviaAnexo3();

    msg.style.color = '#137333';
    msg.textContent = '✓ Planilla PDF generada.';
    box.innerHTML =
      '<div class="mov-resultado-acciones">' +
        '<button type="button" class="mov-btn-preview" onclick="movAbrirVistaPreviaAnexo3()">👁️ Vista previa PDF</button>' +
        '<button type="button" class="mov-btn-wa" onclick="movCompartirPdfWhatsApp()">📲 Compartir PDF por WhatsApp</button>' +
      '</div>';
    box.style.display = 'block';
    btn.textContent = 'Generar PDF';
    movSetBotonesBloqueados(false);
  }
});
