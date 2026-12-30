// Mapas: a equipe ao vivo no painel, a própria posição no app de campo e o imóvel de um cadastro.
import { esc, ico, camada, segurar, iniciais, alerta } from './comum.js';
let leitor;
const abrirLeitor = () => (leitor ||= Promise.all([import('/leaflet.js'), new Promise((ok, no) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/leaflet.css'; l.onload = ok; l.onerror = () => { l.remove(); no(); }; document.head.append(l); })]).then((r) => r[0]).catch((e) => { leitor = null; throw e; }));
const FALHA = 'Não consegui abrir o mapa. Confira a internet e tente de novo.';
const rota = (g) => `https://www.google.com/maps/search/?api=1&query=${g.lat},${g.lng}`;

async function novoMapa(div) {
  const L = await abrirLeitor(); div.classList.add('mapa');
  const m = L.map(div, { zoomControl: false }).setView([-23.55, -46.63], 10); m.attributionControl.setPrefix(false);
  L.control.zoom({ zoomInTitle: 'Aumentar', zoomOutTitle: 'Diminuir' }).addTo(m);
  // O serviço do mapa exige saber de que site vem o pedido; só o endereço do site é enviado
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, referrerPolicy: 'origin', attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' }).addTo(m);
  new ResizeObserver(() => m.invalidateSize({ animate: false })).observe(div);
  const marcas = new Map();
  return {
    m,
    por(id, g, { sigla, nome = '', classe = '', balao }) {
      let x = marcas.get(id); const html = `<span class="pino ${classe}">${esc(sigla)}${nome ? `<small>${esc(nome)}</small>` : ''}</span>`;
      if (!x) { x = { p: L.marker([g.lat, g.lng], { icon: L.divIcon({ className: '', iconSize: [0, 0], html }), title: nome, alt: nome }).addTo(m), c: L.circle([g.lat, g.lng], { radius: 0, weight: 1, color: '#0b63e5', fillOpacity: 0.1, interactive: false }).addTo(m), html }; marcas.set(id, x); }
      if (x.html !== html) { x.html = html; x.p.setIcon(L.divIcon({ className: '', iconSize: [0, 0], html })); }
      x.p.setLatLng([g.lat, g.lng]); x.c.setLatLng([g.lat, g.lng]).setRadius(Math.min(g.precisao || 0, 3000));
      if (balao) { if (x.p.getPopup()) x.p.setPopupContent(balao); else x.p.bindPopup(balao, { offset: [0, -14] }); }
      return x.p;
    },
    so(ids) { for (const [id, x] of marcas) if (!ids.has(id)) { x.p.remove(); x.c.remove(); marcas.delete(id); } },
    marca: (id) => marcas.get(id)?.p,
  };
}

// ---------- Painel: toda a equipe ----------
const hora = (ha) => new Date(Date.now() - ha * 1000).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
export function situacaoDe(p) {
  if (p.gps) return p.ha <= 150 ? ['vivo-on', 'Ao vivo'] : ['visto', p.ha < 3600 ? `Visto há ${Math.round(p.ha / 60)} min` : `Visto às ${hora(p.ha)}`];
  return ['', p.estado === 'desligada' ? 'Desligou a localização' : p.estado === 'bloqueada' ? 'Celular sem permissão' : 'Sem localização'];
}
let V = null;
export function vivo(el, dados, falha) {
  if (!el) return;
  if (!V) {
    V = { div: document.createElement('div'), lista: '', foco: null, visto: false };
    novoMapa(V.div).then((x) => { V.mapa = x; if (V.dados) pintarVivo(); }, () => { const c = V.div.parentNode; V = null; if (c) c.innerHTML = alerta(FALHA); });
  }
  const area = el.querySelector('.vivo-mapa'); if (V.div.parentNode !== area) { area.replaceChildren(V.div); V.lista = ''; V.foco = null; V.visto = false; V.mapa?.m.closePopup(); }
  V.el = el.querySelector('.vivo-lista'); V.falha = falha; if (dados?.pessoas) V.dados = dados.pessoas; else if (!V.lista) V.el.innerHTML = falha ? alerta(falha) : '<p class="vazio">Carregando…</p>';
  V.el.onclick = (e) => { const b = e.target.closest('[data-p]'); if (!b) return; V.foco = V.foco === b.dataset.p ? null : b.dataset.p; pintarVivo(); const k = V.mapa?.marca(V.foco); if (k) { V.mapa.m.setView(k.getLatLng(), Math.max(16, V.mapa.m.getZoom())); k.openPopup(); } else { V.mapa?.m.closePopup(); enquadrar(); } };
  if (dados?.pessoas) pintarVivo();
}
function enquadrar() { const c = (V.dados || []).filter((p) => p.gps).map((p) => [p.gps.lat, p.gps.lng]); if (c.length && V.mapa) { V.mapa.m.invalidateSize({ animate: false }); V.mapa.m.fitBounds(c, { padding: [60, 60], maxZoom: 16 }); V.visto = true; } }
function pintarVivo() {
  const ps = [...V.dados].sort((a, b) => (a.gps ? a.ha : 1e9) - (b.gps ? b.ha : 1e9) && (!!b.gps - !!a.gps || (b.ha <= 150) - (a.ha <= 150)) || a.nome.localeCompare(b.nome));
  if (V.foco && !ps.find((p) => p.id === V.foco)?.gps) V.foco = null;
  const html = (V.falha ? alerta(V.falha) : '') + (ps.map((p) => { const [c, t] = situacaoDe(p); return `<button type="button" class="cartao item linha" data-p="${p.id}" aria-pressed="${V.foco === p.id}"${p.gps ? '' : ' disabled'}><i class="ponto ${c}"></i><span class="cresce"><b>${esc(p.nome)}</b><small>${t}</small></span></button>`; }).join('') || '<p class="vazio">Nenhum cadastrista ainda.</p>');
  if (html !== V.lista) { const f = V.el.contains(document.activeElement) && document.activeElement.dataset.p, r = [V.el.scrollLeft, V.el.scrollTop]; V.el.innerHTML = V.lista = html; [V.el.scrollLeft, V.el.scrollTop] = r; if (f) V.el.querySelector(`[data-p="${f}"]`)?.focus({ preventScroll: true }); }
  if (!V.mapa) return;
  const com = ps.filter((p) => p.gps); V.mapa.so(new Set(com.map((p) => p.id)));
  for (const p of com) {
    const [c, t] = situacaoDe(p), k = V.mapa.por(p.id, p.gps, { sigla: iniciais(p.nome), nome: p.nome.split(' ')[0], classe: c === 'vivo-on' ? 'on' : '', balao: `<div class="balao"><b>${esc(p.nome)}</b><span>${t}${p.gps.precisao ? `, margem de ${p.gps.precisao} m` : ''}</span><a href="${rota(p.gps)}" target="_blank" rel="noopener noreferrer">Abrir no Google Maps</a></div>` });
    k.setZIndexOffset(p.id === V.foco ? 1000 : 0); if (p.id === V.foco) V.mapa.m.panTo(k.getLatLng());
  }
  if (!V.visto) enquadrar();
}

// ---------- Tela cheia: um ponto só ----------
export function mapaCheio(titulo, ponto, { sigla, classe, pe, vazio = '', aoTocar }) {
  const d = document.createElement('dialog'); let mapa, perto = false, g = ponto; d.className = 'previa'; d.setAttribute('aria-label', titulo);
  d.innerHTML = `<div class="previa-topo"><button type="button" class="bola" data-m="fechar" aria-label="Fechar">${ico('fechar')}</button><h2 class="cresce" tabindex="-1" autofocus>${esc(titulo)}</h2></div><div class="mapa-area"></div><div class="mapa-pe"></div>`;
  const area = d.querySelector('.mapa-area'), rodape = d.querySelector('.mapa-pe');
  const mostrar = async () => {
    rodape.innerHTML = pe(g);
    if (!g) { mapa = null; perto = false; area.innerHTML = `<p class="vazio">${typeof vazio === 'function' ? vazio() : vazio}</p>`; return; }
    if (!mapa) { const div = document.createElement('div'); area.replaceChildren(div); const vem = (mapa = novoMapa(div)); try { await vem; } catch { mapa = null; if (d.open) area.innerHTML = `<div class="vazio">${FALHA}</div>`; return; } }
    const x = await mapa; if (!g || !d.open) return; x.por('eu', g, { sigla, classe }); if (perto) x.m.panTo([g.lat, g.lng]); else { x.m.setView([g.lat, g.lng], 17); perto = true; }
  };
  d.addEventListener('click', (e) => { const b = e.target.closest('[data-m]')?.dataset.m; if (b === 'fechar') d.close(); else if (b) aoTocar(b); });
  d.addEventListener('close', () => { d.remove(); segurar(); });
  document.body.append(d); camada(); d.showModal(); mostrar();
  return { mover(n) { g = n; if (d.open) mostrar(); } };
}
export const mapaDoImovel = (nome, gps) => gps && mapaCheio(nome, gps, { sigla: '⌂', classe: 'casa', pe: (g) => `<p>Local marcado no cadastro${g.precisao ? `, com margem de ${Math.round(g.precisao)} m` : ''}.</p><a class="btn sec" href="${rota(g)}" target="_blank" rel="noopener noreferrer">Abrir no Google Maps</a>` });
