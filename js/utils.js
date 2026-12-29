/* ==================== UTILIDADES Y NAVEGACIÓN COMPARTIDA ==================== */
let seccionActiva = 'caja';

function mostrarSeccion(destino) {
  const cajaSec = document.getElementById('caja-chica-section');
  const movSec = document.getElementById('movilidad-section');
  const convSec = document.getElementById('convenios-section');
  const devSec = document.getElementById('devoluciones-section');
  const btnMov = document.getElementById('btnToggleMovilidad');
  const btnConv = document.getElementById('btnToggleConvenios');
  const btnDev = document.getElementById('btnToggleDevoluciones');
  const btnPdf = document.getElementById('btnGenerarPdf');

  if (destino === seccionActiva) {
    seccionActiva = 'caja';
  } else {
    seccionActiva = destino;
  }

  cajaSec.style.display = seccionActiva === 'caja' ? 'block' : 'none';
  movSec.style.display = seccionActiva === 'movilidad' ? 'block' : 'none';
  convSec.style.display = seccionActiva === 'convenios' ? 'block' : 'none';
  if (devSec) devSec.style.display = seccionActiva === 'devoluciones' ? 'block' : 'none';

  btnMov.textContent = seccionActiva === 'movilidad' ? '← Volver a Caja Chica' : 'Movilidad';
  btnConv.textContent = seccionActiva === 'convenios' ? '← Volver a Caja Chica' : 'Convenios';
  if (btnDev) btnDev.textContent = seccionActiva === 'devoluciones' ? '← Volver a Caja Chica' : 'Devoluciones Fin de Año';
  btnPdf.style.display = seccionActiva === 'caja' ? '' : 'none';

  if (seccionActiva === 'movilidad') movCargarPrevia();
  if (seccionActiva === 'convenios') convRender();
  if (seccionActiva === 'devoluciones' && typeof devRender === 'function') devRender();
}

function obtenerHoyISO() {
  const hoy = new Date();
  const yyyy = hoy.getFullYear();
  const mm = String(hoy.getMonth() + 1).padStart(2, '0');
  const dd = String(hoy.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function formatearFechaLarga(iso) {
  const meses = [
    'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
    'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'
  ];
  if (!iso) {
    const hoy = new Date();
    return `${hoy.getDate()} de ${meses[hoy.getMonth()]} de ${hoy.getFullYear()}`;
  }
  const p = iso.split('-');
  if (p.length !== 3) return iso;
  return `${parseInt(p[2], 10)} de ${meses[parseInt(p[1], 10) - 1]} de ${p[0]}`;
}

function formatearFechaAR(iso) {
  if (!iso) return '';
  const partes = iso.split('-');
  if (partes.length !== 3) return iso;
  return `${parseInt(partes[2], 10)}/${parseInt(partes[1], 10)}/${partes[0]}`;
}

function parsearImporte(valor) {
  if (valor === '' || valor === null || valor === undefined) return NaN;
  if (typeof valor === 'number') return valor;
  const limpio = String(valor).replace(/[$\s]/g, '').replace(',', '.');
  return parseFloat(limpio);
}

function formatearMonedaAR(valor) {
  const n = Number(valor) || 0;
  const negativo = n < 0;
  const abs = Math.abs(n).toFixed(2).split('.');
  const enteros = abs[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (negativo ? '-$ ' : '$ ') + enteros + ',' + abs[1];
}

function formatearMonedaExcel(valor) {
  const n = Number(valor) || 0;
  const negativo = n < 0;
  const abs = Math.abs(n).toFixed(2).split('.');
  const enteros = abs[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return (negativo ? '-$ ' : '$ ') + enteros + '.' + abs[1];
}

function escapeHtml(str) {
  return String(str || '').replace(/[&<>"']/g, s => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[s]));
}

function escapeAttr(str) {
  return escapeHtml(str);
}

/* ==================== REGISTRO PWA (SERVICE WORKER + INSTALACIÓN) ==================== */
let deferredInstallPrompt = null;

if ('serviceWorker' in navigator && window.location.protocol !== 'file:') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  deferredInstallPrompt = e;
  const btn = document.getElementById('btnInstalarPwa');
  if (btn) btn.style.display = '';
});

window.addEventListener('appinstalled', () => {
  deferredInstallPrompt = null;
  const btn = document.getElementById('btnInstalarPwa');
  if (btn) btn.style.display = 'none';
});

async function instalarPwa() {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  const btn = document.getElementById('btnInstalarPwa');
  if (btn) btn.style.display = 'none';
}
