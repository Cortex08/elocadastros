// Planilha interna de um contrato: colunas, busca, filtros, ordem, totais e tabelas salvas.
// Aqui só ficam as contas e o desenho; quem chama o servidor e guarda o estado é o painel.js.
import { esc, mostrar, dia, SITUACAO, ico, camada, segurar, alerta, focarCampo, ETAPAS } from './comum.js';

// [chave, título, tipo (n número, t texto, d data, s situação, b sim/não), largura em px]
export const COLUNAS = [
  ['numero', 'Nº', 'n', 78], ['feito_em', 'Data', 'd', 104], ['nome', 'Nome', 't', 220], ['cpf', 'CPF', 't', 150], ['rg', 'RG', 't', 120],
  ['nasc', 'Nascimento', 't', 116], ['tel', 'Telefone', 't', 140], ['email', 'E-mail', 't', 210], ['endresp', 'End. do responsável', 't', 210], ['nucleo', 'Núcleo', 't', 150],
  ['rua', 'Rua', 't', 190], ['casa', 'Casa', 't', 80], ['cep', 'CEP', 't', 104], ['cidade', 'Cidade', 't', 130], ['qtd', 'Moradores', 'n', 108],
  ['tipo', 'Tipo', 't', 112], ['ocup', 'Ocupação', 't', 112], ['unidades', 'Unidades', 'n', 104], ['familias', 'Famílias', 'n', 104], ['vinculo', 'Relação', 't', 270],
  ['desde', 'Desde', 't', 112], ['protocolo', 'Protocolo', 't', 130], ['hid', 'Hidrômetro', 't', 124], ['agua', 'Água', 't', 190], ['esgoto', 'Esgoto', 't', 140],
  ['docs', 'Documentos', 't', 270], ['situacao', 'Situação', 's', 118], ['assinado', 'Assinado', 'b', 104], ['cadastrista', 'Cadastrista', 't', 150], ['lat', 'Latitude', 'n', 112],
  ['lng', 'Longitude', 'n', 112],
];
export const PADRAO = ['numero', 'feito_em', 'nome', 'cpf', 'tel', 'nucleo', 'rua', 'casa', 'qtd', 'situacao'];
const POR = Object.fromEntries(COLUNAS.map((c) => [c[0], c]));
const SOMAVEIS = ['qtd', 'unidades', 'familias'];
export const nomeDe = (k) => POR[k]?.[1] || k;
const simples = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const numero = (v) => { const n = Number(String(v ?? '').replace(',', '.')); return String(v ?? '').trim() !== '' && Number.isFinite(n) ? n : null; };
const fmt = (n) => (Number.isInteger(n) ? n : Math.round(n * 100) / 100).toLocaleString('pt-BR');

// Valor de uma célula para ordenar e comparar (número, texto ou data ISO)
export function bruto(l, k) {
  const d = l.dados || {};
  switch (k) {
    case 'numero': return l.numero;
    case 'feito_em': return l.feito_em || '';
    case 'situacao': return SITUACAO[l.situacao] || '';
    case 'assinado': return l.assinado ? 'Sim' : 'Não';
    case 'cadastrista': return l.cadastrista || '';
    case 'nucleo': return d.nucleo || d.bairro || '';
    case 'rua': { const n = ', ' + d.numero; return d.rua?.endsWith(n) ? d.rua.slice(0, -n.length) : d.rua || ''; }
    case 'casa': return d.numero || '';
    case 'qtd': case 'unidades': case 'familias': return numero(d[k]);
    case 'lat': return l.gps?.lat ?? null;
    case 'lng': return l.gps?.lng ?? null;
    default: return d[k] ? mostrar(k, d[k]) : '';
  }
}
// O que aparece na célula
export function texto(l, k) {
  const v = bruto(l, k);
  if (k === 'feito_em') return v ? dia(v) : '';
  if (typeof v === 'number') return k === 'numero' ? String(v) : k === 'lat' || k === 'lng' ? v.toFixed(5) : fmt(v);
  return v ?? '';
}
const ehNum = (k) => POR[k]?.[2] === 'n';

// "5", ">2", "<=3", "2 a 4", "2..4": números; qualquer outra coisa vira busca de texto
function comparar(q) {
  const t = q.trim().replace(/,/g, '.');
  let m = t.match(/^(>=|<=|>|<|=)?\s*(-?\d+(?:\.\d+)?)$/);
  if (m) { const x = Number(m[2]); return { '>': (v) => v > x, '<': (v) => v < x, '>=': (v) => v >= x, '<=': (v) => v <= x }[m[1]] || ((v) => v === x); }
  m = t.match(/^(-?\d+(?:\.\d+)?)\s*(?:\.\.|a|até)\s*(-?\d+(?:\.\d+)?)$/i) || t.match(/^(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)$/);
  if (m) { const a = Math.min(Number(m[1]), Number(m[2])), b = Math.max(Number(m[1]), Number(m[2])); return (v) => v >= a && v <= b; }
  return null;
}
const FUNDO = new WeakMap();
const palheiro = (l) => { let s = FUNDO.get(l); if (!s) { s = simples(COLUNAS.map(([k]) => texto(l, k)).join(' | ')) + ' ' + String(l.dados?.cpf || '') + ' ' + String(l.dados?.tel || ''); FUNDO.set(l, s); } return s; };

export const filtrosVazios = () => ({ busca: '', situacao: '', nucleo: '', rua: '', cols: {} });
export const temFiltro = (f) => !!(f.busca || f.situacao || f.nucleo || f.rua || Object.values(f.cols).some(Boolean));
export function filtrar(linhas, f) {
  const busca = simples(f.busca).trim(), digitos = f.busca.replace(/\D/g, '');
  const cols = Object.entries(f.cols).filter(([k, q]) => q && POR[k]).map(([k, q]) => [k, ehNum(k) ? comparar(q) : null, simples(q).trim()]);
  return linhas.filter((l) => {
    if (f.situacao && l.situacao !== f.situacao) return false;
    if (f.nucleo && bruto(l, 'nucleo') !== f.nucleo) return false;
    if (f.rua && bruto(l, 'rua') !== f.rua) return false;
    if (busca && !(palheiro(l).includes(busca) || (digitos.length >= 3 && palheiro(l).includes(digitos)))) return false;
    for (const [k, cmp, q] of cols) {
      if (cmp) { const v = bruto(l, k); if (v === null || !cmp(v)) return false; } else if (!simples(texto(l, k)).includes(q)) return false;
    }
    return true;
  });
}
export function ordenar(linhas, [k, dir]) {
  if (!POR[k]) return linhas;
  const num = ehNum(k), pt = new Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' });
  return [...linhas].sort((a, b) => {
    const x = bruto(a, k), y = bruto(b, k);
    if (num) { if (x === null || x === undefined) return y === null || y === undefined ? 0 : 1; if (y === null || y === undefined) return -1; return (x - y) * dir; }
    return pt.compare(String(x), String(y)) * dir || a.numero - b.numero;
  });
}
export const distintos = (linhas, k, dentro) => [...new Set(linhas.filter(dentro || (() => true)).map((l) => bruto(l, k)).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));

export function contas(vis, colunas) {
  const por = (s) => vis.filter((l) => l.situacao === s).length;
  const somas = {};
  for (const k of colunas) if (SOMAVEIS.includes(k)) { const v = vis.map((l) => bruto(l, k)).filter((x) => x !== null); somas[k] = { soma: v.reduce((s, x) => s + x, 0), media: v.length ? v.reduce((s, x) => s + x, 0) / v.length : null, n: v.length }; }
  const mor = vis.map((l) => bruto(l, 'qtd')).filter((x) => x !== null).reduce((s, x) => s + x, 0);
  return { total: vis.length, aprovado: por('aprovado'), analise: por('analise'), corrigir: por('corrigir'), moradores: mor, somas };
}

// ---------- Vista: colunas, filtros e ordem juntos (é o que uma tabela salva guarda) ----------
export const vistaPadrao = () => ({ cols: [...PADRAO], f: filtrosVazios(), ordem: ['numero', -1] });
export function vistaDe(t) {
  const f = { ...filtrosVazios(), ...Object.fromEntries(['busca', 'situacao', 'nucleo', 'rua'].map((k) => [k, typeof t.filtros?.[k] === 'string' ? t.filtros[k] : ''])) };
  for (const [k, q] of Object.entries(t.filtros?.cols || {})) if (POR[k] && typeof q === 'string' && q) f.cols[k] = q;
  const o = t.filtros?.ordem;
  return { cols: COLUNAS.map((c) => c[0]).filter((k) => t.colunas.includes(k)), f, ordem: Array.isArray(o) && POR[o[0]] && (o[1] === 1 || o[1] === -1) ? [o[0], o[1]] : ['numero', -1] };
}
export const filtrosDe = (v) => ({ busca: v.f.busca, situacao: v.f.situacao, nucleo: v.f.nucleo, rua: v.f.rua, cols: Object.fromEntries(Object.entries(v.f.cols).filter(([, q]) => q)), ordem: v.ordem });
export const assinatura = (v) => JSON.stringify([v.cols, filtrosDe(v)]);

// ---------- Desenho ----------
export const faixa = (c, total, cols) => {
  const chip = (t, n, cls = '') => `<span class="g-num ${cls}"><b>${fmt(n)}</b>${t}</span>`;
  return `${chip(c.total === total ? ' cadastros' : ` de ${fmt(total)} cadastros`, c.total)}${chip(' moradores', c.moradores)}${chip(' aprovados', c.aprovado, 'aprovado')}${chip(' com alteração pendente', c.analise)}`;
};
export const grupoCols = (cols) => `<colgroup>${cols.map((k) => `<col style="width:${POR[k][3]}px">`).join('')}</colgroup>`;
export const larguraTotal = (cols) => cols.reduce((s, k) => s + POR[k][3], 0);
export function cabecalho(v) {
  const [ok, dir] = v.ordem;
  return `<tr>${v.cols.map((k) => `<th scope="col" class="${ehNum(k) ? 'n' : ''}" aria-sort="${ok === k ? (dir === 1 ? 'ascending' : 'descending') : 'none'}"><button type="button" data-a="ordenar" data-v="${k}">${esc(nomeDe(k))}<span class="seta" aria-hidden="true">${ok === k ? (dir === 1 ? '▲' : '▼') : ''}</span></button></th>`).join('')}</tr>
<tr class="g-filtros">${v.cols.map((k) => `<th class="${ehNum(k) ? 'n' : ''}"><input data-gc="${k}" aria-label="Filtrar ${esc(nomeDe(k))}" placeholder="${ehNum(k) ? '>2, 1 a 5' : 'filtrar'}" value="${esc(v.f.cols[k] || '')}" autocomplete="off"></th>`).join('')}</tr>`;
}
// Colunas que se editam com dois cliques na célula: coluna -> campo em dados. As outras abrem o cadastro.
export const EDITAVEL = { nome: 'nome', cpf: 'cpf', rg: 'rg', nasc: 'nasc', tel: 'tel', email: 'email', endresp: 'endresp', casa: 'numero', qtd: 'qtd', tipo: 'tipo', ocup: 'ocup', unidades: 'unidades', familias: 'familias', desde: 'desde', protocolo: 'protocolo', hid: 'hid', agua: 'agua', esgoto: 'esgoto' };
const LISTAS = Object.fromEntries(ETAPAS.flatMap((e) => e[1]).filter((c) => Array.isArray(c[2])).map((c) => [c[0], c[2]]));
export const opcoesDe = (k) => LISTAS[EDITAVEL[k]] || null;
// Campos que entram no termo assinado (o número da casa muda a rua): mudar um deles apaga a assinatura
export const DO_TERMO = ['nome', 'cpf', 'rg', 'tel', 'email', 'numero', 'protocolo', 'desde', 'unidades', 'familias', 'endresp'];
const celula = (l, k) => {
  const t = esc(texto(l, k));
  if (k === 'numero') return `<td class="n" data-k="numero"><button type="button" class="g-abrir" data-a="abrir" data-v="${esc(l.id)}">${t}</button></td>`;
  if (k === 'situacao') return `<td data-k="situacao"><span class="chip ${esc(l.situacao)}">${t}</span></td>`;
  return `<td class="${ehNum(k) ? 'n' : ''}${EDITAVEL[k] ? ' g-ed' : ''}" data-k="${k}" title="${t}">${t}</td>`;
};
export function corpo(vis, cols, ate, vazio) {
  if (!vis.length) return `<tr><td colspan="${cols.length}" class="g-vazio">${esc(vazio)}</td></tr>`;
  const linhas = vis.slice(0, ate).map((l) => `<tr data-l="${esc(l.id)}">${cols.map((k) => celula(l, k)).join('')}</tr>`).join('');
  return linhas + (vis.length > ate ? `<tr><td colspan="${cols.length}" class="g-mais"><button type="button" class="btn sec" data-a="maisLinhas">Mostrar mais ${fmt(Math.min(300, vis.length - ate))} (faltam ${fmt(vis.length - ate)})</button></td></tr>` : '');
}
export function pe(c, cols) {
  if (!cols.some((k) => c.somas[k])) return '';
  const linha = (nome, f) => `<tr><td class="g-rot" colspan="1">${nome}</td>${cols.slice(1).map((k) => `<td class="n">${c.somas[k] && f(c.somas[k]) !== null ? fmt(f(c.somas[k])) : ''}</td>`).join('')}</tr>`;
  return linha('Soma', (s) => s.soma) + linha('Média', (s) => s.media);
}
export function xlsx(vis, cols) {
  return [cols.map(nomeDe), ...vis.map((l) => cols.map((k) => (ehNum(k) ? bruto(l, k) : texto(l, k))))];
}
export const largurasXlsx = (cols) => cols.map((k) => Math.max(8, Math.round(POR[k][3] / 7)));

// ---------- Folhas (mesmo visual das outras) ----------
function folha(titulo, html, ligar) {
  return new Promise((ok) => {
    const d = document.createElement('dialog'); let r; const pronto = (v) => { r = v; d.close(); };
    d.className = 'folha g-folha'; d.setAttribute('aria-label', titulo);
    d.innerHTML = `<div class="folha-topo"><h2 tabindex="-1" autofocus>${esc(titulo)}</h2><button type="button" class="bola" aria-label="Fechar">${ico('fechar')}</button></div>${html}`;
    d.addEventListener('close', () => { d.remove(); segurar(); ok(r); });
    d.addEventListener('click', (x) => { if (x.target.closest('.bola')) d.close(); });
    ligar(d, pronto); document.body.append(d); camada(); d.showModal();
  });
}
// Pede um nome. "enviar" pode falhar: o erro aparece na própria folha
export const nomear = (titulo, atual, botao, enviar) => folha(titulo, `<form class="texto" novalidate><label class="campo">Nome da tabela<input name="nome" maxlength="60" autocomplete="off" value="${esc(atual)}"></label><div class="aviso-folha"></div><button class="btn">${esc(botao)}</button></form>`, (d, pronto) => {
  requestAnimationFrame(() => d.querySelector('[name=nome]')?.select());
  d.addEventListener('submit', async (e) => {
    e.preventDefault(); const f = e.target, b = f.querySelector('.btn'); if (b.disabled) return; b.disabled = true;
    try { pronto(await enviar(f.elements.nome.value)); } catch (x) { if (d.open) { d.querySelector('.aviso-folha').innerHTML = alerta(x.message); focarCampo(f, x.campo); } } finally { b.disabled = false; }
  });
});
// Escolher as colunas da tabela; devolve a lista na ordem do catálogo
export const escolherColunas = (atuais) => folha('Colunas da tabela', `<form class="texto g-cols" novalidate><div class="g-lista">${COLUNAS.map(([k, t]) => `<label class="g-marca"><input type="checkbox" name="c" value="${k}"${atuais.includes(k) ? ' checked' : ''}><span>${esc(t)}</span></label>`).join('')}</div><div class="aviso-folha"></div><div class="acoes"><button type="button" class="btn sec" data-r="padrao">Colunas padrão</button><button class="btn">Aplicar</button></div></form>`, (d, pronto) => {
  d.addEventListener('click', (e) => { if (e.target.closest('[data-r=padrao]')) d.querySelectorAll('input[name=c]').forEach((i) => { i.checked = PADRAO.includes(i.value); }); });
  d.addEventListener('submit', (e) => {
    e.preventDefault(); const v = [...d.querySelectorAll('input[name=c]:checked')].map((i) => i.value);
    if (!v.length) { d.querySelector('.aviso-folha').innerHTML = alerta('Marque pelo menos uma coluna.'); return; }
    pronto(v);
  });
});
