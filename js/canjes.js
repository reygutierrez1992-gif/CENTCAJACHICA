/* ==================== LÓGICA MÓDULO DEVOLUCIONES FIN DE AÑO ==================== */
const DEV_STORAGE_KEY = 'devoluciones_fin_anio_v1';

const DEV_TALLERES_BASE = [
  { codigo: '029', nombre: '(029) Planta Revesa S.R.L.' },
  { codigo: '047', nombre: '(047) Tecno Bus S.A.' },
  { codigo: '058', nombre: '(058) PLANTA DE VERIFICACIÓN AUTOPISTA S.R.L.' },
  { codigo: '059', nombre: '(059) Técnica Cañizares S.R.L.' },
  { codigo: '129', nombre: '(129) RTV PIOLI S.R.L.' },
  { codigo: '244', nombre: '(244) RTV PIOLI S.R.L.' },
  { codigo: '246', nombre: '(246) Tecno Bus S.A.' }
];

const DEV_CAT_ORDEN = { Mercosur: 1, UP: 2, VTJL: 3 };

const DEV_DEFAULT_EXCLUSIONES = {
  Mercosur: { serie: '', desde: '', hasta: '' },
  UP: { serie: '', desde: '', hasta: '' },
  VTJL: { serie: '', desde: '', hasta: '' }
};

const DEV_DEFAULT = {
  codAuditoria: '120',
  anio: String(new Date().getFullYear()),
  habilitarEdicionConfig: false,
  talleresCustom: [],
  talleresOcultos: [],
  talleresFinalizados: [],
  exclusionesActivas: false,
  exclusiones: JSON.parse(JSON.stringify(DEV_DEFAULT_EXCLUSIONES)),
  items: []
};

let devState = devCargar();
let devEditandoId = null;
let devSeleccionados = new Set();
let devUltimoIndiceClick = null;
let devUltimoOrdenIds = [];
let devFiltroTallerActual = 'TODOS';

function devGenerarId() {
  return 'dev_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
}

function devNormalizarExclusiones(raw) {
  const res = JSON.parse(JSON.stringify(DEV_DEFAULT_EXCLUSIONES));
  if (raw && typeof raw === 'object') {
    ['Mercosur', 'UP', 'VTJL'].forEach(cat => {
      if (raw[cat] && typeof raw[cat] === 'object') {
        res[cat] = {
          serie: String(raw[cat].serie || '').trim().toUpperCase(),
          desde: raw[cat].desde !== undefined && raw[cat].desde !== null ? String(raw[cat].desde).trim() : '',
          hasta: raw[cat].hasta !== undefined && raw[cat].hasta !== null ? String(raw[cat].hasta).trim() : ''
        };
      }
    });
  }
  return res;
}

function devCargar() {
  try {
    const raw = localStorage.getItem(DEV_STORAGE_KEY);
    if (raw) {
      const parsed = Object.assign(JSON.parse(JSON.stringify(DEV_DEFAULT)), JSON.parse(raw));
      if (!Array.isArray(parsed.items)) parsed.items = [];
      if (!Array.isArray(parsed.talleresCustom)) parsed.talleresCustom = [];
      if (!Array.isArray(parsed.talleresOcultos)) parsed.talleresOcultos = [];
      if (!Array.isArray(parsed.talleresFinalizados)) parsed.talleresFinalizados = [];
      parsed.exclusiones = devNormalizarExclusiones(parsed.exclusiones);
      return parsed;
    }
  } catch (e) {}
  return JSON.parse(JSON.stringify(DEV_DEFAULT));
}

function devGuardar() {
  try {
    localStorage.setItem(DEV_STORAGE_KEY, JSON.stringify(devState));
  } catch (e) {}
}

function devFormatearEntero(num) {
  return Number(num || 0).toLocaleString('es-AR', { maximumFractionDigits: 0 });
}

function devEtiquetaCategoria(categoria, serie, convenioProv) {
  const s = String(serie || '').trim().toUpperCase();
  if (categoria === 'UP') {
    return `UP serie ${s}${convenioProv ? '(Prov.)' : ''}`;
  }
  return `${categoria} serie ${s}`;
}

function devObtenerTalleres() {
  const ocultos = new Set(devState.talleresOcultos || []);
  const lista = DEV_TALLERES_BASE.filter(t => !ocultos.has(t.codigo));
  const codigos = new Set(lista.map(t => t.codigo));

  (devState.talleresCustom || []).forEach(t => {
    if (t && t.codigo && !codigos.has(t.codigo)) {
      lista.push(t);
      codigos.add(t.codigo);
    }
  });

  lista.sort((a, b) => {
    const na = Number(a.codigo);
    const nb = Number(b.codigo);
    if (!isNaN(na) && !isNaN(nb)) return na - nb;
    return String(a.codigo).localeCompare(String(b.codigo));
  });
  return lista;
}

function devNombreTaller(codigo) {
  const todos = [...DEV_TALLERES_BASE, ...(devState.talleresCustom || [])];
  const t = todos.find(x => x.codigo === codigo);
  return t ? t.nombre : `(${codigo})`;
}

function devRenderChipsCustom() {
  const cont = document.getElementById('devCustomChips');
  if (cont) {
    const custom = devState.talleresCustom || [];
    cont.innerHTML = custom
      .map(t => `<span class="conv-chip">${escapeHtml(t.nombre)} <button type="button" onclick="devEliminarTallerPorCodigo('${escapeAttr(t.codigo)}')" title="Eliminar taller">✕</button></span>`)
      .join('');
  }
  const btnRest = document.getElementById('devBtnRestaurarTalleres');
  if (btnRest) {
    btnRest.style.display = (devState.talleresOcultos && devState.talleresOcultos.length > 0) ? '' : 'none';
  }
}

function devPoblarSelectsTalleres(seleccionar) {
  const selManual = document.getElementById('devTaller');
  const selPegar = document.getElementById('devPegarTaller');
  const filtros = document.querySelectorAll('[data-dev-filtro]');
  const valorManual = seleccionar || (selManual ? selManual.value : '');
  const valorPegar = seleccionar || (selPegar ? selPegar.value : '');

  const talleres = devObtenerTalleres();
  const opts = talleres
    .map(t => `<option value="${escapeAttr(t.codigo)}">${escapeHtml(t.nombre)}</option>`)
    .join('');

  if (selManual) {
    selManual.innerHTML = opts;
    if (valorManual && talleres.some(t => t.codigo === valorManual)) selManual.value = valorManual;
  }
  if (selPegar) {
    selPegar.innerHTML = opts;
    if (valorPegar && talleres.some(t => t.codigo === valorPegar)) selPegar.value = valorPegar;
  }

  const prevFiltro = devFiltroTallerActual || 'TODOS';
  const filtroValido = prevFiltro !== 'TODOS' && talleres.some(t => t.codigo === prevFiltro) ? prevFiltro : 'TODOS';
  devFiltroTallerActual = filtroValido;

  filtros.forEach(sel => {
    sel.innerHTML = '<option value="TODOS">Todos los talleres</option>' + opts;
    sel.value = filtroValido;
  });

  devRenderChipsCustom();
}

function devSincronizarSelectsFiltro() {
  document.querySelectorAll('[data-dev-filtro]').forEach(sel => {
    sel.value = devFiltroTallerActual || 'TODOS';
  });
}

function devCambiarFiltroTaller(valor) {
  if (typeof valor === 'string') {
    devFiltroTallerActual = valor;
  } else {
    const sel = document.getElementById('devFiltroTaller');
    devFiltroTallerActual = sel ? sel.value : 'TODOS';
  }
  devSincronizarSelectsFiltro();
  devUltimoIndiceClick = null;
  devRender();
}

function devToggleTallerFinalizado(codigo, finalizado) {
  if (!Array.isArray(devState.talleresFinalizados)) devState.talleresFinalizados = [];
  if (finalizado) {
    if (!devState.talleresFinalizados.includes(codigo)) {
      devState.talleresFinalizados.push(codigo);
    }
  } else {
    devState.talleresFinalizados = devState.talleresFinalizados.filter(c => c !== codigo);
  }
  devGuardar();
  devRender();
}

function devClickChipTaller(codigo) {
  const selManual = document.getElementById('devTaller');
  const selPegar = document.getElementById('devPegarTaller');

  if (devFiltroTallerActual === codigo) {
    devFiltroTallerActual = 'TODOS';
  } else {
    devFiltroTallerActual = codigo;
    if (selManual) selManual.value = codigo;
    if (selPegar) selPegar.value = codigo;
  }
  devSincronizarSelectsFiltro();
  devUltimoIndiceClick = null;
  devActualizarPreviewCantidad();
  devRender();
}

function devAgregarTaller() {
  const inpCod = document.getElementById('devNuevoCodigo');
  const inpNom = document.getElementById('devNuevoNombre');
  const codigo = String(inpCod.value || '').trim();
  const nombreRaw = String(inpNom.value || '').trim();

  if (!codigo || !nombreRaw) {
    alert('Completá el código y el nombre del taller que querés añadir.');
    (!codigo ? inpCod : inpNom).focus();
    return;
  }

  // Si estaba en talleres base ocultos, restaurarlo
  if ((devState.talleresOcultos || []).includes(codigo)) {
    devState.talleresOcultos = devState.talleresOcultos.filter(c => c !== codigo);
  }

  const existentes = devObtenerTalleres();
  if (existentes.some(t => t.codigo.toLowerCase() === codigo.toLowerCase())) {
    alert(`Ya existe un taller con el código "${codigo}".`);
    devPoblarSelectsTalleres(codigo);
    return;
  }

  const nombreFmt = nombreRaw.startsWith(`(${codigo})`) ? nombreRaw : `(${codigo}) ${nombreRaw}`;
  devState.talleresCustom.push({ codigo, nombre: nombreFmt });
  devGuardar();

  inpCod.value = '';
  inpNom.value = '';
  devPoblarSelectsTalleres(codigo);
}

function devEliminarTallerPorCodigo(codigo) {
  if (!codigo) return;
  const talleresActuales = devObtenerTalleres();
  if (talleresActuales.length <= 1) {
    alert('Debe quedar al menos un taller disponible en la lista.');
    return;
  }

  const nombre = devNombreTaller(codigo);
  const tieneItems = devState.items.some(x => x.taller === codigo);
  const msg = tieneItems
    ? `¿Querés eliminar el taller "${nombre}" y también los paquetes cargados de ese taller?`
    : `¿Querés eliminar el taller "${nombre}" de la lista?`;
  if (!confirm(msg)) return;

  const esBase = DEV_TALLERES_BASE.some(t => t.codigo === codigo);
  if (esBase) {
    if (!devState.talleresOcultos.includes(codigo)) {
      devState.talleresOcultos.push(codigo);
    }
  } else {
    devState.talleresCustom = (devState.talleresCustom || []).filter(t => t.codigo !== codigo);
  }

  if (tieneItems) {
    devState.items = devState.items.filter(x => x.taller !== codigo);
    devSeleccionados.clear();
    devUltimoIndiceClick = null;
  }

  devGuardar();
  devPoblarSelectsTalleres();
  devRender();
}

function devEliminarTallerSeleccionado() {
  const sel = document.getElementById('devTaller');
  if (sel && sel.value) devEliminarTallerPorCodigo(sel.value);
}

function devRestaurarTalleresBase() {
  devState.talleresOcultos = [];
  devGuardar();
  devPoblarSelectsTalleres();
}

/* Analiza un rango [desde, hasta] siguiendo la regla de paquetes de 50 (1-50, 51-100, 101-150...).
   - Hasta siempre debe ser múltiplo de 50 (...50 o ...00).
   - Si desde % 50 === 1 -> 1 bloque Cerrado (paquetes completos de 50).
   - Si desde % 50 !== 1 y dentro del último bloque -> 1 bloque Abierto.
   - Si desde % 50 !== 1 y cruza varios bloques -> divide automáticamente en 1 Abierto + N Cerrados. */
function devAnalizarRango(desde, hasta) {
  if (isNaN(desde) || isNaN(hasta) || desde <= 0 || hasta < desde) {
    return { ok: false, error: 'Ingresá un rango válido (Desde > 0 y Hasta ≥ Desde).' };
  }
  if (hasta % 50 !== 0) {
    return {
      ok: false,
      error: 'Rango inválido: "Hasta" debe terminar en múltiplo de 50 (...50 o ...00, ej: 50, 100, 525200). No se permiten rangos como 3 a 52.'
    };
  }

  const segmentos = [];
  if (desde % 50 === 1) {
    segmentos.push({ estado: 'cerrado', desde, hasta });
  } else {
    const finPrimerBloque = Math.ceil(desde / 50) * 50;
    segmentos.push({ estado: 'abierto', desde, hasta: finPrimerBloque });
    if (finPrimerBloque < hasta) {
      segmentos.push({ estado: 'cerrado', desde: finPrimerBloque + 1, hasta });
    }
  }
  return { ok: true, segmentos };
}

function devBuscarSolapamiento(taller, categoria, serie, convenioProv, desde, hasta, excluirId) {
  return devState.items.find(x =>
    x.id !== excluirId &&
    x.taller === taller &&
    x.categoria === categoria &&
    x.serie === serie &&
    !!x.convenioProv === !!convenioProv &&
    desde <= Number(x.hasta) &&
    hasta >= Number(x.desde)
  ) || null;
}

function devAlternarPanelExclusiones() {
  const panel = document.getElementById('devPanelExclusiones');
  if (!panel) return;
  panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
}

function devContarExclusionesActivas() {
  const excl = devNormalizarExclusiones(devState.exclusiones);
  let activas = 0;
  ['Mercosur', 'UP', 'VTJL'].forEach(cat => {
    const r = excl[cat];
    if (r.desde !== '' || r.hasta !== '') activas++;
  });
  return activas;
}

function devAlternarExclusionesActivas() {
  devState.exclusionesActivas = !devState.exclusionesActivas;
  devGuardar();
  devActualizarBotonExclusiones();
  devActualizarPreviewCantidad();
}

function devActualizarBotonExclusiones() {
  const btn = document.getElementById('btnToggleExclusiones');
  const btnEstado = document.getElementById('devBtnToggleExclEstado');
  const activas = !!devState.exclusionesActivas;
  const n = devContarExclusionesActivas();

  if (btnEstado) {
    if (activas) {
      btnEstado.textContent = '✅ Exclusiones: ACTIVADAS (clic para desactivar)';
      btnEstado.classList.add('dev-btn-excl-on');
    } else {
      btnEstado.textContent = '⏸ Exclusiones: DESACTIVADAS (clic para activar)';
      btnEstado.classList.remove('dev-btn-excl-on');
    }
  }

  if (btn) {
    if (activas && n > 0) {
      btn.textContent = `⚙ Excluir rangos por categoría (ACTIVO: ${n})`;
      btn.classList.add('activo-excl');
    } else if (activas) {
      btn.textContent = '⚙ Excluir rangos por categoría (ACTIVO — sin rangos)';
      btn.classList.add('activo-excl');
    } else {
      btn.textContent = '⚙ Excluir rangos por categoría (opcional)';
      btn.classList.remove('activo-excl');
    }
  }
}

function devSincronizarExclusionesDOM() {
  const excl = devNormalizarExclusiones(devState.exclusiones);
  devState.exclusiones = excl;
  ['Mercosur', 'UP', 'VTJL'].forEach(cat => {
    const inpS = document.getElementById(`devExcl${cat}Serie`);
    const inpD = document.getElementById(`devExcl${cat}Desde`);
    const inpH = document.getElementById(`devExcl${cat}Hasta`);
    if (inpS) inpS.value = excl[cat].serie;
    if (inpD) inpD.value = excl[cat].desde;
    if (inpH) inpH.value = excl[cat].hasta;
  });
  devActualizarBotonExclusiones();
}

function devGuardarExclusiones() {
  const excl = devNormalizarExclusiones(devState.exclusiones);
  ['Mercosur', 'UP', 'VTJL'].forEach(cat => {
    const inpS = document.getElementById(`devExcl${cat}Serie`);
    const inpD = document.getElementById(`devExcl${cat}Desde`);
    const inpH = document.getElementById(`devExcl${cat}Hasta`);
    excl[cat] = {
      serie: inpS ? inpS.value.trim().toUpperCase() : '',
      desde: inpD ? inpD.value.trim() : '',
      hasta: inpH ? inpH.value.trim() : ''
    };
  });
  devState.exclusiones = excl;
  devGuardar();
  devActualizarBotonExclusiones();
  devActualizarPreviewCantidad();
}

function devLimpiarExclusiones() {
  devState.exclusiones = JSON.parse(JSON.stringify(DEV_DEFAULT_EXCLUSIONES));
  devGuardar();
  devSincronizarExclusionesDOM();
  devActualizarPreviewCantidad();
}

function devVerificarExclusion(categoria, serie, desde, hasta) {
  if (!devState.exclusionesActivas) return { excluido: false };
  const excl = devState.exclusiones && devState.exclusiones[categoria];
  if (!excl) return { excluido: false };

  const tieneD = String(excl.desde || '').trim() !== '';
  const tieneH = String(excl.hasta || '').trim() !== '';
  if (!tieneD && !tieneH) return { excluido: false };

  const serieRegla = String(excl.serie || '').trim().toUpperCase();
  const serieItem = String(serie || '').trim().toUpperCase();
  if (serieRegla && serieRegla !== serieItem) return { excluido: false };

  const min = tieneD ? parseInt(excl.desde, 10) : -Infinity;
  const max = tieneH ? parseInt(excl.hasta, 10) : Infinity;
  if ((tieneD && isNaN(min)) || (tieneH && isNaN(max))) return { excluido: false };

  const lo = Math.min(min, max);
  const hi = Math.max(min, max);

  if (Number(hasta) >= lo && Number(desde) <= hi) {
    const serieTxt = serieRegla ? ` serie ${serieRegla}` : '';
    const rangoTxt = (tieneD && tieneH)
      ? `del ${devFormatearEntero(lo)} al ${devFormatearEntero(hi)}`
      : (tieneD ? `desde ${devFormatearEntero(lo)} en adelante` : `hasta ${devFormatearEntero(hi)}`);
    return {
      excluido: true,
      motivo: `${categoria}${serieTxt} (${rangoTxt})`
    };
  }
  return { excluido: false };
}

function devExportarRespaldoJson() {
  const codAud = devState.codAuditoria || '120';
  const anio = devState.anio || String(new Date().getFullYear());
  const fecha = typeof obtenerHoyISO === 'function' ? obtenerHoyISO() : 'backup';
  const contenido = JSON.stringify({
    app: 'CENT_CANJE_FIN_ANIO',
    version: 1,
    exportadoEn: new Date().toISOString(),
    data: devState
  }, null, 2);

  const blob = new Blob([contenido], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `respaldo_canjes_${codAud}_${anio}_${fecha}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function devImportarRespaldoJson(event) {
  const file = event && event.target && event.target.files ? event.target.files[0] : null;
  if (!file) return;

  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result || ''));
      const data = parsed && parsed.data ? parsed.data : parsed;
      if (!data || !Array.isArray(data.items)) {
        alert('El archivo seleccionado no es un respaldo válido de Canje Fin de Año.');
        return;
      }
      if (!confirm(`¿Querés restaurar el respaldo con ${data.items.length} paquetes? Esto reemplazará la carga actual.`)) {
        return;
      }

      devState = Object.assign(JSON.parse(JSON.stringify(DEV_DEFAULT)), data);
      if (!Array.isArray(devState.talleresCustom)) devState.talleresCustom = [];
      if (!Array.isArray(devState.talleresOcultos)) devState.talleresOcultos = [];
      if (!Array.isArray(devState.talleresFinalizados)) devState.talleresFinalizados = [];
      devState.exclusiones = devNormalizarExclusiones(devState.exclusiones);
      devState.items = devState.items.map(it => Object.assign({ id: devGenerarId() }, it));

      devSeleccionados.clear();
      devUltimoIndiceClick = null;
      devCancelarEdicion(false);
      devGuardar();
      devPoblarSelectsTalleres();
      devSincronizarConfig();
      devSincronizarExclusionesDOM();
      devRender();
      alert(`✓ Respaldo importado correctamente (${devState.items.length} paquetes).`);
    } catch (err) {
      alert('No se pudo leer el archivo JSON: ' + err.message);
    } finally {
      event.target.value = '';
    }
  };
  reader.readAsText(file, 'utf-8');
}

function devSincronizarConfig() {
  const inputAud = document.getElementById('devCodAuditoria');
  const inputAnio = document.getElementById('devAnio');
  const chk = document.getElementById('devHabilitarConfig');
  if (!inputAud || !inputAnio || !chk) return;

  inputAud.value = devState.codAuditoria || '120';
  inputAnio.value = devState.anio || String(new Date().getFullYear());
  chk.checked = !!devState.habilitarEdicionConfig;
  inputAud.disabled = !chk.checked;
  inputAnio.disabled = !chk.checked;
}

function devAlternarConfig() {
  const chk = document.getElementById('devHabilitarConfig');
  devState.habilitarEdicionConfig = !!(chk && chk.checked);
  document.getElementById('devCodAuditoria').disabled = !devState.habilitarEdicionConfig;
  document.getElementById('devAnio').disabled = !devState.habilitarEdicionConfig;
  devGuardar();
}

function devGuardarConfig() {
  const aud = document.getElementById('devCodAuditoria').value.trim();
  const anio = document.getElementById('devAnio').value.trim();
  devState.codAuditoria = aud || '120';
  devState.anio = anio || String(new Date().getFullYear());
  devGuardar();
  devRender();
}

function devActualizarCamposFormulario() {
  const cat = document.getElementById('devCategoria').value;
  const wrapConv = document.getElementById('devConvenioWrap');
  if (wrapConv) {
    wrapConv.style.display = cat === 'UP' ? '' : 'none';
  }
  devActualizarPreviewCantidad();
}

function devCompletarPaquete50() {
  const desdeInput = document.getElementById('devDesde');
  const hastaInput = document.getElementById('devHasta');
  const desde = parseInt(desdeInput.value, 10);
  if (isNaN(desde) || desde <= 0) {
    desdeInput.focus();
    return;
  }
  if (desde % 50 !== 1) {
    const info = document.getElementById('devCantidadInfo');
    if (info) {
      info.style.color = '#dc2626';
      info.textContent = '⚠ El botón +49 solo aplica a paquetes cerrados que empiezan en ...01 o ...51 (ej: 1, 51, 101).';
    }
    desdeInput.focus();
    return;
  }
  hastaInput.value = desde + 49;
  devActualizarPreviewCantidad();
}

function devResolverRangoManual(desdeRaw, hastaRaw, sobranRaw) {
  const tieneDesde = String(desdeRaw || '').trim() !== '';
  const tieneHasta = String(hastaRaw || '').trim() !== '';
  const tieneSobran = String(sobranRaw || '').trim() !== '';

  if (!tieneHasta) {
    return { ok: false, incompleto: true };
  }

  const hasta = parseInt(hastaRaw, 10);
  if (isNaN(hasta) || hasta <= 0) {
    return { ok: false, error: 'Ingresá un valor válido en "Hasta".' };
  }

  if (tieneSobran) {
    const sobran = parseInt(sobranRaw, 10);
    if (isNaN(sobran) || sobran <= 0) {
      return { ok: false, error: 'En "¿Cuántas sobran?" ingresá un número entre 1 y 49 (o dejalo vacío si es cerrado).' };
    }
    if (sobran >= 50) {
      return { ok: false, error: 'Si sobran 50 o más es un paquete cerrado completo: dejá "¿Cuántas sobran?" vacío y cargá Desde y Hasta.' };
    }
    if (hasta % 50 !== 0) {
      return { ok: false, error: 'Para calcular sobrantes, "Hasta" debe terminar en múltiplo de 50 (...50 o ...00, ej: 100, 525200).' };
    }
    const paqueteInicio = hasta - 49;
    if (tieneDesde) {
      const desdeIngresado = parseInt(desdeRaw, 10);
      if (isNaN(desdeIngresado) || desdeIngresado < paqueteInicio || desdeIngresado > hasta) {
        return {
          ok: false,
          error: `Si indicás "Sobran", el rango debe corresponder a un solo paquete de 50 (${devFormatearEntero(paqueteInicio)} a ${devFormatearEntero(hasta)}), o dejá "Desde" vacío.`
        };
      }
    }
    const desdeCalculado = hasta - sobran + 1;
    const analisis = devAnalizarRango(desdeCalculado, hasta);
    if (!analisis.ok) return analisis;
    return {
      ok: true,
      desde: desdeCalculado,
      hasta,
      paqueteInicio,
      sobran,
      porSobran: true,
      segmentos: analisis.segmentos
    };
  }

  if (!tieneDesde) {
    return { ok: false, incompleto: true };
  }

  const desde = parseInt(desdeRaw, 10);
  const analisis = devAnalizarRango(desde, hasta);
  if (!analisis.ok) return analisis;
  return {
    ok: true,
    desde,
    hasta,
    porSobran: false,
    segmentos: analisis.segmentos
  };
}

function devActualizarPreviewCantidad() {
  const info = document.getElementById('devCantidadInfo');
  if (!info) return;
  const desdeRaw = document.getElementById('devDesde').value;
  const hastaRaw = document.getElementById('devHasta').value;
  const sobranEl = document.getElementById('devSobran');
  const sobranRaw = sobranEl ? sobranEl.value : '';

  const res = devResolverRangoManual(desdeRaw, hastaRaw, sobranRaw);
  if (!res.ok) {
    if (res.incompleto) {
      info.textContent = '';
      return;
    }
    info.style.color = '#dc2626';
    info.textContent = '⚠ ' + res.error;
    return;
  }

  const taller = document.getElementById('devTaller').value;
  const categoria = document.getElementById('devCategoria').value;
  const serie = document.getElementById('devSerie').value.trim().toUpperCase();
  const convenioProv = categoria === 'UP' && document.getElementById('devConvenio').value === 'provincial';

  const checkExcl = devVerificarExclusion(categoria, serie, res.desde, res.hasta);
  if (checkExcl.excluido) {
    info.style.color = '#dc2626';
    info.textContent = `⛔ Excluido por tu filtro activo: ${checkExcl.motivo}.`;
    return;
  }

  if (serie) {
    const solapa = devBuscarSolapamiento(taller, categoria, serie, convenioProv, res.desde, res.hasta, devEditandoId);
    if (solapa) {
      info.style.color = '#b45309';
      info.textContent = `⚠ Atención: este rango (${devFormatearEntero(res.desde)} - ${devFormatearEntero(res.hasta)}) se superpone con uno ya cargado (${devFormatearEntero(solapa.desde)} - ${devFormatearEntero(solapa.hasta)}).`;
      return;
    }
  }

  const cantTotal = res.hasta - res.desde + 1;
  info.style.color = '#15803d';
  if (res.porSobran) {
    info.textContent = `✓ Paquete Abierto (${devFormatearEntero(res.paqueteInicio)} – ${devFormatearEntero(res.hasta)}): sobran ${res.sobran} — rango del ${devFormatearEntero(res.desde)} al ${devFormatearEntero(res.hasta)}`;
  } else if (res.segmentos.length === 1) {
    const seg = res.segmentos[0];
    if (seg.estado === 'cerrado') {
      const paq = cantTotal / 50;
      info.textContent = `✓ Detectado automáticamente: Cerrado — ${devFormatearEntero(cantTotal)} obleas (${paq} ${paq === 1 ? 'paquete x50' : 'paquetes x50'})`;
    } else {
      info.textContent = `✓ Detectado automáticamente: Abierto — sobran ${devFormatearEntero(cantTotal)} (del ${devFormatearEntero(res.desde)} al ${devFormatearEntero(res.hasta)})`;
    }
  } else {
    const sAb = res.segmentos[0];
    const sCe = res.segmentos[1];
    const cAb = sAb.hasta - sAb.desde + 1;
    const pCe = (sCe.hasta - sCe.desde + 1) / 50;
    info.textContent = `✓ Se dividirá automáticamente en: Abierto (${devFormatearEntero(sAb.desde)}-${devFormatearEntero(sAb.hasta)}, ${cAb} libres) + Cerrado (${devFormatearEntero(sCe.desde)}-${devFormatearEntero(sCe.hasta)}, ${pCe} paq. x50) = ${devFormatearEntero(cantTotal)} obleas`;
  }
}

function devGuardarItem(e) {
  e.preventDefault();
  const taller = document.getElementById('devTaller').value;
  const categoria = document.getElementById('devCategoria').value;
  const serie = document.getElementById('devSerie').value.trim().toUpperCase();
  const convenioProv = categoria === 'UP' && document.getElementById('devConvenio').value === 'provincial';
  const desdeRaw = document.getElementById('devDesde').value;
  const hastaRaw = document.getElementById('devHasta').value;
  const sobranEl = document.getElementById('devSobran');
  const sobranRaw = sobranEl ? sobranEl.value : '';

  if (!taller || !categoria || !serie) {
    alert('Completá Taller, Categoría y Serie.');
    return;
  }
  const res = devResolverRangoManual(desdeRaw, hastaRaw, sobranRaw);
  if (!res.ok) {
    alert(res.error || 'Completá "Desde" y "Hasta" (o "Hasta" y "¿Cuántas sobran?").');
    return;
  }

  const checkExcl = devVerificarExclusion(categoria, serie, res.desde, res.hasta);
  if (checkExcl.excluido) {
    alert(`Este rango (${devFormatearEntero(res.desde)} - ${devFormatearEntero(res.hasta)}) está excluido por tu filtro activo: ${checkExcl.motivo}. Si querés cargarlo igual, limpiá o modificá la exclusión.`);
    return;
  }

  const solapa = devBuscarSolapamiento(taller, categoria, serie, convenioProv, res.desde, res.hasta, devEditandoId);
  if (solapa) {
    alert(`Este rango (${devFormatearEntero(res.desde)} - ${devFormatearEntero(res.hasta)}) se superpone con un paquete ya cargado (${devFormatearEntero(solapa.desde)} - ${devFormatearEntero(solapa.hasta)}) del mismo taller y serie. Revisalo para no duplicar obleas.`);
    return;
  }

  if (devEditandoId) {
    const idx = devState.items.findIndex(x => x.id === devEditandoId);
    if (idx !== -1) {
      const reemplazos = res.segmentos.map((seg, i) => ({
        id: i === 0 ? devEditandoId : devGenerarId(),
        taller,
        categoria,
        serie,
        convenioProv,
        estado: seg.estado,
        desde: seg.desde,
        hasta: seg.hasta
      }));
      devState.items.splice(idx, 1, ...reemplazos);
    }
    devCancelarEdicion(false);
  } else {
    res.segmentos.forEach(seg => {
      devState.items.push({
        id: devGenerarId(),
        taller,
        categoria,
        serie,
        convenioProv,
        estado: seg.estado,
        desde: seg.desde,
        hasta: seg.hasta
      });
    });
    document.getElementById('devDesde').value = '';
    document.getElementById('devHasta').value = '';
    if (sobranEl) sobranEl.value = '';
    devActualizarPreviewCantidad();
  }

  devGuardar();
  devRender();
}

function devEditarItem(id) {
  const it = devState.items.find(x => x.id === id);
  if (!it) return;

  devEditandoId = id;
  document.getElementById('devTaller').value = it.taller;
  document.getElementById('devCategoria').value = it.categoria;
  document.getElementById('devSerie').value = it.serie;
  document.getElementById('devConvenio').value = it.convenioProv ? 'provincial' : 'nacional';
  const sobranEl = document.getElementById('devSobran');
  if (it.estado === 'abierto') {
    const hasta = Number(it.hasta);
    const cant = hasta - Number(it.desde) + 1;
    document.getElementById('devDesde').value = hasta - 49;
    document.getElementById('devHasta').value = hasta;
    if (sobranEl) sobranEl.value = cant;
  } else {
    document.getElementById('devDesde').value = it.desde;
    document.getElementById('devHasta').value = it.hasta;
    if (sobranEl) sobranEl.value = '';
  }

  document.getElementById('devBtnGuardar').textContent = 'Guardar cambios';
  document.getElementById('devBtnCancelar').style.display = '';
  devActualizarCamposFormulario();
  devRender();
  document.getElementById('devForm').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function devCancelarEdicion(reRender = true) {
  devEditandoId = null;
  document.getElementById('devBtnGuardar').textContent = 'Agregar paquete';
  document.getElementById('devBtnCancelar').style.display = 'none';
  document.getElementById('devDesde').value = '';
  document.getElementById('devHasta').value = '';
  const sobranEl = document.getElementById('devSobran');
  if (sobranEl) sobranEl.value = '';
  devActualizarPreviewCantidad();
  if (reRender) devRender();
}

function devEliminarItem(id) {
  if (!confirm('¿Querés eliminar este paquete cargado?')) return;
  devState.items = devState.items.filter(x => x.id !== id);
  devSeleccionados.delete(id);
  devUltimoIndiceClick = null;
  if (devEditandoId === id) devCancelarEdicion(false);
  devGuardar();
  devRender();
}

function devToggleSeleccionFila(event, idx, id) {
  const marcado = !!(event && event.target && event.target.checked);
  if (event && event.shiftKey && devUltimoIndiceClick !== null && devUltimoOrdenIds.length > 0) {
    const inicio = Math.min(devUltimoIndiceClick, idx);
    const fin = Math.max(devUltimoIndiceClick, idx);
    for (let i = inicio; i <= fin; i++) {
      const targetId = devUltimoOrdenIds[i];
      if (!targetId) continue;
      if (marcado) devSeleccionados.add(targetId);
      else devSeleccionados.delete(targetId);
    }
  } else {
    if (marcado) devSeleccionados.add(id);
    else devSeleccionados.delete(id);
  }
  devUltimoIndiceClick = idx;
  devRender();
}

function devToggleSeleccionarTodos(marcado) {
  devSeleccionados.clear();
  if (marcado) {
    devUltimoOrdenIds.forEach(id => devSeleccionados.add(id));
  }
  devUltimoIndiceClick = null;
  devRender();
}

function devEliminarSeleccionados() {
  const cant = devSeleccionados.size;
  if (cant === 0) return;
  const msg = cant === 1
    ? '¿Querés eliminar 1 paquete seleccionado?'
    : `¿Querés eliminar los ${cant} paquetes seleccionados?`;
  if (!confirm(msg)) return;

  devState.items = devState.items.filter(x => !devSeleccionados.has(x.id));
  if (devEditandoId && devSeleccionados.has(devEditandoId)) {
    devCancelarEdicion(false);
  }
  devSeleccionados.clear();
  devUltimoIndiceClick = null;
  devGuardar();
  devRender();
}

function devBorrarTodo() {
  if (devState.items.length === 0 && (!devState.talleresFinalizados || devState.talleresFinalizados.length === 0)) return;
  if (!confirm('¿Querés borrar todos los paquetes cargados en Canje Fin de Año?')) return;
  devState.items = [];
  devState.talleresFinalizados = [];
  devSeleccionados.clear();
  devUltimoIndiceClick = null;
  devCancelarEdicion(false);
  devGuardar();
  devRender();
}

/* --- Importador rápido opcional (pegar tabla copiada del sistema CENT) --- */
function devAlternarPanelPegar() {
  const panel = document.getElementById('devPanelPegar');
  if (!panel) return;
  panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
}

function devNormalizarCategoria(raw) {
  const t = String(raw || '').trim().toLowerCase();
  if (t.includes('mercosur')) return 'Mercosur';
  if (t === 'up' || t.includes('unidades particulares') || t.startsWith('up ')) return 'UP';
  if (t.includes('vtjl')) return 'VTJL';
  return null;
}

function devImportarDesdeTexto() {
  const taller = document.getElementById('devPegarTaller').value;
  const texto = document.getElementById('devPegarTexto').value;
  const msg = document.getElementById('devPegarMsg');

  if (!texto.trim()) {
    msg.style.color = '#dc2626';
    msg.textContent = 'Pegá primero las filas copiadas de la tabla del sistema.';
    return;
  }

  const lineas = texto.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  let agregados = 0;
  let ignorados = 0;
  let excluidosPorRango = 0;
  let rangosInvalidos = 0;
  let solapados = 0;

  lineas.forEach(linea => {
    const cols = linea.split('\t').map(c => c.trim());
    if (cols.length < 3) return;

    const categoria = devNormalizarCategoria(cols[0]);
    if (!categoria) return; // salta encabezado "Tipo | Serie | ..."

    const serie = (cols[1] || '').toUpperCase();
    if (!serie) return;

    let rangoDesde = NaN;
    let rangoHasta = NaN;
    let convenioRaw = '';
    let estadoRaw = '';
    let proximoRaw = '';

    const rangoMatch = (cols[2] || '').match(/(\d[\d.,]*)\s*-\s*(\d[\d.,]*)/);
    if (rangoMatch) {
      rangoDesde = parseInt(rangoMatch[1].replace(/[.,]/g, ''), 10);
      rangoHasta = parseInt(rangoMatch[2].replace(/[.,]/g, ''), 10);
      convenioRaw = (cols[3] || '').toLowerCase();
      estadoRaw = (cols[4] || '').toLowerCase();
      proximoRaw = cols[5] || '';
    } else if (cols.length >= 4 && /^\d[\d.,]*$/.test(cols[2]) && /^\d[\d.,]*$/.test(cols[3])) {
      // Formato simple pegado desde Excel: Tipo | Serie | Desde | Hasta [| Convenio]
      rangoDesde = parseInt(cols[2].replace(/[.,]/g, ''), 10);
      rangoHasta = parseInt(cols[3].replace(/[.,]/g, ''), 10);
      convenioRaw = (cols[4] || '').toLowerCase();
    } else {
      return;
    }

    // Si viene columna Estado del sistema, ignorar Fuera de Stock y Abierto (0 libres)
    if (estadoRaw.includes('fuera de stock')) {
      ignorados++;
      return;
    }

    let desde = rangoDesde;
    let hasta = rangoHasta;

    if (estadoRaw.includes('abierto')) {
      const libresMatch = estadoRaw.match(/(\d+)\s*libre/);
      const libres = libresMatch ? parseInt(libresMatch[1], 10) : 0;
      if (libres <= 0) {
        ignorados++;
        return;
      }
      // Si el rango original del sistema no cumple 1-50 / 51-100, rechazar
      if (rangoDesde % 50 !== 1 || rangoHasta % 50 !== 0) {
        rangosInvalidos++;
        return;
      }
      const proxMatch = proximoRaw.match(/-\s*0*(\d+)\s*$/);
      desde = proxMatch ? parseInt(proxMatch[1], 10) : (rangoHasta - libres + 1);
    }

    // Detección automática de estado (Cerrado / Abierto) y validación de bloques de 50
    const analisis = devAnalizarRango(desde, hasta);
    if (!analisis.ok) {
      rangosInvalidos++;
      return;
    }

    const convenioProv = categoria === 'UP' && (convenioRaw.includes('prov') || cols[0].toLowerCase().includes('prov'));

    analisis.segmentos.forEach(seg => {
      if (devVerificarExclusion(categoria, serie, seg.desde, seg.hasta).excluido) {
        excluidosPorRango++;
        return;
      }
      const solapa = devBuscarSolapamiento(taller, categoria, serie, convenioProv, seg.desde, seg.hasta, null);
      if (solapa) {
        solapados++;
        return;
      }
      devState.items.push({
        id: devGenerarId(),
        taller,
        categoria,
        serie,
        convenioProv,
        estado: seg.estado,
        desde: seg.desde,
        hasta: seg.hasta
      });
      agregados++;
    });
  });

  devGuardar();
  devRender();

  const detalles = [];
  if (ignorados > 0) detalles.push(`ignorados Fuera de Stock / 0 libres: ${ignorados}`);
  if (excluidosPorRango > 0) detalles.push(`excluidos por rango: ${excluidosPorRango}`);
  if (solapados > 0) detalles.push(`duplicados/solapados omitidos: ${solapados}`);
  if (rangosInvalidos > 0) detalles.push(`rechazados por rango fuera de bloques de 50: ${rangosInvalidos}`);
  const extra = detalles.length ? ` (${detalles.join(' | ')})` : '';

  msg.style.color = agregados > 0 ? '#15803d' : '#b45309';
  msg.textContent = `✓ Importados: ${agregados} paquetes válidos${extra}.`;
  if (agregados > 0) {
    document.getElementById('devPegarTexto').value = '';
  }
}

/* --- Motor de unificación de rangos contiguos --- */
function devUnificarRangos(lista) {
  const grupos = new Map();

  lista.forEach(it => {
    const clave = `${it.taller}|${it.categoria}|${it.serie}|${it.convenioProv ? 'P' : 'N'}`;
    if (!grupos.has(clave)) grupos.set(clave, []);
    grupos.get(clave).push({
      taller: it.taller,
      categoria: it.categoria,
      serie: it.serie,
      convenioProv: !!it.convenioProv,
      desde: Number(it.desde),
      hasta: Number(it.hasta)
    });
  });

  const unificados = [];
  grupos.forEach(arr => {
    arr.sort((a, b) => a.desde - b.desde || a.hasta - b.hasta);
    const merged = [];
    arr.forEach(cur => {
      const prev = merged[merged.length - 1];
      if (prev && cur.desde <= prev.hasta + 1) {
        if (cur.hasta > prev.hasta) prev.hasta = cur.hasta;
      } else {
        merged.push(Object.assign({}, cur));
      }
    });
    merged.forEach(m => {
      m.cantidad = m.hasta - m.desde + 1;
      unificados.push(m);
    });
  });

  unificados.sort((a, b) => {
    const ordCat = (DEV_CAT_ORDEN[a.categoria] || 9) - (DEV_CAT_ORDEN[b.categoria] || 9);
    if (ordCat !== 0) return ordCat;
    const ordTaller = Number(a.taller) - Number(b.taller);
    if (ordTaller !== 0) return ordTaller;
    if (a.convenioProv !== b.convenioProv) return a.convenioProv ? 1 : -1;
    if (a.serie !== b.serie) return a.serie.localeCompare(b.serie);
    return a.desde - b.desde;
  });

  return unificados;
}

function devCalcularResumenes(itemsFuente) {
  const lista = Array.isArray(itemsFuente) ? itemsFuente : devState.items;
  const unificados = devUnificarRangos(lista);
  const cerradosItems = lista.filter(x => x.estado === 'cerrado');
  const cerradosUnificados = devUnificarRangos(cerradosItems);

  const abiertosItems = lista
    .filter(x => x.estado === 'abierto')
    .map(x => {
      const desde = Number(x.desde);
      const hasta = Number(x.hasta);
      return Object.assign({}, x, {
        desde,
        hasta,
        paqueteInicio: hasta - 49,
        cantidad: hasta - desde + 1
      });
    })
    .sort((a, b) => {
      const ordTaller = Number(a.taller) - Number(b.taller);
      if (ordTaller !== 0) return ordTaller;
      const ordCat = (DEV_CAT_ORDEN[a.categoria] || 9) - (DEV_CAT_ORDEN[b.categoria] || 9);
      if (ordCat !== 0) return ordCat;
      if (a.serie !== b.serie) return a.serie.localeCompare(b.serie);
      return a.desde - b.desde;
    });

  const totalPaquetesAbiertos = abiertosItems.length;
  const totalObleasAbiertas = abiertosItems.reduce((acc, x) => acc + x.cantidad, 0);

  let totalPaquetesCerrados = 0;
  let totalObleasCerradas = 0;
  cerradosUnificados.forEach(c => {
    c.paquetes = c.cantidad / 50;
    totalPaquetesCerrados += c.paquetes;
    totalObleasCerradas += c.cantidad;
  });

  const porCat = {
    Mercosur: unificados.filter(x => x.categoria === 'Mercosur'),
    UP: unificados.filter(x => x.categoria === 'UP'),
    VTJL: unificados.filter(x => x.categoria === 'VTJL')
  };

  const totMercosur = porCat.Mercosur.reduce((a, b) => a + b.cantidad, 0);
  const totUP = porCat.UP.reduce((a, b) => a + b.cantidad, 0);
  const totVTJL = porCat.VTJL.reduce((a, b) => a + b.cantidad, 0);
  const totGeneral = totMercosur + totUP + totVTJL;

  return {
    unificados,
    porCat,
    totMercosur,
    totUP,
    totVTJL,
    totGeneral,
    cerradosUnificados,
    totalPaquetesCerrados,
    totalObleasCerradas,
    abiertosItems,
    totalPaquetesAbiertos,
    totalObleasAbiertas
  };
}

function devRender() {
  const res = devCalcularResumenes();
  const hayFiltro = devFiltroTallerActual && devFiltroTallerActual !== 'TODOS';
  const itemsFiltrados = hayFiltro
    ? devState.items.filter(x => x.taller === devFiltroTallerActual)
    : devState.items;
  const resVista = hayFiltro ? devCalcularResumenes(itemsFiltrados) : res;
  const codAud = devState.codAuditoria || '120';
  const anio = devState.anio || String(new Date().getFullYear());
  devSincronizarSelectsFiltro();

  // 1. Resumen numérico superior
  const elTotObleas = document.getElementById('devStatTotalObleas');
  const elTotCerrados = document.getElementById('devStatCerrados');
  const elTotAbiertos = document.getElementById('devStatAbiertos');
  const elTotMerc = document.getElementById('devStatMercosur');
  const elTotUpVtjl = document.getElementById('devStatUpVtjl');
  if (elTotObleas) elTotObleas.textContent = devFormatearEntero(res.totGeneral);
  if (elTotCerrados) {
    const paqStr = Number.isInteger(res.totalPaquetesCerrados)
      ? res.totalPaquetesCerrados
      : res.totalPaquetesCerrados.toFixed(1);
    elTotCerrados.textContent = `${paqStr} paq. (${devFormatearEntero(res.totalObleasCerradas)})`;
  }
  if (elTotAbiertos) {
    elTotAbiertos.textContent = `${res.totalPaquetesAbiertos} paq. (${devFormatearEntero(res.totalObleasAbiertas)})`;
  }
  if (elTotMerc) elTotMerc.textContent = devFormatearEntero(res.totMercosur);
  if (elTotUpVtjl) elTotUpVtjl.textContent = `${devFormatearEntero(res.totUP)} / ${devFormatearEntero(res.totVTJL)}`;

  // 1b. Semáforo de avance por taller (editable con checkbox de Finalizado)
  const statusEl = document.getElementById('devEstadoTalleres');
  if (statusEl) {
    const talleres = devObtenerTalleres();
    const finalizadosSet = new Set(devState.talleresFinalizados || []);
    let finalizadosCount = 0;

    const pillsHtml = talleres.map(t => {
      const itemsT = devState.items.filter(x => x.taller === t.codigo);
      const obleasT = itemsT.reduce((acc, x) => acc + (Number(x.hasta) - Number(x.desde) + 1), 0);
      const esFinalizado = finalizadosSet.has(t.codigo);
      const tieneCarga = itemsT.length > 0;
      if (esFinalizado) finalizadosCount++;

      const estadoCls = esFinalizado ? 'finalizado' : (tieneCarga ? 'en-carga' : 'pendiente');
      const activoCls = devFiltroTallerActual === t.codigo ? ' activo' : '';
      const detalle = esFinalizado
        ? (tieneCarga ? `${devFormatearEntero(obleasT)} obl.` : 'Sin devoluciones')
        : (tieneCarga ? `En carga (${devFormatearEntero(obleasT)} obl.)` : 'Pendiente');

      return `<div class="dev-taller-pill ${estadoCls}${activoCls}" onclick="devClickChipTaller('${escapeAttr(t.codigo)}')" title="${escapeAttr(t.nombre)} — Tildá la casilla para marcar como finalizado; clic en el texto para seleccionar/filtrar">
        <input type="checkbox" ${esFinalizado ? 'checked' : ''} onclick="event.stopPropagation()" onchange="devToggleTallerFinalizado('${escapeAttr(t.codigo)}', this.checked)" title="Marcar ${escapeAttr(t.codigo)} como finalizado" />
        <span>${escapeHtml(t.codigo)} · ${detalle}</span>
      </div>`;
    }).join('');

    statusEl.innerHTML = `
      <div class="dev-talleres-status-hdr">Avance por taller (${finalizadosCount} de ${talleres.length} finalizados — tildá la casilla al terminar cada taller; clic en el código para filtrar):</div>
      <div class="dev-talleres-chips">${pillsHtml}</div>`;
  }

  // 2. Apartado de Paquetes Cerrados (respeta filtro por taller)
  const cerradosWrap = document.getElementById('devCerradosWrap');
  if (cerradosWrap) {
    if (resVista.cerradosUnificados.length === 0) {
      cerradosWrap.innerHTML = `<div style="text-align:center; color:#6b7280; padding:12px;">${hayFiltro ? 'No hay paquetes cerrados para el taller filtrado.' : 'No hay paquetes cerrados cargados todavía.'}</div>`;
    } else {
      const filasCerr = resVista.cerradosUnificados.map(c => {
        const paqStr = Number.isInteger(c.paquetes) ? c.paquetes : c.paquetes.toFixed(2);
        return `<tr>
          <td><strong>${escapeHtml(codAud + '/' + c.taller)}</strong></td>
          <td>${escapeHtml(devEtiquetaCategoria(c.categoria, c.serie, c.convenioProv))}</td>
          <td class="num">${devFormatearEntero(c.desde)}</td>
          <td class="num">${devFormatearEntero(c.hasta)}</td>
          <td class="num"><strong>${paqStr}</strong></td>
          <td class="num">${devFormatearEntero(c.cantidad)}</td>
        </tr>`;
      }).join('');

      const paqTotStr = Number.isInteger(resVista.totalPaquetesCerrados)
        ? resVista.totalPaquetesCerrados
        : resVista.totalPaquetesCerrados.toFixed(2);

      cerradosWrap.innerHTML = `
        <table class="dev-table">
          <thead>
            <tr>
              <th>cód.Audit/TRT</th>
              <th>Categoría / Serie</th>
              <th class="num">Desde</th>
              <th class="num">Hasta</th>
              <th class="num">Paquetes (x50)</th>
              <th class="num">Obleas</th>
            </tr>
          </thead>
          <tbody>
            ${filasCerr}
            <tr class="dev-row-subtotal">
              <td colspan="4"><strong>TOTAL PAQUETES CERRADOS</strong></td>
              <td class="num"><strong>${paqTotStr}</strong></td>
              <td class="num"><strong>${devFormatearEntero(resVista.totalObleasCerradas)}</strong></td>
            </tr>
          </tbody>
        </table>`;
    }
  }

  // 2b. Apartado de Paquetes Abiertos (Sobrantes a contar, respeta filtro por taller)
  const abiertosWrap = document.getElementById('devAbiertosWrap');
  if (abiertosWrap) {
    if (resVista.abiertosItems.length === 0) {
      abiertosWrap.innerHTML = `<div style="text-align:center; color:#6b7280; padding:12px;">${hayFiltro ? 'No hay paquetes abiertos para el taller filtrado.' : 'No hay paquetes abiertos cargados todavía.'}</div>`;
    } else {
      const filasAb = resVista.abiertosItems.map(a => `
        <tr>
          <td><strong>${escapeHtml(codAud + '/' + a.taller)}</strong></td>
          <td>${escapeHtml(devEtiquetaCategoria(a.categoria, a.serie, a.convenioProv))}</td>
          <td class="num">${devFormatearEntero(a.paqueteInicio)} – ${devFormatearEntero(a.hasta)}</td>
          <td class="num"><strong>${devFormatearEntero(a.cantidad)}</strong> <span class="dev-rango-sobrante">(del ${devFormatearEntero(a.desde)} al ${devFormatearEntero(a.hasta)})</span></td>
        </tr>`).join('');

      abiertosWrap.innerHTML = `
        <table class="dev-table">
          <thead>
            <tr>
              <th>cód.Audit/TRT</th>
              <th>Categoría / Serie</th>
              <th class="num">Paquete original (x50)</th>
              <th class="num">Sobrantes</th>
            </tr>
          </thead>
          <tbody>
            ${filasAb}
            <tr class="dev-row-subtotal">
              <td colspan="3"><strong>TOTAL PAQUETES ABIERTOS (${resVista.totalPaquetesAbiertos} ${resVista.totalPaquetesAbiertos === 1 ? 'paquete' : 'paquetes'})</strong></td>
              <td class="num"><strong>${devFormatearEntero(resVista.totalObleasAbiertas)} obleas</strong></td>
            </tr>
          </tbody>
        </table>`;
    }
  }

  // 3. Vista Previa del Anexo (Rangos unificados, respeta filtro por taller; el Excel siempre exporta todos)
  const anexoWrap = document.getElementById('devAnexoWrap');
  if (anexoWrap) {
    if (resVista.unificados.length === 0) {
      anexoWrap.innerHTML = `<div style="text-align:center; color:#6b7280; padding:14px;">${hayFiltro ? 'No hay paquetes cargados para el taller filtrado.' : 'Cargá paquetes arriba para ver el Anexo unificado.'}</div>`;
    } else {
      const renderBloque = (rows, labelTotal, totalVal) => {
        const htmlRows = rows.map(r => `
          <tr>
            <td class="center"><strong>${escapeHtml(codAud + '/' + r.taller)}</strong></td>
            <td>${escapeHtml(devEtiquetaCategoria(r.categoria, r.serie, r.convenioProv))}</td>
            <td class="num">${devFormatearEntero(r.desde)}</td>
            <td class="num">${devFormatearEntero(r.hasta)}</td>
            <td class="num">${devFormatearEntero(r.cantidad)}</td>
          </tr>`).join('');
        return htmlRows + `
          <tr class="dev-row-subtotal">
            <td></td>
            <td colspan="3"><strong>${labelTotal}</strong></td>
            <td class="num"><strong>${devFormatearEntero(totalVal)}</strong></td>
          </tr>`;
      };

      const avisoFiltro = hayFiltro
        ? `<div style="font-size:0.8rem; color:#1e40af; margin-top:4px;">Vista filtrada: ${escapeHtml(devNombreTaller(devFiltroTallerActual))} (al exportar a Excel se incluyen todos los talleres)</div>`
        : '';

      anexoWrap.innerHTML = `
        <div class="dev-anexo-titulo">
          <div><strong>ANEXO</strong></div>
          <div><strong>AUDITORÍA ${escapeHtml(codAud)} - CANJE OBLEAS Y CERTIFICADOS AÑO ${escapeHtml(anio)} A LOS TRT POR ESTAR FUERA DE VIGENCIA</strong></div>
          ${avisoFiltro}
        </div>
        <table class="dev-table">
          <thead>
            <tr>
              <th class="center">cód.Audit/TRT</th>
              <th>cat.</th>
              <th class="num">desde</th>
              <th class="num">hasta</th>
              <th class="num">cantidad</th>
            </tr>
          </thead>
          <tbody>
            ${renderBloque(resVista.porCat.Mercosur, 'TOTAL MERCOSUR', resVista.totMercosur)}
            ${renderBloque(resVista.porCat.UP, 'TOTAL UNIDADES PARTICULARES', resVista.totUP)}
            ${renderBloque(resVista.porCat.VTJL, 'TOTAL VTJL', resVista.totVTJL)}
            <tr class="dev-row-grandtotal">
              <td colspan="4"><strong>TOTAL OBLEAS CANJEADAS</strong></td>
              <td class="num"><strong>${devFormatearEntero(resVista.totGeneral)}</strong></td>
            </tr>
          </tbody>
        </table>`;
    }
  }

  // 4. Listado de paquetes cargados (para editar / eliminar individualmente o en lote con Shift+Clic)
  const itemsWrap = document.getElementById('devItemsWrap');
  const btnElimSel = document.getElementById('devBtnEliminarSeleccion');
  if (itemsWrap) {
    // Limpiar IDs seleccionados que ya no existan
    const idsExistentes = new Set(devState.items.map(x => x.id));
    devSeleccionados.forEach(id => {
      if (!idsExistentes.has(id)) devSeleccionados.delete(id);
    });

    if (devState.items.length === 0) {
      devUltimoOrdenIds = [];
      devUltimoIndiceClick = null;
      itemsWrap.innerHTML = '<div style="text-align:center; color:#6b7280; padding:12px;">Sin paquetes cargados.</div>';
    } else {
      const filtrados = devFiltroTallerActual && devFiltroTallerActual !== 'TODOS'
        ? devState.items.filter(x => x.taller === devFiltroTallerActual)
        : devState.items;

      if (filtrados.length === 0) {
        devUltimoOrdenIds = [];
        devUltimoIndiceClick = null;
        itemsWrap.innerHTML = '<div style="text-align:center; color:#6b7280; padding:12px;">No hay paquetes cargados para el taller filtrado.</div>';
      } else {
      const ordenados = [...filtrados].sort((a, b) => {
        const c = (DEV_CAT_ORDEN[a.categoria] || 9) - (DEV_CAT_ORDEN[b.categoria] || 9);
        if (c !== 0) return c;
        const t = Number(a.taller) - Number(b.taller);
        if (t !== 0) return t;
        return Number(a.desde) - Number(b.desde);
      });

      devUltimoOrdenIds = ordenados.map(x => x.id);
      const todosMarcados = ordenados.length > 0 && ordenados.every(x => devSeleccionados.has(x.id));
      const algunosMarcados = !todosMarcados && ordenados.some(x => devSeleccionados.has(x.id));

      itemsWrap.innerHTML = `
        <table class="dev-table">
          <thead>
            <tr>
              <th class="center" style="width:38px;">
                <input type="checkbox" id="devCheckAll" ${todosMarcados ? 'checked' : ''} onchange="devToggleSeleccionarTodos(this.checked)" title="Seleccionar todos los visibles" />
              </th>
              <th>Taller</th>
              <th>Categoría</th>
              <th>Estado</th>
              <th class="num">Desde</th>
              <th class="num">Hasta</th>
              <th class="num">Obleas</th>
              <th class="center" style="width:90px;">Acciones</th>
            </tr>
          </thead>
          <tbody>
            ${ordenados.map((it, idx) => {
              const cant = Number(it.hasta) - Number(it.desde) + 1;
              const badge = it.estado === 'cerrado'
                ? '<span class="dev-badge-cerrado">Cerrado</span>'
                : '<span class="dev-badge-abierto">Abierto</span>';
              const obleasHtml = it.estado === 'abierto'
                ? `${devFormatearEntero(cant)} <span class="dev-rango-sobrante">(del ${devFormatearEntero(it.desde)} al ${devFormatearEntero(it.hasta)})</span>`
                : devFormatearEntero(cant);
              const seleccionado = devSeleccionados.has(it.id);
              const clases = [];
              if (it.id === devEditandoId) clases.push('dev-row-editing');
              if (seleccionado) clases.push('dev-row-selected');
              const rowCls = clases.length ? ` class="${clases.join(' ')}"` : '';
              return `<tr${rowCls}>
                <td class="center">
                  <input type="checkbox" ${seleccionado ? 'checked' : ''} onclick="devToggleSeleccionFila(event, ${idx}, '${escapeAttr(it.id)}')" title="Clic o Shift+Clic para seleccionar rango" />
                </td>
                <td>${escapeHtml(codAud + '/' + it.taller)}</td>
                <td>${escapeHtml(devEtiquetaCategoria(it.categoria, it.serie, it.convenioProv))}</td>
                <td>${badge}</td>
                <td class="num">${devFormatearEntero(it.desde)}</td>
                <td class="num">${devFormatearEntero(it.hasta)}</td>
                <td class="num">${obleasHtml}</td>
                <td class="center">
                  <button type="button" class="dev-btn-icon dev-btn-edit" onclick="devEditarItem('${escapeAttr(it.id)}')" title="Editar">✎</button>
                  <button type="button" class="dev-btn-icon dev-btn-del" onclick="devEliminarItem('${escapeAttr(it.id)}')" title="Eliminar">✕</button>
                </td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>`;

      const chkAll = document.getElementById('devCheckAll');
      if (chkAll) chkAll.indeterminate = algunosMarcados;
      }
    }
  }

  if (btnElimSel) {
    const n = devSeleccionados.size;
    btnElimSel.textContent = `Eliminar seleccionados (${n})`;
    btnElimSel.disabled = n === 0;
  }
}

async function devExportarExcel() {
  if (typeof ExcelJS === 'undefined') {
    alert('No se pudo cargar la librería de Excel. Verificá tu conexión a internet.');
    return;
  }

  const res = devCalcularResumenes();
  if (res.unificados.length === 0) {
    alert('No hay paquetes cargados para exportar.');
    return;
  }

  const codAud = devState.codAuditoria || '120';
  const anio = devState.anio || String(new Date().getFullYear());

  const wb = new ExcelJS.Workbook();
  wb.calcProperties.fullCalcOnLoad = true;

  // ==================== HOJA 1: ANEXO CANJES ====================
  const ws = wb.addWorksheet('Anexo Canjes');
  ws.columns = [
    { width: 4 },  // A (margen izquierdo como en el modelo)
    { width: 16 }, // B: cód.Audit/TRT
    { width: 24 }, // C: cat.
    { width: 14 }, // D: desde
    { width: 14 }, // E: hasta
    { width: 14 }  // F: cantidad
  ];

  const bordeFino = {
    top: { style: 'thin', color: { argb: 'FF000000' } },
    left: { style: 'thin', color: { argb: 'FF000000' } },
    bottom: { style: 'thin', color: { argb: 'FF000000' } },
    right: { style: 'thin', color: { argb: 'FF000000' } }
  };

  const bordeMedio = {
    top: { style: 'medium', color: { argb: 'FF000000' } },
    left: { style: 'thin', color: { argb: 'FF000000' } },
    bottom: { style: 'medium', color: { argb: 'FF000000' } },
    right: { style: 'thin', color: { argb: 'FF000000' } }
  };

  const fillGris = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9D9D9' } };
  const fillGrisOscuro = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFBFBFBF' } };

  // Fila 1: ANEXO
  ws.mergeCells('B1:F1');
  const c1 = ws.getCell('B1');
  c1.value = 'ANEXO';
  c1.font = { name: 'Arial', size: 11, bold: true };
  c1.alignment = { horizontal: 'center', vertical: 'middle' };
  ws.getRow(1).height = 22;

  // Fila 2: Título
  ws.mergeCells('B2:F2');
  const c2 = ws.getCell('B2');
  c2.value = `AUDITORÍA ${codAud} - CANJE OBLEAS Y CERTIFICADOS AÑO ${anio} A LOS TRT POR ESTAR FUERA DE VIGENCIA`;
  c2.font = { name: 'Arial', size: 10, bold: true };
  c2.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
  ws.getRow(2).height = 30;

  // Fila 3: Encabezados
  const headers = ['cód.Audit/TRT', 'cat.', 'desde', 'hasta', 'cantidad'];
  const rHead = ws.getRow(3);
  headers.forEach((h, i) => {
    const cell = rHead.getCell(i + 2);
    cell.value = h;
    cell.font = { name: 'Arial', size: 10, bold: true };
    cell.fill = fillGris;
    cell.border = bordeFino;
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
  });
  rHead.height = 20;

  let r = 4;
  const escribirBloque = (rows, labelSubtotal, totalVal) => {
    const startRow = r;
    rows.forEach(item => {
      const row = ws.getRow(r);
      row.getCell(2).value = `${codAud}/${item.taller}`;
      row.getCell(2).font = { name: 'Arial', size: 10, bold: true };
      row.getCell(2).alignment = { horizontal: 'center', vertical: 'middle' };

      row.getCell(3).value = devEtiquetaCategoria(item.categoria, item.serie, item.convenioProv);
      row.getCell(3).font = { name: 'Arial', size: 10 };
      row.getCell(3).alignment = { horizontal: 'center', vertical: 'middle' };

      row.getCell(4).value = item.desde;
      row.getCell(4).font = { name: 'Arial', size: 10 };
      row.getCell(4).numFmt = '#,##0';
      row.getCell(4).alignment = { horizontal: 'right', vertical: 'middle' };

      row.getCell(5).value = item.hasta;
      row.getCell(5).font = { name: 'Arial', size: 10 };
      row.getCell(5).numFmt = '#,##0';
      row.getCell(5).alignment = { horizontal: 'right', vertical: 'middle' };

      row.getCell(6).value = { formula: `E${r}-D${r}+1`, result: item.cantidad };
      row.getCell(6).font = { name: 'Arial', size: 10 };
      row.getCell(6).numFmt = '#,##0';
      row.getCell(6).alignment = { horizontal: 'center', vertical: 'middle' };

      for (let c = 2; c <= 6; c++) row.getCell(c).border = bordeFino;
      r++;
    });

    const endRow = r - 1;
    const rTot = ws.getRow(r);
    ws.mergeCells(`C${r}:E${r}`);
    rTot.getCell(2).value = '';
    rTot.getCell(3).value = labelSubtotal;
    rTot.getCell(3).font = { name: 'Arial', size: 10, bold: true };
    rTot.getCell(3).alignment = { horizontal: 'left', vertical: 'middle' };

    rTot.getCell(6).value = rows.length > 0
      ? { formula: `SUM(F${startRow}:F${endRow})`, result: totalVal }
      : 0;
    rTot.getCell(6).font = { name: 'Arial', size: 10, bold: true };
    rTot.getCell(6).numFmt = '#,##0';
    rTot.getCell(6).alignment = { horizontal: 'center', vertical: 'middle' };

    for (let c = 2; c <= 6; c++) {
      rTot.getCell(c).fill = fillGris;
      rTot.getCell(c).border = bordeMedio;
    }
    const subtotalRowNum = r;
    r++;
    return subtotalRowNum;
  };

  const rowTotMerc = escribirBloque(res.porCat.Mercosur, 'TOTAL MERCOSUR', res.totMercosur);
  const rowTotUP = escribirBloque(res.porCat.UP, 'TOTAL UNIDADES PARTICULARES', res.totUP);
  const rowTotVTJL = escribirBloque(res.porCat.VTJL, 'TOTAL VTJL', res.totVTJL);

  // Fila final: TOTAL OBLEAS CANJEADAS
  const rGrand = ws.getRow(r);
  ws.mergeCells(`B${r}:E${r}`);
  rGrand.getCell(2).value = 'TOTAL OBLEAS CANJEADAS';
  rGrand.getCell(2).font = { name: 'Arial', size: 10, bold: true };
  rGrand.getCell(2).alignment = { horizontal: 'left', vertical: 'middle' };

  rGrand.getCell(6).value = {
    formula: `F${rowTotMerc}+F${rowTotUP}+F${rowTotVTJL}`,
    result: res.totGeneral
  };
  rGrand.getCell(6).font = { name: 'Arial', size: 10, bold: true };
  rGrand.getCell(6).numFmt = '#,##0';
  rGrand.getCell(6).alignment = { horizontal: 'center', vertical: 'middle' };

  for (let c = 2; c <= 6; c++) {
    rGrand.getCell(c).border = bordeMedio;
  }
  rGrand.getCell(6).fill = fillGrisOscuro;

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const nombreArchivo = `AR ${codAud} Anexo canjes ${anio}.xlsx`;

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombreArchivo;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function devImprimirChecklist() {
  const filtro = devFiltroTallerActual && devFiltroTallerActual !== 'TODOS' ? devFiltroTallerActual : null;
  const itemsBase = filtro
    ? devState.items.filter(x => x.taller === filtro)
    : devState.items;

  if (itemsBase.length === 0) {
    alert(filtro
      ? 'No hay paquetes cargados para el taller filtrado.'
      : 'No hay paquetes cargados para imprimir el checklist.');
    return;
  }

  const codAud = devState.codAuditoria || '120';
  const anio = devState.anio || String(new Date().getFullYear());
  const fechaHoy = typeof formatearFechaAR === 'function' && typeof obtenerHoyISO === 'function'
    ? formatearFechaAR(obtenerHoyISO())
    : '';
  const alcanceTexto = filtro ? `Taller: ${devNombreTaller(filtro)}` : 'Todos los talleres cargados';

  const abiertos = itemsBase
    .filter(x => x.estado === 'abierto')
    .map(x => ({
      taller: x.taller,
      categoria: x.categoria,
      serie: x.serie,
      convenioProv: !!x.convenioProv,
      desde: Number(x.desde),
      hasta: Number(x.hasta),
      paqueteInicio: Number(x.hasta) - 49,
      cantidad: Number(x.hasta) - Number(x.desde) + 1
    }))
    .sort((a, b) => Number(a.taller) - Number(b.taller) || (DEV_CAT_ORDEN[a.categoria] || 9) - (DEV_CAT_ORDEN[b.categoria] || 9) || a.desde - b.desde);

  const cerrados = devUnificarRangos(itemsBase.filter(x => x.estado === 'cerrado')).map(c => Object.assign({}, c, {
    paquetes: c.cantidad / 50
  }));

  const totAbObleas = abiertos.reduce((acc, x) => acc + x.cantidad, 0);
  const totCePaq = cerrados.reduce((acc, x) => acc + x.paquetes, 0);
  const totCeObleas = cerrados.reduce((acc, x) => acc + x.cantidad, 0);
  const totGeneral = totAbObleas + totCeObleas;

  const htmlAbiertos = abiertos.length === 0
    ? '<p style="font-size:9pt; color:#444;">Sin paquetes abiertos.</p>'
    : `<table class="canjes-print-table">
        <thead>
          <tr>
            <th class="chk">✓</th>
            <th>cód.Audit/TRT</th>
            <th>Categoría / Serie</th>
            <th class="num">Paquete original (x50)</th>
            <th class="num">Sobrantes a contar</th>
          </tr>
        </thead>
        <tbody>
          ${abiertos.map(a => `
            <tr>
              <td class="chk">☐</td>
              <td><strong>${escapeHtml(codAud + '/' + a.taller)}</strong></td>
              <td>${escapeHtml(devEtiquetaCategoria(a.categoria, a.serie, a.convenioProv))}</td>
              <td class="num">${devFormatearEntero(a.paqueteInicio)} – ${devFormatearEntero(a.hasta)}</td>
              <td class="num"><strong>${devFormatearEntero(a.cantidad)}</strong> (del ${devFormatearEntero(a.desde)} al ${devFormatearEntero(a.hasta)})</td>
            </tr>`).join('')}
          <tr class="tot">
            <td colspan="4">TOTAL PAQUETES ABIERTOS (${abiertos.length})</td>
            <td class="num">${devFormatearEntero(totAbObleas)} obleas</td>
          </tr>
        </tbody>
      </table>`;

  const htmlCerrados = cerrados.length === 0
    ? '<p style="font-size:9pt; color:#444;">Sin paquetes cerrados.</p>'
    : `<table class="canjes-print-table">
        <thead>
          <tr>
            <th class="chk">✓</th>
            <th>cód.Audit/TRT</th>
            <th>Categoría / Serie</th>
            <th class="num">Desde</th>
            <th class="num">Hasta</th>
            <th class="num">Paq. (x50)</th>
            <th class="num">Obleas</th>
          </tr>
        </thead>
        <tbody>
          ${cerrados.map(c => `
            <tr>
              <td class="chk">☐</td>
              <td><strong>${escapeHtml(codAud + '/' + c.taller)}</strong></td>
              <td>${escapeHtml(devEtiquetaCategoria(c.categoria, c.serie, c.convenioProv))}</td>
              <td class="num">${devFormatearEntero(c.desde)}</td>
              <td class="num">${devFormatearEntero(c.hasta)}</td>
              <td class="num"><strong>${Number.isInteger(c.paquetes) ? c.paquetes : c.paquetes.toFixed(2)}</strong></td>
              <td class="num">${devFormatearEntero(c.cantidad)}</td>
            </tr>`).join('')}
          <tr class="tot">
            <td colspan="5">TOTAL PAQUETES CERRADOS</td>
            <td class="num">${Number.isInteger(totCePaq) ? totCePaq : totCePaq.toFixed(2)}</td>
            <td class="num">${devFormatearEntero(totCeObleas)}</td>
          </tr>
        </tbody>
      </table>`;

  const area = document.getElementById('print-canjes-area');
  area.innerHTML = `
    <div class="canjes-print-page">
      <div class="canjes-print-header">
        <h2>CONTROL DE RECEPCIÓN FÍSICA DE OBLEAS — AUDITORÍA ${escapeHtml(codAud)} (AÑO ${escapeHtml(anio)})</h2>
        <div class="canjes-print-meta">${escapeHtml(alcanceTexto)}${fechaHoy ? ' · Fecha: ' + escapeHtml(fechaHoy) : ''}</div>
      </div>

      <div class="canjes-print-sec-title">1. Paquetes Abiertos (Sobrantes a contar)</div>
      ${htmlAbiertos}

      <div class="canjes-print-sec-title">2. Paquetes Cerrados (x50)</div>
      ${htmlCerrados}

      <div class="canjes-print-resumen">
        <span>Abiertos: ${abiertos.length} paq. (${devFormatearEntero(totAbObleas)} obl.)</span>
        <span>Cerrados: ${Number.isInteger(totCePaq) ? totCePaq : totCePaq.toFixed(2)} paq. (${devFormatearEntero(totCeObleas)} obl.)</span>
        <span>TOTAL A RECIBIR: ${devFormatearEntero(totGeneral)} obleas</span>
      </div>

      <div class="canjes-print-firmas">
        <div class="canjes-print-firma-col">Entregó (Taller)</div>
        <div class="canjes-print-firma-col">Recibió (Auditoría ${escapeHtml(codAud)})</div>
      </div>
    </div>`;

  const tituloAnterior = document.title;
  document.title = `Checklist_Recepcion_Canje_${anio}${filtro ? '_' + filtro : ''}`;
  document.body.classList.add('printing-canjes');
  window.print();
  document.body.classList.remove('printing-canjes');
  document.title = tituloAnterior;
}

devPoblarSelectsTalleres();
devSincronizarConfig();
devSincronizarExclusionesDOM();
devActualizarCamposFormulario();
devRender();
