import { camada, segurar } from './comum.js';
// Quadro de assinatura. Os traços usam largura 1000 e a altura proporcional ao quadro; no envio são ajustados para 1000 x 300.
const caixa = (ts) => { const xs = ts.flatMap((t) => t.filter((_, i) => i % 2 === 0)), ys = ts.flatMap((t) => t.filter((_, i) => i % 2)); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
export const tamanho = (ts) => ts.reduce((s, t) => s + t.length, 0);
// Encaixa e centraliza sem deformar; nunca aumenta mais que "max" vezes
export function ajustar(ts, L = 1000, A = 300, max = 2) {
  if (!ts.length) return [];
  const [x0, y0, x1, y1] = caixa(ts), m = 12, e = Math.min(max, (L - 2 * m) / Math.max(1, x1 - x0), (A - 2 * m) / Math.max(1, y1 - y0));
  const dx = (L - (x1 - x0) * e) / 2, dy = (A - (y1 - y0) * e) / 2;
  return ts.map((t) => t.map((n, i) => Math.round(i % 2 ? (n - y0) * e + dy : (n - x0) * e + dx)));
}
const trocar = (ts, novos) => ts.splice(0, ts.length, ...novos);
// Vale como assinatura? Conta o tamanho do desenho, não a quantidade de pontos: um X vale, um esbarrão não
export function vale(ts) {
  if (tamanho(ts) < 8) return false;
  const a = ajustar(ts), [x0, y0, x1, y1] = caixa(a); let c = 0;
  for (const t of a) for (let i = 2; i < t.length; i += 2) c += Math.hypot(t[i] - t[i - 2], t[i + 1] - t[i - 1]);
  return c > 210 && Math.max(x1 - x0, y1 - y0) > 105;
}
// Tira pontos que não mudam o desenho (Douglas-Peucker), para assinatura longa caber inteira
function simplificar(t, e) {
  const n = t.length / 2; if (n < 3) return t;
  const fica = new Set([0, n - 1]), ver = [[0, n - 1]];
  while (ver.length) {
    const [a, b] = ver.pop(), dx = t[2 * b] - t[2 * a], dy = t[2 * b + 1] - t[2 * a + 1], l = Math.hypot(dx, dy); let m = 0, k = -1;
    for (let i = a + 1; i < b; i++) { const px = t[2 * i] - t[2 * a], py = t[2 * i + 1] - t[2 * a + 1], d = l ? Math.abs(px * dy - py * dx) / l : Math.hypot(px, py); if (d > m) { m = d; k = i; } }
    if (m > e) { fica.add(k); ver.push([a, k], [k, b]); }
  }
  return [...fica].sort((x, y) => x - y).flatMap((i) => [t[2 * i], t[2 * i + 1]]);
}
const MAX = 3400;
function encolher(ts, menos) { for (let e = 1.5; tamanho(ts) > MAX * 0.7 && e < 30; e *= 1.5) for (const t of ts) if (t !== menos) t.splice(0, t.length, ...simplificar(t, e)); }

export function quadro(cv, ts, aoMudar, girado = () => false) {
  const g = cv.getContext('2d'); let atual = null, id = null, V = { k: 1, x: 0, y: 0 };
  const altura = () => (1000 * cv.clientHeight) / cv.clientWidth;
  // Se a tela mudou de tamanho, encolhe só na hora de mostrar; os traços guardados não mudam
  const ver = () => {
    if (atual) return; V = { k: 1, x: 0, y: 0 }; if (!ts.length) return;
    const [x0, y0, x1, y1] = caixa(ts); if (x0 >= 0 && y0 >= 0 && x1 <= 1000 && y1 <= altura()) return;
    const k = Math.min(1, 976 / Math.max(1, x1 - x0), (altura() - 24) / Math.max(1, y1 - y0)); V = { k, x: (1000 - (x1 - x0) * k) / 2 - x0 * k, y: (altura() - (y1 - y0) * k) / 2 - y0 * k };
  };
  const pintar = () => {
    if (!cv.clientWidth) return;
    ver(); const r = devicePixelRatio || 1, e = (cv.clientWidth * r) / 1000, X = (n) => (n * V.k + V.x) * e, Y = (n) => (n * V.k + V.y) * e; cv.width = cv.clientWidth * r; cv.height = cv.clientHeight * r;
    g.lineWidth = Math.max(2.4, cv.clientWidth / 200) * r; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#0a2a80';
    for (const t of ts) { g.beginPath(); g.moveTo(X(t[0]), Y(t[1])); for (let i = 2; i < t.length; i += 2) g.lineTo(X(t[i]), Y(t[i + 1])); if (t.length === 2) g.lineTo(X(t[0]) + 1, Y(t[1])); g.stroke(); }
    cv.parentElement.classList.toggle('vazia', !ts.length);
  };
  const ponto = (ev) => {
    const b = cv.getBoundingClientRect(), [x, y] = girado() ? [(ev.clientY - b.top) / b.height, (b.right - ev.clientX) / b.width] : [(ev.clientX - b.left) / b.width, (ev.clientY - b.top) / b.height];
    return [Math.round((Math.min(1, Math.max(0, x)) * 1000 - V.x) / V.k), Math.round((Math.min(1, Math.max(0, y)) * altura() - V.y) / V.k)];
  };
  const parado = (t) => { const [x0, y0, x1, y1] = caixa([t]); return Math.max(x1 - x0, y1 - y0) < 25; };
  cv.addEventListener('pointerdown', (e) => {
    if (atual) { if (!parado(atual)) return; ts.splice(ts.indexOf(atual), 1); atual = null; } // palma apoiada antes do dedo: descarta
    if (ts.length >= 200) return;
    e.preventDefault(); ver(); try { cv.setPointerCapture(e.pointerId); } catch { /* toque já solto */ } atual = ponto(e); id = e.pointerId; ts.push(atual); pintar();
  });
  cv.addEventListener('pointermove', (e) => {
    if (!atual || id !== e.pointerId) return; const [x, y] = ponto(e), n = atual.length; if (Math.hypot(x - atual[n - 2], y - atual[n - 1]) * V.k < 5) return;
    atual.push(x, y); if (tamanho(ts) > MAX) encolher(ts, atual.length > MAX / 2 ? null : atual); pintar();
  });
  const fim = (e) => { if (atual && id === e.pointerId) { atual = null; pintar(); aoMudar(); } };
  cv.addEventListener('pointerup', fim); cv.addEventListener('pointercancel', fim);
  new ResizeObserver(pintar).observe(cv); pintar();
  return pintar;
}

const I = { desfazer: 'M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3', refazer: 'M15 14l5-5-5-5M20 9H10a6 6 0 0 0 0 12h3', apagar: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6', ampliar: 'M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5' };
const botao = (a, t, so) => `<button type="button" class="ferr" data-${so ? 'f' : 'a'}="${a}" aria-label="${t}"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${I[a]}"/></svg>${so ? `<span>${t}</span>` : ''}</button>`;
export const areaAssinatura = () => `<div class="assina"><div class="linha"><h2 class="cresce">Assinatura do responsável</h2>${botao('desfazer', 'Desfazer')}${botao('apagar', 'Apagar')}</div><div class="papel"><canvas class="quadro" aria-label="Quadro para assinar com o dedo"></canvas><button type="button" class="ampliar" data-a="ampliar"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${I.ampliar}"/></svg>Tela cheia</button></div></div>`;

// Tela cheia: com o celular em pé, tudo aparece deitado para sobrar espaço
export function telaCheia(ts, aoFechar) {
  const d = document.createElement('dialog'), copia = ts.map((t) => [...t]), refeitos = []; let mudou = false;
  d.className = 'cheia'; d.setAttribute('aria-label', 'Assinatura em tela cheia');
  d.innerHTML = `<div class="giro"><div class="ferramentas"><button type="button" class="btn sec" data-f="cancelar">Cancelar</button><span class="cresce"></span>${botao('desfazer', 'Desfazer', 1)}${botao('refazer', 'Refazer', 1)}${botao('apagar', 'Apagar', 1)}<span class="cresce"></span><button type="button" class="btn" data-f="pronto">Pronto</button></div><div class="papel"><canvas class="quadro" aria-label="Quadro para assinar com o dedo"></canvas></div></div>`;
  const girado = () => innerHeight > innerWidth, virar = () => d.classList.toggle('girado', girado()), b = (f) => d.querySelector(`[data-f=${f}]`);
  const botoes = () => { b('desfazer').disabled = b('apagar').disabled = !copia.length; b('refazer').disabled = !refeitos.length; };
  virar(); document.body.append(d); camada(); d.showModal();
  const pintar = quadro(d.querySelector('canvas'), copia, () => { mudou = true; refeitos.length = 0; botoes(); }, girado); botoes();
  const F = {
    desfazer() { refeitos.push([copia.pop()]); }, refazer() { copia.push(...refeitos.pop()); }, apagar() { refeitos.push(copia.splice(0)); },
    cancelar() { mudou = false; d.close(); }, pronto() { d.close(); },
  };
  d.addEventListener('click', (e) => { const f = e.target.closest('[data-f]')?.dataset.f; if (!f) return; if (I[f]) mudou = true; F[f](); if (d.open) { pintar(); botoes(); } });
  addEventListener('resize', virar);
  // Voltar do celular guarda o que foi escrito; se a pessoa só tinha apagado, a assinatura de antes continua
  d.addEventListener('cancel', () => { if (!copia.length && ts.length) mudou = false; });
  const guardar = () => { if (mudou) trocar(ts, copia); aoFechar(mudou); mudou = null; };
  d.addEventListener('salvar', () => { guardar(); d.close(); });
  d.addEventListener('close', () => { removeEventListener('resize', virar); d.remove(); segurar(); if (mudou !== null) guardar(); });
}
