export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const SITUACAO = { analise: 'Alteração pendente', corrigir: 'Corrigir', aprovado: 'Aprovado' };
export const CARGOS = { cadastrista: 'Cadastrista', controlador: 'Controlador', admin: 'Admin' };
export const VINCULOS = ['Morador com posse direta do imóvel', 'Posse direta, com várias unidades no endereço', 'Morador, com autorização do proprietário', 'Inquilino', 'Responsável por várias unidades ou habitação coletiva'];
export const DOCS = [
  ['Obrigatórios', [['rg', 'RG / RNE'], ['cpf', 'CPF'], ['cnpj', 'CNPJ ou contrato social'], ['indicacao', 'Declaração de indicação'], ['posse', 'Comprovante de posse']]],
  ['Não obrigatórios', [['locacao', 'Contrato de locação'], ['outro', 'Outro']]],
  ['Documentos retidos', [['procuracao', 'Procuração'], ['oficio', 'Ofício de solicitação']]],
];
export const ETAPAS = [
  ['Quem é o responsável?', [['nome', 'Nome completo', 'text', 1], ['cpf', 'CPF', 'num', 1], ['rg', 'RG', 'text', 0], ['nasc', 'Nascimento', 'num', 0, 'dd/mm/aaaa'], ['tel', 'Telefone', 'tel', 0, 'Com DDD'], ['email', 'E-mail', 'email', 0], ['endresp', 'Endereço do responsável, se for outro', 'text', 0]]],
  ['Onde fica o imóvel?', [['contrato_id', 'Contrato', 'local', 1], ['nucleo_id', 'Núcleo', 'local', 1], ['rua_id', 'Rua', 'local', 1], ['numero', 'Número da casa', 'text', 1], ['qtd', 'Moradores', Array.from({ length: 30 }, (_, i) => String(i + 1)), 1], ['tipo', 'Tipo de imóvel', ['Residencial', 'Comercial', 'Misto'], 1], ['ocup', 'Ocupação', ['Próprio', 'Alugado', 'Cedido'], 1]]],
  ['Água e esgoto', [['protocolo', 'Protocolo / Ordem de Serviço', 'text', 0], ['hid', 'Número do hidrômetro', 'text', 0], ['agua', 'Situação da água', ['Ligação regular', 'Sem ligação', 'Ligação irregular informada'], 1], ['esgoto', 'Esgoto', ['Rede coletora', 'Fossa', 'A céu aberto'], 1]]],
  ['Relação com o imóvel', [['vinculo', 'Relação', 'vinculo', 1], ['desde', 'Desde quando', 'num', 1, 'dd/mm/aaaa'], ['unidades', 'Unidades', 'num', 2], ['familias', 'Famílias', 'num', 0]]],
  ['Documentos conferidos', [['docs', 'Documentos', 'docs', 1], ['outro', 'Qual outro documento?', 'text', 2]]],
];
export const NOMES = ['Pessoa', 'Imóvel', 'Água', 'Vínculo', 'Docs'];
export const temDoc = (d, k) => String(d.docs || '').split(',').includes(k);
// Põe as barras da data sozinho: o teclado de números do celular não tem "/"
export function mascaraData(v) {
  v = String(v ?? '').replace(/^\s*(\d)[/.-]/, '0$1/').replace(/^(\d\d\/)(\d)[/.-]/, '$10$2/');
  const n = v.replace(/\D/g, '').slice(0, 8); return [n.slice(0, 2), n.slice(2, 4), n.slice(4)].filter(Boolean).join('/');
}
export function aplicar(d, t) { // guarda no cadastro o que a pessoa tocou ou digitou
  if (t.name === 'docs') {
    d.docs = DOCS.flatMap((g) => g[1]).map(([k]) => k).filter((k) => (k === t.value ? t.checked : temDoc(d, k))).join(',');
    t.closest('fieldset')?.classList.toggle('com-outro', temDoc(d, 'outro')); return;
  }
  if (t.name === 'nasc' || t.name === 'desde') {
    const v = mascaraData(t.value);
    if (v !== t.value) { const antes = t.value.slice(0, t.selectionStart).replace(/\D/g, '').length, fim = t.selectionStart >= t.value.length; t.value = v; let i = v.length; if (!fim) for (i = 0; i < v.length && v.slice(0, i).replace(/\D/g, '').length < antes;) i++; t.setSelectionRange(i, i); }
  }
  d[t.name] = t.value;
}
// Contrato > núcleo > rua: a lista vem do painel e o endereço do cadastro sai da rua escolhida
let OFICIAIS = [], LOCAIS = [];
export const guardarLocais = (l) => { OFICIAIS = LOCAIS = l || []; };
const local = (id) => LOCAIS.find((x) => x.id === id);
const filhos = (k, d) => (k === 'contrato_id' ? LOCAIS.filter((x) => x.nivel === 1) : LOCAIS.filter((x) => x.pai && x.pai === (k === 'nucleo_id' ? d.contrato_id : d.nucleo_id)));
// Mostra a rua do cadastro aberto mesmo que já tenha saído da lista, e só nele: cada formulário recomeça da lista do painel
export function abrirLocal(d) {
  LOCAIS = OFICIAIS;
  if (!d.rua_id) return d;
  if (!local(d.rua_id)) {
    const n = ', ' + String(d.numero || '').replace(/\s+/g, ' ').trim(), rua = d.rua?.endsWith(n) ? d.rua.slice(0, -n.length) : d.rua;
    if (!rua) { d.rua_id = ''; return d; }
    const c = OFICIAIS.find((x) => x.nivel === 1 && x.nome === d.contrato) || { id: 'c-' + d.rua_id, nivel: 1, nome: d.contrato }, k = OFICIAIS.find((x) => x.pai === c.id && x.nome === d.nucleo) || { id: 'n-' + d.rua_id, pai: c.id, nivel: 2, nome: d.nucleo, cidade: d.cidade };
    LOCAIS = [...OFICIAIS, ...[c, k].filter((x) => !local(x.id)), { id: d.rua_id, pai: k.id, nivel: 3, nome: rua, cep: d.cep }];
  }
  d.nucleo_id = local(d.rua_id).pai; d.contrato_id = local(d.nucleo_id).pai; return d;
}
// Endereço atual da rua, quando o painel mudou o nome ou o CEP depois deste cadastro
export function enderecoNovo(d) {
  const r = local(d.rua_id), n = r && local(r.pai); if (!r || !d.rua) return '';
  const x = { ...d }; escolherLocal(x, 'rua_id', d.rua_id);
  return ['rua', 'bairro', 'cidade', 'cep', 'contrato'].some((k) => (x[k] || '') !== (d[k] || '')) ? [r.nome, n.nome, n.cidade, r.cep && 'CEP ' + cepLido(r.cep)].filter(Boolean).join(', ') : '';
}
export const ehLocal = (k) => ['contrato_id', 'nucleo_id', 'rua_id', 'numero'].includes(k);
export function escolherLocal(d, k, v) {
  d[k] = v;
  for (const f of k === 'contrato_id' ? ['nucleo_id', 'rua_id'] : k === 'nucleo_id' ? ['rua_id'] : []) { const o = filhos(f, d); d[f] = o.length === 1 ? o[0].id : ''; }
  const [c, n, r] = ['contrato_id', 'nucleo_id', 'rua_id'].map((x) => local(d[x])), num = String(d.numero || '').replace(/\s+/g, ' ').trim();
  Object.assign(d, { contrato: c?.nome || '', nucleo: n?.nome || '', bairro: n?.nome || '', cidade: n?.cidade || '', rua: r ? `${r.nome}, ${num}` : '', cep: r?.cep || '' });
}
export function primeiraRua(d) { const r = LOCAIS.find((x) => x.nivel === 3); if (!r) return false; escolherLocal(d, 'contrato_id', local(r.pai).pai); escolherLocal(d, 'nucleo_id', r.pai); escolherLocal(d, 'rua_id', r.id); return true; }
export const localExiste = (id) => !!local(id);
const cepLido = (v) => v.replace(/(.{5})(...)/, '$1-$2');
const DES = { mais: 'M12 5v14M5 12h14', busca: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14M16 16l5 5', perfil: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8M4 21c0-4 4-6 8-6s8 2 8 6', fechar: 'M6 6l12 12M18 6L6 18', voltar: 'M15 5l-7 7 7 7' };
export const ico = (n) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${DES[n]}"/></svg>`;
export const chip = (s) => `<span class="chip ${s}">${SITUACAO[s]}</span>`;
export const bt = (a, t, cls = '', v = '') => `<button type="button" class="btn ${cls}" data-a="${a}" data-v="${esc(v)}">${t}</button>`;
export const topo = (t, s, a, i = 'voltar') => `<div class="linha">${a ? `<button type="button" class="bola" data-a="${a}" aria-label="${i === 'fechar' ? 'Fechar' : 'Voltar'}">${ico(i)}</button>` : ''}<div class="cresce"><h1 tabindex="-1">${t}</h1>${s ? `<p class="muted">${s}</p>` : ''}</div></div>`;
// ---------- Seletor próprio: abre uma folha com as opções (a lista do celular reabria sozinha) ----------
const ESCOLHAS = {}, simples = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export function escolha(chave, titulo, ops, v, { atr = `name="${chave}"`, vazio = 'Escolha', travado = false } = {}) {
  ESCOLHAS[chave] = { titulo, ops }; const t = ops.find((o) => o[0] === v)?.[1];
  return `<button type="button" class="escolher${t ? '' : ' sem'}" data-escolha="${chave}" aria-haspopup="dialog" aria-label="${esc(titulo)}: ${esc(t || vazio)}"${travado ? ' disabled' : ''}><span>${esc(t || vazio)}</span><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button><input type="hidden" ${atr} value="${esc(v)}">`;
}
// Toque duplo: o segundo toque caía no que apareceu atrás. Por um instante, no mesmo lugar, ele é ignorado
let toque = [0, 0], solta = 0;
export const segurar = () => { solta = performance.now() + 420; };
document.addEventListener('click', (e) => {
  if (e.detail && performance.now() < solta && Math.hypot(e.clientX - toque[0], e.clientY - toque[1]) < 30) { e.preventDefault(); e.stopImmediatePropagation(); return; }
  if (e.detail) toque = [e.clientX, e.clientY];
}, true);
// Botão voltar do celular: fecha só a camada de cima em vez de sair do app
export const camada = () => { if (!history.state?.app) history.pushState({ app: 1 }, ''); };
export function ligarVoltar(aberto, voltar) {
  addEventListener('popstate', () => {
    const d = [...document.querySelectorAll('dialog[open]')].at(-1);
    if (d) { if (d.dispatchEvent(new Event('cancel', { cancelable: true }))) d.close(); return camada(); }
    if (!aberto()) return history.back();
    voltar(); if (aberto() || document.querySelector('dialog[open]')) camada();
  });
}
// Folha que sobe com um conteúdo; devolve o que "ligarFolha" resolver, ou undefined se a pessoa fechar
function folha(titulo, html, ligarFolha, classe = '') {
  return new Promise((ok) => {
    const d = document.createElement('dialog'); let r; const pronto = (v) => { r = v; d.close(); };
    d.className = 'folha ' + classe; d.setAttribute('aria-label', titulo);
    d.innerHTML = `<div class="folha-topo"><h2 tabindex="-1" autofocus>${esc(titulo)}</h2><button type="button" class="bola" aria-label="Fechar">${ico('fechar')}</button></div>${html}`;
    d.addEventListener('close', () => { d.remove(); segurar(); ok(r); });
    d.addEventListener('click', (x) => { const c = d.getBoundingClientRect(), fora = x.target === d && x.detail && (x.clientX < c.left || x.clientX > c.right || x.clientY < c.top || x.clientY > c.bottom); if (fora || x.target.closest('.bola')) d.close(); });
    ligarFolha(d, pronto); document.body.append(d); camada(); d.showModal();
  });
}
const texto = (t) => t.split('\n').map((l) => `<p>${esc(l)}</p>`).join('');
export const confirmar = (titulo, t, sim, nao = 'Cancelar') => folha(titulo, `<div class="texto">${texto(t)}</div><div class="acoes">${nao ? `<button type="button" class="btn sec" data-r="nao">${nao}</button>` : ''}<button type="button" class="btn" data-r="sim">${sim}</button></div>`, (d, pronto) => d.addEventListener('click', (e) => { const r = e.target.closest('[data-r]')?.dataset.r; if (r) pronto(r === 'sim'); }));
// Formulário curto dentro da folha. "enviar" pode falhar: o erro aparece ali mesmo
export const perguntar = (titulo, t, campos, sim, enviar) => folha(titulo, `<form class="texto" novalidate>${t ? texto(t) : ''}${campos.map(([k, r, c]) => `<label class="campo">${r}<input name="${k}" type="password" autocomplete="${c}"></label>`).join('')}<div class="aviso-folha"></div><button class="btn">${sim}</button></form>`, (d, pronto) => d.addEventListener('submit', async (e) => {
  e.preventDefault(); const f = e.target, b = f.querySelector('.btn'); if (b.disabled) return; b.disabled = true;
  try { pronto(await enviar(Object.fromEntries(new FormData(f)))); } catch (x) { if (d.open) { d.querySelector('.aviso-folha').innerHTML = alerta(x.message); focarCampo(f, x.campo); } } finally { b.disabled = false; }
}));
export const trocarSenha = (api) => perguntar('Trocar senha', '', [['atual', 'Senha atual', 'current-password'], ['nova', 'Senha nova (8 letras ou mais)', 'new-password'], ['nova2', 'Repita a senha nova', 'new-password']], 'Trocar senha', async (v) => {
  if (v.nova !== v.nova2) throw new ErroApi(422, { mensagem: 'As duas senhas novas estão diferentes.', campo: 'nova2' });
  await api.enviar('POST', 'senha', { atual: v.atual, nova: v.nova }); avisar('Senha trocada'); return true;
});
export const opcoes = (titulo, ops, atual) => {
  const grade = ops.length > 8 && ops.every((o) => o[1].length < 3), busca = ops.length > 8 && !grade;
  const itens = (q = '') => ops.filter((o) => simples(o[1]).includes(simples(q))).slice(0, 300).map(([v, t]) => `<button type="button" class="op" data-v="${esc(v)}" aria-pressed="${v === atual}"><span>${esc(t)}</span></button>`).join('') || '<p class="vazio">Nada encontrado.</p>';
  return folha(titulo, `${busca ? '<input type="search" aria-label="Buscar" placeholder="Buscar" autocomplete="off">' : ''}<div class="ops${grade ? ' grade' : ''}">${itens()}</div>`, (d, pronto) => {
    d.addEventListener('input', (x) => { x.stopPropagation(); d.querySelector('.ops').innerHTML = itens(x.target.value); });
    d.addEventListener('click', (x) => { const o = x.target.closest('.op'); if (o) pronto(o.dataset.v); });
    requestAnimationFrame(() => d.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'center' }));
  }, busca ? 'busca' : '');
};
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-escolha]'); if (!b || document.querySelector('dialog.folha')) return;
  const chave = b.dataset.escolha, { titulo, ops } = ESCOLHAS[chave], atual = b.nextElementSibling.value, v = await opcoes(titulo, ops, atual), botao = document.querySelector(`[data-escolha="${chave}"]`);
  if (botao && v !== undefined && v !== atual) {
    const campo = botao.nextElementSibling, t = ops.find((o) => o[0] === v)[1]; campo.value = v; botao.firstElementChild.textContent = t; botao.classList.toggle('sem', !v); botao.removeAttribute('aria-invalid'); botao.setAttribute('aria-label', `${titulo}: ${t}`);
    campo.dispatchEvent(new Event(campo.dataset.cargo ? 'change' : 'input', { bubbles: true }));
  }
  document.querySelector(`[data-escolha="${chave}"]`)?.focus({ preventScroll: true });
});
// Redesenha sem perder o campo em que a pessoa está, a posição do cursor nem a rolagem
export function manter(app, redesenhar) {
  const a = app.contains(document.activeElement) ? document.activeElement : null, r = app.querySelector('.rolagem')?.scrollTop || 0;
  const s = a && (a.id && a.id !== 'app' ? '#' + a.id : a.dataset.escolha ? `[data-escolha="${a.dataset.escolha}"]` : a.name === 'docs' ? `[name=docs][value="${a.value}"]` : a.name ? `[name="${a.name}"]` : a.dataset.a ? `[data-a="${a.dataset.a}"][data-v="${a.dataset.v || ''}"]` : '');
  let i = null; try { i = a?.selectionStart; } catch { /* este campo não tem cursor */ }
  redesenhar(); const n = app.querySelector('.rolagem'); if (n) n.scrollTop = r;
  const novo = s && app.querySelector(s); if (novo && !document.querySelector('dialog[open]')) { novo.focus({ preventScroll: true }); if (i != null) try { novo.setSelectionRange(i, i); } catch { /* idem */ } }
}
export const motivo = (c) => (c.motivo ? `<button type="button" class="motivo" data-a="lerMotivo"><span><b>Alteração recusada:</b> ${esc(c.motivo)}</span></button>` : '');
// O que foi pedido para mudar, antes e depois
export const pendente = (c, painel) => (c.pendente ? `<section class="cartao pendente"><h2>${painel ? 'Alteração pedida por ' + esc(c.pendente.quem) : 'Alteração esperando aprovação'}</h2><p class="muted">${dia(c.pendente.quando)}${painel ? '' : ' · só vale depois que o admin aprovar'}</p><ul class="difs">${(c.pendente.mudancas || []).map((m) => `<li><b>${esc(m.campo)}</b><span class="de">${esc(m.de)}</span><i aria-hidden="true">→</i><span class="para">${esc(m.para)}</span></li>`).join('')}</ul></section>` : '');
export const alerta = (t) => (t ? `<p class="alerta" role="alert">${esc(t)}</p>` : '');
export const iniciais = (n) => n.trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join('').toUpperCase();
export const dia = (q) => new Date(q).toLocaleDateString('pt-BR');
const hora = (q) => new Date(q).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
export const mostrar = (k, v) => !v ? 'Não informado' : k === 'vinculo' ? VINCULOS[v - 1] : k === 'docs' ? DOCS.flatMap((g) => g[1]).filter(([c]) => v.split(',').includes(c)).map((x) => x[1]).join(', ') : k === 'cpf' && /^\d{11}$/.test(v) ? v.replace(/(...)(...)(...)(..)/, '$1.$2.$3-$4') : k === 'cep' && /^\d{8}$/.test(v) ? v.replace(/(.{5})(...)/, '$1-$2') : k === 'tel' && /^\d{10,11}$/.test(v) ? v.replace(/(..)(.+)(....)$/, '($1) $2-$3') : v;
const valor = (d, k) => (k === 'contrato_id' ? d.contrato : k === 'nucleo_id' ? [d.nucleo || d.bairro, d.cidade].filter(Boolean).join(', ') : k === 'rua_id' ? d.rua + (d.cep ? ' · CEP ' + cepLido(d.cep) : '') : d[k]);
export const linhas = (d, i) => ETAPAS[i][1].filter(([k]) => k !== 'numero' && !(['unidades', 'familias'].includes(k) && d.vinculo !== '5') && !(k === 'outro' && !temDoc(d, 'outro'))).map(([k, r]) => `<div><dt>${r}</dt><dd>${esc(mostrar(k, valor(d, k)))}</dd></div>`).join('');
export const textoGps = (g) => (g ? `${g.lat.toFixed(5)}, ${g.lng.toFixed(5)}` : 'Não informada');
const MEIO = 'cpf rg nasc tel numero qtd tipo ocup desde unidades familias'.split(' ');
export function grupo(i, d, titulo = '', classe = '') {
  const novo = i === 1 && enderecoNovo(d);
  return `<fieldset class="${classe}${temDoc(d, 'outro') ? ' com-outro' : ''}${d.vinculo === '5' ? ' com-unid' : ''}">${titulo ? `<h2>${titulo}</h2>` : ''}${novo ? `<div class="nota"><span>No painel, este endereço agora é: <b>${esc(novo)}</b></span><button type="button" class="link" data-a="enderecoAtual">Usar</button></div>` : ''}${ETAPAS[i][1].filter(([k]) => !['unidades', 'familias'].includes(k) || d.vinculo === '5').map(([k, r, t, ob, dica]) => {
    const v = d[k] ?? '';
    if (t === 'vinculo') return `<div class="campo"><span>O responsável é</span>${escolha(k, 'O responsável é', VINCULOS.map((o, n) => [String(n + 1), o]), v)}</div>`;
    if (t === 'docs') return `<div class="grupos">${DOCS.map(([g, os]) => `<div class="docs"><h3>${g}</h3>${os.map(([c, o]) => `<label class="opcao"><input type="checkbox" name="docs" value="${c}"${temDoc(d, c) ? ' checked' : ''}><span>${o}</span></label>`).join('')}</div>`).join('')}</div>`;
    if (t === 'local') { const o = filhos(k, d), espera = k === 'nucleo_id' ? !d.contrato_id : k === 'rua_id' && !d.nucleo_id; return `<div class="campo c-${k}"><span>${r}</span>${escolha(k, r, o.map((x) => [x.id, x.nome]), v, { travado: espera || !o.length, vazio: espera ? 'Escolha antes o ' + (k === 'rua_id' ? 'núcleo' : 'contrato') : o.length ? 'Escolha' : 'Nada criado ainda' })}</div>`; }
    if (Array.isArray(t)) return `<div class="campo c-${k}${MEIO.includes(k) ? ' meio' : ''}"><span>${r}</span>${escolha(k, r, (v && !t.includes(v) ? [v, ...t] : t).map((o) => [o, o]), v)}</div>`;
    const c = `<input name="${k}" value="${esc(mostrar(k, v) === 'Não informado' ? '' : mostrar(k, v))}" maxlength="${k === 'numero' ? 20 : 200}" autocomplete="off"${t === 'num' ? ' inputmode="numeric"' : t === 'text' ? '' : ` type="${t}"`}${dica ? ` placeholder="${dica}"` : ''}>`;
    return `<label class="campo c-${k}${MEIO.includes(k) ? ' meio' : ''}"><span>${r}${ob ? '' : ' <small>(opcional)</small>'}</span>${c}</label>`;
  }).join('')}</fieldset>`;
}
// Partes lado a lado no computador; no celular, uma por vez
export const partes = (nomes, ativa, sempre = '') => `<div class="segs ${sempre}">${nomes.map((t, i) => `<button type="button" data-a="parte" data-v="${i}" aria-pressed="${i === ativa}">${t}</button>`).join('')}</div>`;
const SECOES = [[0], [1], [2], [3, 4]];
export const resumoDados = (d, gps, ativa, extra = '') => SECOES.map((s, i) => `<section class="bloco${i === ativa ? ' ativa' : ''}"><h2>${['Responsável', 'Imóvel', 'Água e esgoto', 'Termo'][i]}</h2><dl>${s.map((e) => linhas(d, e)).join('')}${i === 1 ? `<div><dt>Localização</dt><dd>${gps ? `<button type="button" class="no-mapa" data-a="verMapa">Ver no mapa</button>` : textoGps(gps)}</dd></div>` : ''}</dl></section>`).join('') + extra;
export function detalhes(c, ativa, completo) {
  const hist = `<section class="bloco${ativa === 4 ? ' ativa' : ''}"><h2>Histórico</h2><ul class="hist">${c.historico.slice(0, 5).map((h) => `<li>${esc(h.texto)}${completo && h.antes ? `<small class="antes" title="${esc(h.antes)}">Antes: ${esc(h.antes)}</small>` : ''}<small>${esc(h.quem)} · ${hora(h.quando)}</small></li>`).join('')}</ul>${c.historico.length > 5 ? `<p class="muted">Mostrando os 5 mais recentes de ${c.historico.length}.</p>` : ''}</section>`;
  return `${partes(['Pessoa', 'Imóvel', 'Água', 'Termo', 'Histórico'], ativa)}<div class="colunas">${resumoDados(c.dados, c.gps, ativa, hist)}</div>`;
}
export const faixa = (c) => `<div class="linha">${chip(c.situacao)}<span class="chip ${c.assinado ? 'aprovado' : 'fila'}">${c.assinado ? 'Assinado' : 'Sem assinatura'}</span><span class="cresce"></span>${bt('termo', 'Ver termo', 'sec', c.id)}</div>`;
// O leitor de PDF só é carregado quando alguém abre um termo
export async function abrirTermo(api, c) { let p; try { p = await import('./previa.js'); } catch { throw new ErroApi(0); } p.previa(api, c); }
export const etapaDo = (campo) => ETAPAS.findIndex((e) => e[1].some(([k]) => k === campo));
// Mostra só quantos itens cabem na tela; o resto fica nas próximas páginas
export function caber(l, itens, ini, temMais, envolver = (x) => x, antes = '') {
  const area = l.closest('.rolagem');
  for (let n = Math.min(itens.length - ini, 40); ; n--) {
    const fim = ini + n, resto = fim < itens.length || temMais;
    l.innerHTML = antes + envolver(itens.slice(ini, fim).join('')) + (ini > 0 || resto ? `<div class="pag">${bt('antes', 'Anterior', 'sec')}<span>${ini + 1}–${fim} de ${itens.length}${temMais ? '+' : ''}</span>${bt('depois', 'Próxima', 'sec')}</div>` : '');
    const [a, d] = l.querySelectorAll('.pag .btn'); if (a) { a.disabled = ini === 0; d.disabled = !resto; }
    if (n <= 1 || area.scrollHeight <= area.clientHeight) return n;
  }
}

function cpfOk(p) {
  if (!/^\d{11}$/.test(p) || /^(\d)\1+$/.test(p)) return false;
  return [9, 10].every((n) => { let s = 0; for (let i = 0; i < n; i++) s += p[i] * (n + 1 - i); return ((s * 10) % 11) % 10 === +p[n]; });
}
// Mesmas regras do banco, para o erro aparecer na rua e não só na hora do envio
export function conferir(d, etapas) {
  for (const i of etapas) for (const [k, r, , ob] of ETAPAS[i][1]) {
    const v = String(d[k] ?? '').trim(), n = v.replace(/\D/g, '');
    if (k === 'docs') {
      if (!['rg', 'cpf', 'cnpj'].some((x) => temDoc(d, x))) return [k, 'Marque ao menos RG, CPF ou CNPJ conferido.'];
      if (['2', '5'].includes(d.vinculo) && !temDoc(d, 'indicacao')) return [k, 'Para várias unidades, a Declaração de indicação é obrigatória.'];
      if (d.vinculo === '2' && !temDoc(d, 'posse')) return [k, 'Para posse com várias unidades, o Comprovante de posse é obrigatório.'];
      continue;
    }
    if (!v) { if (ob === 1 || (k === 'unidades' && d.vinculo === '5') || (k === 'outro' && temDoc(d, 'outro'))) return [k, k === 'vinculo' ? 'Escolha a relação com o imóvel.' : k === 'contrato_id' ? 'Escolha o contrato.' : k === 'nucleo_id' ? 'Escolha o núcleo.' : k === 'rua_id' ? 'Escolha a rua.' : 'Preencha o campo: ' + r]; continue; }
    if (['unidades', 'familias'].includes(k) && d.vinculo === '5' && !/^\d{1,4}$/.test(v)) return [k, 'Use só números em: ' + r];
    if (k === 'nome' && (v.match(/\p{L}/gu) || []).length < 2) return [k, 'Escreva o nome completo.'];
    if (k === 'numero' && !/[\p{L}\d]/u.test(v)) return [k, 'Preencha o número da casa. Se não tiver, use S/N.'];
    if (k === 'rua_id' && !d.rua) return [k, 'Escolha a rua de novo.'];
    if (k === 'unidades' && d.vinculo === '5' && !+v) return [k, 'Informe quantas unidades.'];
    if (k === 'cpf' && !cpfOk(n)) return [k, 'Esse CPF não é válido. Confira os números.'];
    if (k === 'tel' && (!/^[1-9][1-9]\d{8,9}$/.test(n) || /(\d)\1{7}$/.test(n))) return [k, 'Informe o telefone com DDD.'];
    if (k === 'cep' && n.length !== 8) return [k, 'O CEP precisa ter 8 números.'];
    if (k === 'email' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) return [k, 'Confira o e-mail.'];
    if (k === 'qtd' && !/^[1-9]\d?$/.test(v)) return [k, 'Informe a quantidade de moradores, de 1 a 99.'];
    if (k === 'nasc' || k === 'desde') {
      d[k] = mascaraData(v); const m = d[k].match(/^(\d{2})\/(\d{2})\/(\d{4})$/), t = m && new Date(+m[3], m[2] - 1, +m[1]);
      if (!t || t.getDate() !== +m[1] || t.getMonth() !== m[2] - 1 || t > new Date() || +m[3] < 1900) return [k, 'Use uma data válida, como 25/03/1980.'];
      const ord = (x) => x.split('/').reverse().join('');
      if (k === 'desde' && d.nasc && ord(d[k]) < ord(mascaraData(d.nasc))) return [k, 'Desde quando não pode ser antes do nascimento.'];
    }
  }
  return null;
}

// Duas pessoas mexeram no mesmo cadastro: fica o que cada uma mudou; onde bateram de frente, vale o que está na tela
export function juntar(meu, antes, novo) {
  const d = { ...meu }, outros = [];
  for (const [k, r] of [...ETAPAS.flatMap((e) => e[1]).filter(([k]) => !['contrato_id', 'nucleo_id'].includes(k)), ...['rua', 'bairro', 'cidade', 'cep', 'contrato', 'nucleo'].map((k) => [k])]) {
    const a = String(antes[k] ?? ''), n = String(novo[k] ?? ''); if (n === a) continue;
    if (String(meu[k] ?? '').trim() === a) d[k] = novo[k]; if (r) outros.push(r);
  }
  return { dados: d, texto: `Outra pessoa também alterou este cadastro${outros.length ? ` (${outros.join(', ')})` : ''}. O que você digitou continua aqui: confira e salve de novo.` };
}

let tempo;
export function avisar(t) { const a = document.getElementById('aviso'); a.textContent = t; clearTimeout(tempo); tempo = setTimeout(() => { a.textContent = ''; }, 4500); }

export class ErroApi extends Error {
  constructor(status, e = {}) { super(e.mensagem || 'Sem conexão com o sistema. Tente de novo.'); Object.assign(this, { status, codigo: e.codigo || 'sem_conexao', campo: e.campo }); }
  get passageiro() { return this.status === 0 || this.status === 429 || this.status >= 500; }
}
export const uuid = () => crypto.randomUUID?.() || '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) => (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16));
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
export function criarApi(token, aoTerminar) {
  const pendentes = new Map();
  async function umaVez(metodo, rota, corpo, arquivo) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), metodo === 'GET' && !arquivo ? 10000 : 15000), usado = token();
    try {
      const r = await fetch('/api/' + rota, { method: metodo, signal: c.signal, cache: 'no-store', headers: { ...(corpo ? { 'content-type': 'application/json' } : {}), ...(usado ? { 'x-sessao': usado } : {}) }, body: corpo && JSON.stringify(corpo) });
      if (r.ok && arquivo) { const x = await r.blob(); if (x.type.startsWith('application/pdf')) return x; throw new ErroApi(502); }
      let b; try { b = await r.json(); } catch { throw new ErroApi(r.status >= 400 ? Math.max(r.status, 500) : 502); }
      if (r.ok) return b;
      const e = new ErroApi(r.status, b?.erro);
      if (r.status === 401 && usado && usado === token() && ['sessao_invalida', 'sem_sessao'].includes(e.codigo)) aoTerminar(e.message, usado);
      throw e;
    } catch (e) { throw e instanceof ErroApi ? e : new ErroApi(0); } finally { clearTimeout(t); }
  }
  async function insistir(metodo, rota, corpo, vezes = 3) {
    for (let i = 1; ; i++) {
      try { return await umaVez(metodo, rota, corpo); } catch (e) {
        if (!e.passageiro || e.status === 429 || i >= vezes) throw e;
        await espera(400 * 2 ** i * (0.7 + Math.random() * 0.6));
      }
    }
  }
  return {
    ler: (rota) => insistir('GET', rota, undefined, 2),
    buscar: (corpo) => insistir('POST', 'buscar', corpo, 2), // o que a pessoa pesquisa (nome, CPF) vai no corpo, nunca no endereço
    baixar: (rota) => umaVez('GET', rota, undefined, true),
    enviar: umaVez, // entrar e sair: sem repetição automática
    repetir: insistir, // o corpo já traz o próprio "pedido"
    // Mesma ação + mesmo conteúdo = mesmo "pedido", até haver resposta definitiva
    async mudar(metodo, rota, corpo) {
      const chave = metodo + rota + JSON.stringify(corpo), pedido = pendentes.get(chave) || uuid();
      pendentes.set(chave, pedido);
      try { const r = await insistir(metodo, rota, { ...corpo, pedido }); pendentes.delete(chave); return r; }
      catch (e) { if (!e.passageiro) pendentes.delete(chave); throw e; }
    },
  };
}

export function telaEntrada({ titulo, texto, primeiro, erro, extra = '', matricula = '' }) {
  return `<div class="telefone"><div class="corpo rolagem"><img class="logo-entrada" src="/logo.png" alt="Elo Cadastros" width="320" height="320">
  <div><h1 tabindex="-1">${primeiro ? 'Criar sua senha' : titulo}</h1><p class="muted">${primeiro ? 'O código é dado pelo admin e vale por 7 dias.' : texto}</p></div>${extra}
  <form data-form="entrar" novalidate><label class="campo">Matrícula<input name="matricula" autocomplete="username" autocapitalize="characters" value="${esc(matricula)}"></label>
  ${primeiro ? '<label class="campo">Código de primeiro acesso<input name="codigo" autocomplete="one-time-code" autocapitalize="characters"></label>' : ''}
  <label class="campo">${primeiro ? 'Crie sua senha <small>(8 letras ou mais)</small>' : 'Senha'}<input name="senha" type="password" autocomplete="${primeiro ? 'new-password' : 'current-password'}"></label>
  ${primeiro ? '<label class="campo">Repita a senha<input name="senha2" type="password" autocomplete="new-password"></label>' : ''}
  <button type="button" class="link" data-ver-senha>Mostrar senha</button>
  ${alerta(erro)}<button class="btn">${primeiro ? 'Criar senha e entrar' : 'Entrar'}</button></form>
  <button type="button" class="link" data-a="primeiro">${primeiro ? 'Já tenho senha' : 'Primeiro acesso ou esqueci a senha'}</button></div></div>`;
}
export async function entrar(api, primeiro, f) {
  const v = (k) => f.elements[k]?.value ?? '';
  if (!v('matricula').trim() || !v('senha')) throw new ErroApi(422, { mensagem: 'Preencha a matrícula e a senha.' });
  if (primeiro && v('senha').length < 8) throw new ErroApi(422, { mensagem: 'A senha precisa ter 8 letras ou mais.' });
  if (primeiro && v('senha') !== v('senha2')) throw new ErroApi(422, { mensagem: 'As duas senhas estão diferentes.' });
  return api.enviar('POST', primeiro ? 'primeiro-acesso' : 'entrar', { matricula: v('matricula'), senha: v('senha'), ...(primeiro ? { codigo: v('codigo') } : {}) });
}
// Liga cliques e formulários; enquanto uma gravação roda, um segundo toque nela é ignorado. O que só lê não segura a tela.
export function ligar(app, acoes, envios, aoFalhar) {
  let ocupado = false;
  const rodar = async (fn, el) => {
    if (ocupado) return;
    const b = el.matches('button') ? el : el.querySelector('button.btn:not([type=button])');
    try { const p = fn(); if (!p?.then) return; ocupado = true; if (b) b.disabled = true; await p; } catch (e) { aoFalhar(e); } finally { ocupado = false; if (b?.isConnected) b.disabled = false; }
  };
  app.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (b) rodar(() => acoes[b.dataset.a](b.dataset.v), b); });
  app.addEventListener('submit', (e) => { e.preventDefault(); rodar(() => envios[e.target.dataset.form](e.target), e.target); });
}
export function focarCampo(app, nome) { const c = nome && (app.querySelector(`[data-escolha="${nome}"]`) || app.querySelector(`[name="${nome}"]`)); if (c) { c.setAttribute('aria-invalid', 'true'); c.focus(); } }
// Mostrar ou esconder a senha digitada (o toque não passa pelo ligar, que cuida só do data-a)
document.addEventListener('click', (e) => {
  const b = e.target.closest?.('[data-ver-senha]'); if (!b) return;
  const f = b.closest('form'), mostrar = f.querySelector('[name=senha]')?.type === 'password';
  for (const i of f.querySelectorAll('input[name^=senha]')) i.type = mostrar ? 'text' : 'password';
  b.textContent = mostrar ? 'Esconder senha' : 'Mostrar senha';
});
