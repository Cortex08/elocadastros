import { mostrar, esc, chip, bt, topo, alerta, dia, grupo, detalhes, conferir, avisar, criarApi, telaEntrada, entrar, ligar, ligarVoltar, camada, segurar, manter, confirmar, opcoes, perguntar, trocarSenha, juntar, motivo as faixaMotivo, pendente, focarCampo, caber, partes, etapaDo, faixa, abrirTermo, aplicar, mascaraData, guardarLocais, abrirLocal, escolherLocal, ehLocal, escolha, NOMES, CARGOS, SITUACAO, ETAPAS } from './comum.js';
import { planilha } from './planilha.js';
import { vivo, mapaDoImovel } from './mapa.js';
import * as G from './grade.js';
import { icone, menuDe, saudacao, inicio as inicioHtml } from './inicio.js';
const app = document.getElementById('app');
const CH = 'painel.sessao';
let S = null; try { S = JSON.parse(sessionStorage.getItem(CH)); } catch { /* começa sem sessão */ }
const guardar = () => { try { if (S) sessionStorage.setItem(CH, JSON.stringify(S)); else sessionStorage.removeItem(CH); } catch { /* a sessão vale até fechar a página */ } };
let base = null, sujo = false, suspenso = null, desfazer = null, maisIndo = false, abrindo = 0;
let aba = '', C = null, F = null, devolvendo = false, motivo = '', erro = '', primeiro = false, matricula = '', L = null, falha = '', filtro = { busca: '', situacao: '' }, vez = 0, codigo = null, relogio, pag = [0], vistos = 0, parte = 0, adicionando = false, caminho = [], mexendo = null, desenhado = '';
const estreito = matchMedia('(max-width:800px)'), medio = matchMedia('(max-width:1180px)'), cartoes = () => estreito.matches || (aba === 'equipe' && medio.matches);
const admin = () => S?.usuario.cargo === 'admin';
const novoP = () => { const v = G.vistaPadrao(); return { contrato: null, linhas: [], tabelas: [], aberta: '', v, base: G.assinatura(v), mostrar: 200, vis: [], pronto: false }; };
let P = novoP(), relogioG, caboG = '', cel = null; // cel: a célula da planilha que está sendo editada
const abas = () => [['inicio', 'Início'], ['consulta', 'Cadastros'], ['planilha', 'Planilhas'], ['mapa', 'Mapa', 1], ['locais', 'Locais', 1], ...(admin() ? [['equipe', 'Equipe', 1]] : []), ['perfil', 'Perfil']];
// Se a sessão acabar no meio de um trabalho, ele volta quando a mesma pessoa entrar de novo
const limpar = () => { C = F = base = null; sujo = devolvendo = false; motivo = erro = ''; };
const api = criarApi(() => S?.token, (m) => {
  document.querySelectorAll('dialog[open]').forEach((d) => d.close());
  suspenso = C && (F || devolvendo) ? { quem: S.usuario.id, aba, C, F, base, sujo, devolvendo, motivo, parte } : null; limpar(); S = null; guardar(); L = codigo = mexendo = desfazer = null; P = novoP(); erro = m; desenhar();
});
if (S) aba = abas()[0][0];

// Todos os cadastros do contrato, de 1000 em 1000
async function carregarGrade() {
  const minha = ++vez;
  try {
    if (!P.contrato) { const r = await api.ler('locais'); if (minha !== vez) return false; L = r; falha = ''; return true; }
    const linhas = []; let depois = 0, r;
    do { r = await api.ler(`planilha?contrato=${P.contrato.id}${depois ? '&depois=' + depois : ''}`); if (minha !== vez) return false; linhas.push(...r.linhas); depois = r.linhas.at(-1)?.numero; } while (r.tem_mais && linhas.length < 30000);
    P.linhas = linhas; P.tabelas = r.tabelas; P.pronto = true; falha = '';
    if (r.tem_mais) avisar('Este contrato tem mais de 30.000 cadastros. A planilha mostra os primeiros 30.000. Use a aba Cadastros para achar os outros.');
    if (P.aberta && !P.tabelas.some((t) => t.id === P.aberta)) { P.aberta = ''; P.v = G.vistaPadrao(); P.base = G.assinatura(P.v); }
    return true;
  } catch (e) { if (minha === vez) falha = e.message; return false; }
}
async function carregar(mais) {
  if (!S || aba === 'perfil') return false;
  if (aba === 'planilha') return carregarGrade();
  const minha = ++vez, p = aba === 'analise' ? { situacao: 'analise' } : Object.fromEntries(Object.entries(filtro).filter(([, v]) => v));
  if (mais && L?.cadastros.length) p.antes = String(L.cadastros.at(-1).numero); else if (L?.cadastros?.length > 50) p.limite = String(Math.min(500, L.cadastros.length));
  try {
    const r = await (['inicio', 'resumo', 'equipe', 'locais', 'mapa', 'lixeira'].includes(aba) ? api.ler(aba === 'inicio' ? 'resumo' : aba) : api.buscar(p)); if (minha !== vez) return false;
    if (aba === 'inicio') { r.recentes = (await api.buscar({ limite: '6' }).catch(() => ({ cadastros: [] }))).cadastros; if (minha !== vez) return false; }
    const ancora = !mais && pag.length > 1 && L?.cadastros?.[pag.at(-1)]?.numero;
    L = mais ? { ...r, cadastros: [...L.cadastros, ...r.cadastros] } : r; falha = '';
    if (ancora) { // entrou ou saiu gente da lista: continua mostrando a partir do mesmo cadastro
      let i = L.cadastros.findIndex((c) => c.numero <= ancora); if (i < 0) i = L.cadastros.length; const d = i - pag.at(-1); if (d) pag = [0, ...pag.slice(1).map((x) => x + d).filter((x) => x > 0)];
    }
    return true;
  } catch (e) { if (minha === vez) falha = e.message; return false; }
}
const vazio = (t) => `<p class="vazio">${t}</p>`;
const tabela = (cab) => (corpo) => `<div class="cartao tabela"><table><thead><tr>${cab.map(([c, w]) => `<th${w ? ` style="width:${w}"` : ''}>${c || '<span class="sr">Ação</span>'}</th>`).join('')}</tr></thead><tbody>${corpo}</tbody></table></div>`;
// ---------- Locais: contrato > núcleo > rua ----------
const TIPO = [['contrato', 'Contratos', 'Novo contrato'], ['núcleo', 'Núcleos', 'Novo núcleo'], ['rua', 'Ruas', 'Novas ruas']];
const tipo = () => TIPO[caminho.length];
const dentro = () => (L?.locais || []).filter((x) => (x.pai || '') === (caminho.at(-1)?.id || ''));
const quantos = (x) => { const n = L.locais.filter((y) => y.pai === x.id).length; return x.nivel === 1 ? `${n} ${n === 1 ? 'núcleo' : 'núcleos'}` : `${n} ${n === 1 ? 'rua' : 'ruas'}`; };
const sobre = (x) => (x.nivel === 3 ? (x.cep ? 'CEP ' + mostrar('cep', x.cep) : 'Sem CEP') : (x.cidade ? x.cidade + ' · ' : '') + quantos(x));
const linhaDe = {
  locais: (x) => {
    const b = `${x.nivel < 3 ? bt('entrarLocal', x.nivel === 1 ? 'Ver núcleos' : 'Ver ruas', '', x.id) : ''}${bt('mudarLocal', 'Editar', 'sec', x.id)}${bt('excluirLocal', 'Excluir', 'sec', x.id)}`;
    return estreito.matches ? `<div class="cartao bloco"><div><b>${esc(x.nome)}</b><br><small class="muted">${esc(sobre(x))}</small></div><div class="acoes">${b}</div></div>` : `<tr><td><b>${esc(x.nome)}</b></td><td>${esc(sobre(x))}</td><td><div class="acoes">${b}</div></td></tr>`;
  },
  lixeira: (x) => (estreito.matches ? `<div class="cartao bloco"><div><b>${esc(x.nome || 'Sem nome')}</b><br><small class="muted">Nº ${x.numero} · excluído em ${dia(x.excluido_em)} · fica guardado até ${dia(x.ate)}</small></div><div class="acoes">${bt('restaurar', 'Restaurar', 'sec', x.id)}</div></div>` : `<tr><td>${x.numero}</td><td><b>${esc(x.nome || 'Sem nome')}</b></td><td>${dia(x.excluido_em)} · até ${dia(x.ate)}</td><td>${bt('restaurar', 'Restaurar', 'sec', x.id)}</td></tr>`),
  resumo: (p) => (estreito.matches ? `<div class="cartao item quebra"><b>${esc(p.nome)}</b><small>${p.total} no total · ${p.aprovado} aprovados · ${p.analise} alterações pendentes</small></div>` : `<tr><td><b>${esc(p.nome)}</b></td><td>${p.total}</td><td>${p.aprovado}</td><td>${p.analise}</td></tr>`),
  equipe: (p) => {
    const eu = p.id === S.usuario.id, st = `<span class="chip ${!p.ativo ? 'corrigir' : p.pendente ? 'fila' : 'aprovado'}">${!p.ativo ? 'Bloqueado' : p.pendente ? 'Falta criar senha' : 'Liberado'}</span>`;
    const cargo = eu ? CARGOS[p.cargo] : escolha('cargo-' + p.id, 'Cargo de ' + p.nome, Object.entries(CARGOS), p.cargo, { atr: `data-cargo="${p.id}"` }), cod = eu ? '' : (p.ativo ? bt('codigo', 'Novo código', 'sec', p.id) : '') + (p.abertos ? bt('passar', `Passar ${p.abertos}`, 'sec', p.id) : ''), ac = eu ? '' : bt(p.ativo ? 'bloquear' : 'liberar', p.ativo ? 'Bloquear' : 'Liberar', 'sec', p.id);
    return cartoes() ? `<div class="cartao bloco"><div class="linha"><span class="cresce"><b>${esc(p.nome)}</b>${eu ? ' (você)' : ''}<br><small class="muted">Matrícula ${esc(p.matricula)}${eu ? ' · ' + cargo : ''}</small></span>${st}</div>${eu ? '' : `${cargo}<div class="acoes">${cod}${ac}</div>`}</div>`
      : `<tr><td><b>${esc(p.nome)}</b>${eu ? ' (você)' : ''}</td><td>${esc(p.matricula)}</td><td>${cargo}</td><td>${st}</td><td><div class="acoes">${cod}${ac}</div></td></tr>`;
  },
  cadastros: (c) => (estreito.matches ? `<button type="button" class="cartao item linha" data-a="abrir" data-v="${c.id}"><span class="cresce"><b>${esc(c.nome)}</b><small>Nº ${c.numero} · ${esc(c.cadastrista)} · ${dia(c.feito_em)}</small></span>${chip(c.situacao)}</button>`
    : `<tr><td>${c.numero}</td><td><b>${esc(c.nome)}</b></td><td>${esc(c.rua)}</td><td>${esc(c.cadastrista)}</td><td>${dia(c.feito_em)}</td><td>${chip(c.situacao)}</td><td>${bt('abrir', 'Abrir', 'sec', c.id)}</td></tr>`),
};
// Troca só a lista, sem mexer no que a pessoa está digitando
const abaTabela = (t) => `<button type="button" data-a="tabela" data-v="${t ? esc(t.id) : ''}" aria-pressed="${(t?.id || '') === P.aberta}">${t ? esc(t.nome) : 'Todos os cadastros'}</button>`;
const mudouGrade = () => G.assinatura(P.v) !== P.base;
const gradeTela = () => `${topo(esc(P.contrato.nome), 'Planilha de cadastros deste contrato', 'voltarContratos')}<div class="g-area"><div class="g-abas" id="g-abas"></div><div class="g-ferr"><input id="g-busca" type="search" aria-label="Buscar na tabela" placeholder="Buscar nome, CPF, rua, hidrômetro…" value="${esc(P.v.f.busca)}" autocomplete="off"><span id="g-selects" class="g-selects"></span>${bt('colunas', 'Colunas', 'sec')}</div><div class="g-faixa" id="g-faixa"></div><div class="g-rolagem"><table class="grade" aria-label="Cadastros do contrato"><colgroup id="g-grupo"></colgroup><thead id="g-cab"></thead><tbody id="g-corpo"></tbody><tfoot id="g-pe"></tfoot></table></div><div class="g-pe" id="g-acoes"></div></div>`;
// Parte que muda a cada filtro: contas, linhas e rodapé. Os campos de cima não são tocados
function preencherGrade(soCorpo) {
  const g = (id) => document.getElementById(id); if (!g('g-corpo')) return;
  const v = P.v, vis = G.ordenar(G.filtrar(P.linhas, v.f), v.ordem), c = G.contas(vis, v.cols); P.vis = vis;
  g('g-faixa').innerHTML = G.faixa(c, P.linhas.length);
  if (!soCorpo) { g('g-grupo').innerHTML = G.grupoCols(v.cols); g('g-cab').innerHTML = G.cabecalho(v); document.querySelector('table.grade').style.width = G.larguraTotal(v.cols) + 'px'; }
  g('g-corpo').innerHTML = P.pronto ? G.corpo(vis, v.cols, P.mostrar, P.linhas.length ? 'Nenhum cadastro com esses filtros.' : 'Este contrato ainda não tem cadastros.') : `<tr><td colspan="${v.cols.length}" class="g-vazio">Carregando…</td></tr>`;
  g('g-pe').innerHTML = G.pe(c, v.cols);
  const salva = P.tabelas.find((t) => t.id === P.aberta), mudou = mudouGrade();
  g('g-acoes').innerHTML = `${falha ? alerta(falha) : ''}<span class="cresce muted">${salva ? `Tabela “${esc(salva.nome)}”${mudou ? ' · tem mudanças sem salvar' : ''}` : mudou ? 'Mudanças sem salvar' : 'Dois cliques numa célula para editar'}</span>${G.temFiltro(v.f) ? bt('limparFiltros', 'Limpar filtros', 'sec') : ''}${salva ? (mudou ? bt('salvarTabela', 'Salvar alterações') : '') + bt('renomearTabela', 'Renomear', 'sec') + bt('excluirTabela', 'Excluir tabela', 'sec') : mudou ? bt('novaTabela', 'Salvar como tabela') : ''}${admin() ? bt('exportarGrade', 'Exportar Excel', 'sec') : ''}${bt('recarregar', 'Atualizar', 'sec')}`;
}
function desenharGrade(forcar) {
  if (F || C || cel) return;
  if (!P.contrato) {
    const l = document.getElementById('lista'); if (!l) return;
    const chave = JSON.stringify([L?.locais, falha]); if (!forcar && desenhado === chave && l.innerHTML) return; desenhado = chave;
    if (falha) { l.innerHTML = alerta(falha) + bt('recarregar', 'Tentar de novo', 'sec'); return; }
    if (!L?.locais) { l.innerHTML = vazio('Carregando…'); return; }
    const cs = L.locais.filter((x) => x.nivel === 1);
    l.innerHTML = cs.length ? cs.map((x) => `<button type="button" class="g-contrato" data-a="abrirContrato" data-v="${esc(x.id)}"><b>${esc(x.nome)}</b><small>${quantos(x)}</small></button>`).join('') : vazio('Nenhum contrato ainda. Crie na aba Locais.');
    return;
  }
  if (!document.getElementById('g-corpo')) return;
  const f = P.v.f, nucleos = G.distintos(P.linhas, 'nucleo'), ruas = G.distintos(P.linhas, 'rua', (l) => !f.nucleo || G.bruto(l, 'nucleo') === f.nucleo);
  const chave = JSON.stringify([P.tabelas, P.aberta, f.situacao, f.nucleo, f.rua, nucleos, ruas]);
  if (forcar || chave !== caboG) {
    caboG = chave;
    document.getElementById('g-abas').innerHTML = abaTabela(null) + P.tabelas.map(abaTabela).join('') + '<button type="button" class="g-nova" data-a="novaTabela">+ Nova tabela</button>';
    document.getElementById('g-selects').innerHTML = escolha('g-situacao', 'Situação', [['', 'Toda situação'], ...Object.entries(SITUACAO)], f.situacao, { atr: 'data-g="situacao"' }) + escolha('g-nucleo', 'Núcleo', [['', 'Todos os núcleos'], ...nucleos.map((n) => [n, n])], f.nucleo, { atr: 'data-g="nucleo"' }) + escolha('g-rua', 'Rua', [['', 'Todas as ruas'], ...ruas.map((n) => [n, n])], f.rua, { atr: 'data-g="rua"' });
  }
  preencherGrade(!forcar && chave === caboG && !!document.getElementById('g-cab').innerHTML);
}
// Mexeu num campo de cima ou num filtro de coluna: refaz só as linhas
function entradaGrade(t) {
  if (aba !== 'planilha' || !P.contrato || F || C) return false;
  const f = P.v.f;
  if (t.id === 'g-busca' || t.dataset.gc) { if (t.dataset.gc) f.cols[t.dataset.gc] = t.value; else f.busca = t.value; clearTimeout(relogioG); relogioG = setTimeout(() => { P.mostrar = 200; preencherGrade(true); }, 160); return true; }
  if (t.dataset.g) { f[t.dataset.g] = t.value; if (t.dataset.g === 'nucleo' && f.rua && !G.distintos(P.linhas, 'rua', (l) => G.bruto(l, 'nucleo') === f.nucleo || !f.nucleo).includes(f.rua)) f.rua = ''; P.mostrar = 200; desenharGrade(true); return true; }
  return false;
}
function trocarLista(forcar) {
  if (aba === 'planilha') return desenharGrade(forcar);
  if (aba === 'mapa' && !C && !F) return vivo(document.querySelector('.vivo'), L, falha);
  const l = document.getElementById('lista'); if (!l || F || C) return;
  const chave = JSON.stringify([aba, L, falha, pag, desfazer, cartoes()]); if (!forcar && desenhado === chave && l.innerHTML) return;
  desenhado = chave;
  const a = l.contains(document.activeElement) ? document.activeElement : null, sel = a?.dataset.a && `[data-a="${a.dataset.a}"][data-v="${a.dataset.v}"]`;
  const ruim = falha ? alerta(falha) + bt('recarregar', 'Tentar de novo', 'sec') : '';
  if (aba === 'inicio') { l.innerHTML = ruim + inicioHtml(L, admin()); if (sel) l.querySelector(sel)?.focus(); return; }
  if (!L) { l.innerHTML = ruim || vazio('Carregando…'); return; }
  const volta = aba === 'locais' && desfazer ? `<div class="cartao linha nota"><span class="cresce"><b>${esc(desfazer.nome)}</b> excluído. Os cadastros já feitos continuam.</span>${bt('desfazerLocal', 'Desfazer', 'sec')}</div>` : '';
  const antes = ruim + volta + (aba === 'resumo' ? `<div class="numeros">${[['total', 'Total'], ['aprovado', 'Aprovados'], ['analise', 'Alterações pendentes']].map(([k, t], i) => `<div class="cartao${i ? '' : ' destaque'}"><div class="numero">${L[k]}</div><p class="muted">${t}</p></div>`).join('')}</div><h2>Por cadastrista</h2>` : '');
  const itens = (aba === 'locais' ? dentro() : L.pessoas || L.itens || L.cadastros).map(linhaDe[aba] || linhaDe.cadastros);
  if (!itens.length) { l.innerHTML = antes + vazio(aba === 'locais' ? ['Nenhum contrato ainda. Crie o primeiro.', 'Nenhum núcleo neste contrato ainda.', 'Nenhuma rua neste núcleo ainda.'][caminho.length] : aba === 'lixeira' ? 'A lixeira está vazia.' : aba === 'resumo' ? 'Nenhum cadastrista ainda. Adicione na aba Equipe.' : aba === 'analise' ? 'Nenhuma alteração esperando você.' : 'Nenhum cadastro encontrado.'); return; }
  while (pag.length > 1 && pag.at(-1) >= itens.length) pag.pop();
  vistos = caber(l, itens, pag.at(-1), L.tem_mais, cartoes() ? undefined : tabela({ lixeira: [['Nº', '72px'], ['Morador'], ['Excluído em · guardado até', '260px'], ['', '150px']], resumo: [['Nome'], ['Total', '90px'], ['Aprovados', '120px'], ['Alterações pendentes', '190px']], equipe: [['Nome'], ['Matrícula', '115px'], ['Cargo', '180px'], ['Acesso', '165px'], ['', '400px']], locais: [['Nome'], ['Detalhes', '24%'], ['', '370px']] }[aba] || [['Nº', '72px'], ['Morador'], ['Endereço'], ['Cadastrista', '17%'], ['Data', '108px'], ['Situação', '132px'], ['', '116px']]), antes);
  if (sel) l.querySelector(sel)?.focus();
}
const atualizar = async () => { await carregar(); trocarLista(); };
const TELAS = {
  inicio: () => `<div class="inicio">${topo('Início', saudacao(S.usuario))}</div><div id="lista" class="bloco"></div>`,
  lixeira: () => `${topo('Lixeira', 'Cadastros excluídos ficam guardados por 30 dias', 'voltarInicio')}<div id="lista" class="bloco"></div>`,
  resumo: () => `${topo('Produção', 'Quanto cada cadastrista fez', 'voltarInicio')}<div id="lista" class="bloco"></div>`,
  analise: () => `${topo('Alterações pedidas', 'Mudanças que os cadastristas pediram, esperando você', 'voltarInicio')}<div id="lista" class="bloco"></div>`,
  consulta: () => `${topo('Cadastros', 'Todos os cadastros da equipe')}<div class="filtros"><input id="busca" type="search" aria-label="Buscar cadastro" placeholder="Nome, CPF, rua, hidrômetro…" value="${esc(filtro.busca)}">${escolha('situacao', 'Situação', [['', 'Todas'], ...Object.entries(SITUACAO)], filtro.situacao, { atr: 'id="situacao"' })}${admin() ? bt('exportar', 'Exportar planilha') : ''}</div><div id="lista" class="bloco"></div>`,
  mapa: () => `${topo('Mapa ao vivo', 'Onde cada cadastrista está, atualizado sozinho', 'voltarInicio')}<div class="vivo"><div class="vivo-mapa"></div><div class="vivo-lista" aria-label="Cadastristas"></div></div>`,
  planilha: () => (P.contrato ? gradeTela() : `${topo('Planilhas', 'Escolha um contrato para ver os cadastros em tabela')}<div id="lista" class="g-contratos"></div>`),
  equipe: () => adicionando ? `${topo('Adicionar pessoa', 'Ela recebe um código e cria a própria senha', 'cancelarPessoa', 'fechar')}<form class="cartao" data-form="pessoa" novalidate><fieldset><label class="campo">Nome<input name="nome" maxlength="120" autocomplete="off"></label><label class="campo">Matrícula<input name="matricula" maxlength="20" autocomplete="off"></label><div class="campo"><span>Cargo</span>${escolha('cargo', 'Cargo', Object.entries(CARGOS), 'cadastrista')}</div></fieldset><div id="erro"></div><div class="acoes"><button class="btn">Adicionar</button></div></form>`
    : `<div class="linha"><div class="cresce">${topo('Equipe', 'Quem acessa e com qual cargo', 'voltarInicio')}</div>${bt('adicionar', '+ Adicionar')}</div>${codigo ? `<section class="cartao" role="status"><p class="muted">Código de <b>${esc(codigo.nome)}</b>, matrícula ${esc(codigo.matricula)}</p><p class="codigo">${esc(codigo.codigo)}</p><p class="muted">Entregue só para essa pessoa. Ela abre ${codigo.cargo === 'cadastrista' ? 'o app de campo' : 'este painel'} e toca em “Primeiro acesso”. Vale 7 dias e não aparece de novo.</p></section>` : ''}<div id="lista" class="bloco"></div>`,
  locais: () => {
    if (!mexendo) return `<div class="linha"><div class="cresce">${topo(caminho.length ? esc(caminho.at(-1).nome) : 'Contratos', caminho.length === 2 ? 'Ruas · ' + esc(caminho[0].nome) : caminho.length ? 'Núcleos deste contrato' : 'Contrato, depois núcleos, depois ruas', caminho.length ? 'subirLocal' : 'voltarInicio')}</div>${bt('novoLocal', '+ ' + tipo()[2])}</div><div id="lista" class="bloco"></div>`;
    const n = caminho.length, x = mexendo, campo = (k, t, v, m = 120) => `<label class="campo">${t}<input name="${k}" value="${esc(v)}" maxlength="${m}" autocomplete="off"></label>`;
    return `${topo(x.id ? 'Editar ' + tipo()[0] : tipo()[2], n ? 'Em ' + caminho.map((c) => esc(c.nome)).join(', ') : 'Depois você cria os núcleos dentro dele', 'fecharLocal', 'fechar')}<form class="cartao" data-form="local" novalidate>${n === 2 && !x.id ? '<label class="campo"><span>Ruas, uma por linha <small>(pode pôr o CEP no fim)</small></span><textarea name="nome" rows="6" placeholder="Rua das Flores 13360-000"></textarea></label>' : campo('nome', n === 0 ? 'Nome do contrato' : n === 1 ? 'Nome do núcleo' : 'Nome da rua', x.nome || '')}${n === 1 ? campo('cidade', 'Cidade', x.cidade || dentro().at(-1)?.cidade || '', 80) : ''}${n === 2 && x.id ? campo('cep', 'CEP (opcional)', x.cep || '', 9) : ''}<div id="erro"></div><div class="acoes"><button class="btn">Salvar</button></div></form>`;
  },
  perfil: () => `${topo(esc(S.usuario.nome), `Matrícula ${esc(S.usuario.matricula)} · ${CARGOS[S.usuario.cargo]}`)}<section class="cartao bloco"><h2>Seu acesso</h2><p class="muted">${admin() ? 'Você vê e edita todos os cadastros, aprova ou devolve, exporta a planilha, cria os locais e gerencia a equipe.' : 'Você vê e edita todos os cadastros, aprova ou devolve para correção e cria os locais. Equipe e planilha são do admin.'} Cadastros novos são feitos no app de campo.</p></section>${admin() ? '<section class="cartao bloco"><h2>Se você esquecer a senha</h2><p class="muted">Gere um código de emergência e guarde fora do computador. Com ele você cria outra senha em “Primeiro acesso ou esqueci a senha”. Ter um segundo admin também evita ficar trancado.</p></section>' : ''}<div class="acoes">${bt('senha', 'Trocar senha', 'sec')}${admin() ? bt('emergencia', 'Código de emergência', 'sec') : ''}${bt('sair', 'Sair da conta', 'sec')}</div>`,
};
function detalhe() {
  const acoes = devolvendo ? `<form class="cartao" data-form="devolver" novalidate><label class="campo">Por que a alteração foi recusada?<textarea name="motivo" maxlength="500">${esc(motivo)}</textarea></label>${alerta(erro)}<div class="acoes"><button class="btn">Recusar alteração</button>${bt('cancelar', 'Cancelar', 'sec')}</div></form>`
    : `${alerta(erro)}<div class="acoes">${C.pendente ? bt('aprovar', 'Aprovar alteração') + bt('devolver', 'Recusar alteração', 'sec') : bt('editar', 'Editar dados', 'sec')}${admin() ? bt('excluirCad', 'Excluir', 'sec') : ''}</div>`;
  return `${topo(esc(C.nome), `Nº ${C.numero} · ${dia(C.feito_em)} · ${esc(C.cadastrista)}`, 'fechar')}${faixa(C)}${faixaMotivo(C)}${devolvendo ? '' : pendente(C, true)}${acoes}${devolvendo ? '' : detalhes(C, parte, true)}`;
}
const formulario = () => `${topo('Editar cadastro Nº ' + C.numero, 'Se mudar dados do termo, a assinatura precisa ser colhida de novo', 'sairForm', 'fechar')}<form data-form="editar" novalidate>${partes(NOMES, parte, 'sempre')}<div class="cartao edicao">${NOMES.map((t, i) => grupo(i, F, t, i === parte ? 'ativa' : '')).join('')}</div>${alerta(erro)}<div class="acoes"><button class="btn">Salvar alterações</button>${bt('sairForm', 'Cancelar', 'sec')}</div></form>`;
function desenhar(foco = true) {
  if (!foco) return manter(app, pintar);
  pintar(); app.querySelector('h1')?.focus({ preventScroll: true });
}
function pintar() {
  if (S && (F || C || mexendo || adicionando || caminho.length || (aba === 'planilha' && P.contrato))) camada();
  if (!S) app.innerHTML = telaEntrada({ titulo: 'Painel de Cadastros', texto: 'Para controladores e admin', primeiro, erro, matricula });
  else {
    app.innerHTML = `<div class="painel${F ? ' editando' : ''}"><nav class="menu" aria-label="Menu"><div class="marca"><img src="/logo.png" alt="Elo Cadastros" width="48" height="48"><b>Elo Cadastros</b></div>${abas().map(([k, t, pc]) => `<button type="button" class="${pc ? 'so-pc' : ''}" data-a="aba" data-v="${k}"${k === menuDe(aba) ? ' aria-current="page"' : ''}>${icone(k)}<span>${t}</span></button>`).join('')}<div class="quem"><span class="av">${esc((S.usuario.nome.trim()[0] || '?').toUpperCase())}</span><span><b>${esc(S.usuario.nome)}</b>${CARGOS[S.usuario.cargo]}</span></div></nav><main class="rolagem">${F ? formulario() : C ? detalhe() : TELAS[aba]()}</main></div>`;
    trocarLista(true);
  }
}
async function falhar(e) {
  if (!S || F) { erro = e.message; if (F && etapaDo(e.campo) >= 0) parte = etapaDo(e.campo); desenhar(false); return focarCampo(app, e.campo); }
  if (C) {
    if (['versao_antiga', 'fora_de_analise'].includes(e.codigo)) { try { C = await api.ler('cadastros/' + C.id); devolvendo = false; erro = 'Este cadastro mudou enquanto você olhava. Já está na versão atual: confira antes de decidir.'; } catch { erro = e.message; } } else erro = e.message;
    desenhar(false); return focarCampo(app, e.campo);
  }
  const q = document.getElementById('erro'); if (q && e.campo) { q.innerHTML = alerta(e.message); focarCampo(app, e.campo); } else avisar(e.message);
}
const voltarLista = () => { limpar(); segurar(); desenhar(); atualizar(); };
const acesso = async (id, corpo, t) => { await api.enviar('PUT', 'equipe/' + id, corpo); if (codigo?.id === id) codigo = null; avisar(t); desenhar(false); await atualizar(); };
const pessoa = (id) => L.pessoas.find((p) => p.id === id);
const podeSair = async () => !sujo || (await confirmar('Descartar as alterações?', 'O que você mudou neste cadastro ainda não foi salvo.', 'Descartar', 'Continuar editando')) === true;
// Antes de tirar o acesso de quem ainda tem cadastro para corrigir
const semDono = (p) => (p.cargo === 'cadastrista' ? `\n${p.abertos ? `${p.nome} tem ${p.abertos} cadastro(s) para corrigir. Depois, use “Passar ${p.abertos}” para dar a outro cadastrista.\n` : ''}Se o celular dessa pessoa tiver cadastros sem enviar, peça para enviar antes.` : '');
const irPara = async (v) => { if (!(await podeSair())) return; abrindo++; desfazer = null; limpar(); aba = v; pag = [0]; adicionando = false; caminho = []; mexendo = L = codigo = null; falha = ''; filtro = { busca: '', situacao: '' }; desenhar(); atualizar(); };
ligar(app, {
  primeiro() { matricula = app.querySelector('[name=matricula]').value; primeiro = !primeiro; erro = ''; desenhar(); },
  aba: (v) => irPara(v),
  voltarInicio: () => irPara('inicio'),
  async restaurar(id) {
    if (!(await confirmar('Restaurar o cadastro?', 'Ele volta para a lista de cadastros, com o histórico que tinha.', 'Restaurar'))) return;
    try { await api.enviar('POST', `lixeira/${id}/restaurar`, {}); avisar('Cadastro restaurado'); await atualizar(); } catch (e) { avisar(e.message); }
  },
  abrir(v) {
    const minha = ++abrindo; app.querySelector(`[data-v="${v}"]`)?.classList.add('indo');
    api.ler('cadastros/' + v).then((c) => { if (minha === abrindo && S) { limpar(); C = c; parte = 0; desenhar(); } }, (e) => { if (minha !== abrindo || !S) return; app.querySelector('.indo')?.classList.remove('indo'); falhar(e); });
  },
  lerMotivo() { confirmar('Alteração recusada', C.motivo, 'Fechar', ''); },
  enderecoAtual() { escolherLocal(F, 'rua_id', F.rua_id); sujo = true; desenhar(false); },
  senha() { trocarSenha(api); },
  emergencia() {
    perguntar('Código de emergência', 'O código anterior, se houver, deixa de valer.', [['atual', 'Sua senha', 'current-password']], 'Gerar código', (v) => api.enviar('POST', 'emergencia', v))
      .then((r) => r && confirmar('Anote este código', `${r.codigo.match(/.{4}/g).join(' ')}\nEle vale uma vez, não vence e não aparece de novo. Guarde em lugar seguro.`, 'Já anotei', ''));
  },
  parte(v) { parte = +v; desenhar(false); },
  entrarLocal(v) { caminho.push(L.locais.find((x) => x.id === v)); pag = [0]; desenhar(); },
  subirLocal() { caminho.pop(); pag = [0]; desenhar(); atualizar(); },
  novoLocal() { mexendo = {}; desenhar(false); app.querySelector('[name=nome]').focus(); },
  mudarLocal(v) { mexendo = L.locais.find((x) => x.id === v); desenhar(false); app.querySelector('[name=nome]').focus(); },
  fecharLocal() { mexendo = null; desenhar(); },
  async excluirLocal(v) {
    const x = L.locais.find((y) => y.id === v), f = L.locais.filter((y) => y.pai === v), netos = L.locais.filter((y) => f.some((z) => z.id === y.pai)).length, n = (q, a, b) => (q ? `${q} ${q === 1 ? a : b}` : '');
    const junto = x.nivel === 1 ? [n(f.length, 'núcleo', 'núcleos'), n(netos, 'rua', 'ruas')] : [n(f.length, 'rua', 'ruas')];
    if (!(await confirmar('Excluir ' + x.nome + '?', `${junto.some(Boolean) ? 'Sai junto: ' + junto.filter(Boolean).join(' e ') + '.\n' : ''}O cadastrista não vai mais poder escolher. Os cadastros já feitos continuam.`, 'Excluir'))) return;
    const r = await api.enviar('POST', `locais/${v}/excluir`, {}); vez++; L = r; desfazer = { id: v, nome: x.nome }; trocarLista(true);
  },
  async desfazerLocal() { const r = await api.enviar('POST', `locais/${desfazer.id}/restaurar`, {}); vez++; L = r; desfazer = null; avisar('Voltou para a lista'); trocarLista(true); },
  adicionar() { adicionando = true; desenhar(false); app.querySelector('[name=nome]').focus(); },
  cancelarPessoa() { adicionando = false; desenhar(); },
  async depois() {
    const prox = pag.at(-1) + vistos;
    if (L?.tem_mais && prox >= L.cadastros.length) { maisIndo = true; try { if (!(await carregar(true))) return trocarLista(true); } finally { maisIndo = false; } }
    pag.push(prox); trocarLista();
  },
  antes() { if (pag.length > 1) pag.pop(); trocarLista(); },
  fechar: voltarLista,
  termo: () => abrirTermo(api, C),
  verMapa() { mapaDoImovel(C.nome, C.gps); },
  async editar() { guardarLocais((await api.ler('locais')).locais); parte = 0; base = { ...C.dados }; F = abrirLocal({ ...C.dados }); sujo = false; erro = ''; desenhar(); },
  async sairForm() { if (!(await podeSair())) return; F = base = null; sujo = false; segurar(); parte = 0; erro = ''; desenhar(); },
  async aprovar() { await api.mudar('POST', `cadastros/${C.id}/aprovar`, { versao: C.versao }); avisar('Alteração aprovada'); voltarLista(); },
  async reanalisar() { C = await api.mudar('POST', `cadastros/${C.id}/reanalisar`, { versao: C.versao }); erro = ''; avisar('Voltou para análise'); desenhar(); },
  async excluirCad() {
    if (!(await confirmar('Excluir para sempre?', `O cadastro Nº ${C.numero}, de ${C.nome}, a assinatura e o histórico serão apagados. Não dá para desfazer.`, 'Excluir para sempre'))) return;
    await api.mudar('POST', `cadastros/${C.id}/excluir`, { versao: C.versao }); avisar('Cadastro excluído'); voltarLista();
  },
  devolver() { devolvendo = true; erro = ''; desenhar(false); app.querySelector('textarea').focus(); },
  cancelar() { devolvendo = false; motivo = erro = ''; desenhar(false); },
  recarregar() { atualizar(); },
  abrirContrato(v) { const x = L.locais.find((y) => y.id === v); P = { ...novoP(), contrato: { id: v, nome: x.nome } }; caboG = ''; desenhar(); atualizar(); },
  async voltarContratos() {
    if (mudouGrade() && (await confirmar('Sair sem salvar?', 'As mudanças desta tabela ainda não foram salvas.', 'Sair sem salvar', 'Continuar')) !== true) return;
    P = novoP(); L = null; falha = ''; caboG = ''; desenhar(); atualizar();
  },
  async tabela(v) {
    if ((v || '') === P.aberta) return;
    if (mudouGrade() && (await confirmar('Trocar de tabela?', 'As mudanças desta tabela ainda não foram salvas.', 'Trocar mesmo assim', 'Continuar')) !== true) return;
    const t = P.tabelas.find((x) => x.id === v); P.aberta = t ? t.id : ''; P.v = t ? G.vistaDe(t) : G.vistaPadrao(); P.base = G.assinatura(P.v); P.mostrar = 200; caboG = ''; desenhar(false);
  },
  ordenar(v) { const [k, d] = P.v.ordem; P.v.ordem = [v, k === v ? -d : 1]; P.mostrar = 200; preencherGrade(); app.querySelector(`[data-a="ordenar"][data-v="${v}"]`)?.focus(); },
  maisLinhas() { P.mostrar += 300; preencherGrade(true); },
  async colunas() {
    const nv = await G.escolherColunas(P.v.cols); if (!nv) return;
    P.v.cols = nv; for (const k of Object.keys(P.v.f.cols)) if (!nv.includes(k)) delete P.v.f.cols[k];
    if (!nv.includes(P.v.ordem[0])) P.v.ordem = [nv[0], 1];
    preencherGrade();
  },
  limparFiltros() { P.v.f = G.filtrosVazios(); P.mostrar = 200; caboG = ''; desenhar(false); },
  async novaTabela() {
    const r = await G.nomear('Nova tabela', '', 'Criar tabela', (nome) => api.enviar('POST', 'tabelas', { contrato: P.contrato.id, nome, colunas: P.v.cols, filtros: G.filtrosDe(P.v) }));
    if (!r) return; P.tabelas = r.tabelas; P.aberta = r.id; P.base = G.assinatura(P.v); avisar('Tabela criada com as colunas e filtros que você está vendo'); caboG = ''; desenhar(false);
  },
  async salvarTabela() {
    const t = P.tabelas.find((x) => x.id === P.aberta), r = await api.enviar('PUT', 'tabelas/' + t.id, { nome: t.nome, colunas: P.v.cols, filtros: G.filtrosDe(P.v) });
    P.tabelas = r.tabelas; P.base = G.assinatura(P.v); avisar('Tabela salva'); caboG = ''; desenhar(false);
  },
  async renomearTabela() {
    const t = P.tabelas.find((x) => x.id === P.aberta), r = await G.nomear('Renomear tabela', t.nome, 'Salvar nome', (nome) => api.enviar('PUT', 'tabelas/' + t.id, { nome, colunas: t.colunas, filtros: t.filtros }));
    if (!r) return; P.tabelas = r.tabelas; avisar('Nome alterado'); caboG = ''; desenhar(false);
  },
  async excluirTabela() {
    const t = P.tabelas.find((x) => x.id === P.aberta);
    if (!(await confirmar(`Excluir a tabela “${t.nome}”?`, 'Os cadastros não mudam. Só esta tabela deixa de existir.', 'Excluir'))) return;
    const r = await api.enviar('POST', `tabelas/${t.id}/excluir`, {}); P.tabelas = r.tabelas; P.aberta = ''; P.v = G.vistaPadrao(); P.base = G.assinatura(P.v); avisar('Tabela excluída'); caboG = ''; desenhar(false);
  },
  exportarGrade() {
    const salva = P.tabelas.find((t) => t.id === P.aberta), arq = planilha(G.xlsx(P.vis, P.v.cols), G.largurasXlsx(P.v.cols)), a = document.createElement('a'), url = URL.createObjectURL(arq);
    a.href = url; a.download = `${P.contrato.nome}${salva ? ' - ' + salva.nome : ''}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '') + '.xlsx'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 10000); avisar('Planilha exportada');
  },
  async codigo(v) {
    const p = pessoa(v); if (!p.pendente && !(await confirmar('Gerar código novo?', `${p.nome} sai de todos os aparelhos e a senha atual deixa de valer. Com o código, cria outra senha.`, 'Gerar código'))) return;
    codigo = await api.enviar('POST', `equipe/${v}/codigo`, {}); desenhar(); atualizar();
  },
  async bloquear(v) { const p = pessoa(v); if (await confirmar(`Bloquear ${p.nome}?`, 'A pessoa sai na hora e não entra mais até você liberar.' + semDono(p), 'Bloquear')) await acesso(v, { ativo: false }, 'Acesso bloqueado'); },
  liberar: (v) => acesso(v, { ativo: true }, 'Acesso liberado'),
  async passar(v) {
    const p = pessoa(v), ops = L.pessoas.filter((x) => x.id !== v && x.ativo && x.cargo === 'cadastrista').map((x) => [x.id, x.nome]); if (!ops.length) return avisar('Não há outro cadastrista liberado.');
    const para = await opcoes(`Passar ${p.abertos} de ${p.nome} para`, ops); if (!para) return;
    const r = await api.enviar('POST', `equipe/${v}/transferir`, { para }); avisar(`${r.passados} cadastro(s) passados`); await atualizar();
  },
  async exportar() {
    const linhas = [], cs = ETAPAS.flatMap((e) => e[1]).filter(([k]) => !['contrato_id', 'nucleo_id', 'rua_id'].includes(k));
    for (let depois = 0; ;) { const r = await api.ler('exportar' + (depois ? '?depois=' + depois : '')); linhas.push(...r.linhas); if (r.linhas.length < 2000) break; depois = r.linhas.at(-1).numero; }
    const rua = (d) => { const n = ', ' + d.numero; return d.rua?.endsWith(n) ? d.rua.slice(0, -n.length) : d.rua; }, v = (d, k) => (d[k] ? mostrar(k, d[k]) : '');
    const arq = planilha([['Número', 'Data', 'Situação', 'Assinado', 'Cadastrista', 'Contrato', 'Núcleo', 'Rua', ...cs.map((c) => c[1]), 'Cidade', 'CEP', 'Latitude', 'Longitude'],
      ...linhas.map((l) => [l.numero, dia(l.feito_em), SITUACAO[l.situacao], l.assinado ? 'Sim' : 'Não', l.cadastrista, l.dados.contrato, l.dados.nucleo || l.dados.bairro, rua(l.dados), ...cs.map(([k]) => v(l.dados, k)), l.dados.cidade, v(l.dados, 'cep'), l.gps?.lat, l.gps?.lng])], [9, 12, 12, 10, 24, 22, 22, 34, 34]);
    const a = document.createElement('a'), url = URL.createObjectURL(arq); a.href = url; a.download = 'cadastros.xlsx'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 10000); avisar('Planilha exportada');
  },
  async sair() { if (!(await podeSair())) return; api.enviar('POST', 'sair', {}).catch(() => {}); limpar(); S = null; guardar(); suspenso = L = codigo = mexendo = null; P = novoP(); caminho = []; adicionando = false; desenhar(); },
}, {
  async local(f) {
    const v = (k) => f.elements[k]?.value ?? '', novo = !mexendo.id;
    const ruas = novo && caminho.length === 2, linhas = v('nome').split(/\r?\n/), soma = { criados: 0, existiam: 0, completados: 0 }; let r;
    for (let i = 0; i === 0 || (ruas && i < linhas.length); i += 1000) { // muitas ruas vão em partes
      try { r = await api.enviar(novo ? 'POST' : 'PUT', novo ? 'locais' : 'locais/' + mexendo.id, { nome: ruas ? linhas.slice(i, i + 1000).join('\n') : v('nome'), cidade: v('cidade'), cep: v('cep'), ...(novo && caminho.length ? { pai: caminho.at(-1).id } : {}) }); }
      catch (e) { if (i) e.message = `As ${i} primeiras linhas já entraram. No resto: ${e.message}`; throw e; }
      for (const k in soma) soma[k] += r[k] || 0;
    }
    vez++; L = r; mexendo = null; segurar();
    avisar(!novo ? 'Alteração salva' : [soma.criados === 1 ? 'Criado' : soma.criados + ' criados', soma.completados && soma.completados + ' com CEP completado', soma.existiam && soma.existiam + ' já existiam'].filter(Boolean).join(', ')); desenhar();
  },
  async entrar(f) { matricula = f.elements.matricula.value; S = await entrar(api, primeiro, f); guardar(); primeiro = false; erro = matricula = ''; aba = abas()[0][0]; L = null; if (suspenso?.quem === S.usuario.id) { ({ aba, C, F, base, sujo, devolvendo, motivo, parte } = suspenso); avisar('Continuando de onde você parou'); } suspenso = null; desenhar(); atualizar(); },
  async devolver(f) { motivo = f.elements.motivo.value; if (motivo.trim().length < 3) return falhar({ message: 'Escreva o motivo para o cadastrista saber por que foi recusado.', campo: 'motivo' }); await api.mudar('POST', `cadastros/${C.id}/devolver`, { versao: C.versao, motivo }); avisar('Alteração recusada'); voltarLista(); },
  async editar() {
    const ruim = conferir(F, [0, 1, 2, 3, 4]); if (ruim) return falhar({ message: ruim[1], campo: ruim[0] });
    try { const v = C.versao, c = await api.mudar('PUT', 'cadastros/' + C.id, { versao: v, dados: F }); C = c; F = base = null; sujo = false; parte = 0; erro = ''; segurar(); avisar(C.versao === v ? 'Nada foi alterado' : 'Alterações salvas'); desenhar(); }
    catch (e) {
      if (e.codigo !== 'versao_antiga') throw e;
      const c = await api.ler('cadastros/' + C.id), j = juntar(F, base, c.dados); C = c; base = { ...c.dados }; F = abrirLocal(j.dados); erro = j.texto; desenhar(false);
    }
  },
  async pessoa(f) { codigo = await api.enviar('POST', 'equipe', { nome: f.elements.nome.value, matricula: f.elements.matricula.value, cargo: f.elements.cargo.value }); adicionando = false; desenhar(); atualizar(); },
}, falhar);
app.addEventListener('input', (e) => {
  const t = e.target;
  if (entradaGrade(t)) return;
  if (t.id === 'busca' || t.id === 'situacao') { filtro[t.id] = t.value; clearTimeout(relogio); relogio = setTimeout(() => { pag = [0]; atualizar(); }, 300); } else if (F && t.name) { erro = ''; sujo = true; app.querySelector('form>.alerta')?.remove(); if (ehLocal(t.name)) { escolherLocal(F, t.name, t.value); if (t.name !== 'numero') desenhar(false); } else { aplicar(F, t); if (t.name === 'vinculo') desenhar(false); } } else if (t.name === 'motivo') motivo = t.value;
});
// ---------- Planilha: dois cliques numa célula para editar ----------
const linhaDe_ = (td) => P.linhas.find((x) => x.id === td.closest('tr[data-l]')?.dataset.l);
function abrirCelula(td) {
  const l = linhaDe_(td), k = td.dataset.k; if (!l || !k) return;
  if (!G.EDITAVEL[k]) return td.closest('tr').querySelector('.g-abrir')?.click();
  const campo = G.EDITAVEL[k], ops = G.opcoesDe(k), atual = String(l.dados?.[campo] ?? '');
  if (cel) return;
  if (l.situacao === 'analise') return avisar('Este cadastro tem uma alteração pendente. Aprove ou recuse ela antes, abrindo o cadastro.');
  if (k === 'unidades' && l.dados?.vinculo !== '5') return avisar('Unidades só vale quando a relação é “Responsável por várias unidades”.');
  cel = { l, k, campo, atual, td, html: td.innerHTML, salvando: false };
  td.classList.add('editando');
  td.innerHTML = ops
    ? `<select class="g-edit" aria-label="Editar ${esc(G.nomeDe(k))}">${(ops.includes(atual) ? ops : [atual, ...ops]).map((o) => `<option${o === atual ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`
    : `<input class="g-edit" aria-label="Editar ${esc(G.nomeDe(k))}" value="${esc(atual)}" maxlength="200" autocomplete="off">`;
  const el = td.querySelector('.g-edit'); el.focus(); if (!ops) el.select();
}
function fecharCelula(c, texto) { if (cel === c) cel = null; c.td.classList.remove('editando'); if (texto !== undefined) c.td.innerHTML = c.html; }
async function salvarCelula() {
  const c = cel; if (!c || c.salvando) return;
  const el = c.td.querySelector('.g-edit'); if (!el) return;
  let v = el.value.replace(/\s+/g, ' ').trim(); if (c.campo === 'nasc' || c.campo === 'desde') v = mascaraData(v);
  if (v === c.atual.trim()) return fecharCelula(c, '');
  c.salvando = true;
  try {
    if (c.l.assinado && G.DO_TERMO.includes(c.campo) && (await confirmar('Mudar este dado do termo?', `${G.nomeDe(c.k)} faz parte do termo assinado. Ao mudar, a assinatura deste cadastro deixa de valer e o cadastrista precisa colher de novo.`, 'Mudar e apagar assinatura', 'Cancelar')) !== true) return fecharCelula(c, '');
    const d = { ...c.l.dados, [c.campo]: v };
    if (c.campo === 'numero') d.rua = G.bruto(c.l, 'rua') + ', ' + v;
    const r = await api.mudar('PUT', 'cadastros/' + c.l.id, { versao: c.l.versao, dados: d });
    const i = P.linhas.findIndex((x) => x.id === c.l.id);
    if (i >= 0) P.linhas[i] = { ...c.l, ...Object.fromEntries(['situacao', 'motivo', 'versao', 'nome', 'rua', 'bairro', 'alterado_em', 'dados', 'gps', 'assinado'].filter((k) => k in r).map((k) => [k, r[k]])) };
    cel = null; avisar(r.versao === c.l.versao ? 'Nada foi alterado' : c.l.assinado && !r.assinado ? 'Salvo. A assinatura deste cadastro foi apagada.' : 'Salvo'); preencherGrade(true);
  } catch (e) {
    if (e.codigo === 'versao_antiga') { fecharCelula(c, ''); avisar('Outra pessoa mexeu neste cadastro. A planilha foi atualizada, tente de novo.'); desenhado = ''; await atualizar(); return; }
    c.salvando = false; avisar(e.message); const x = c.td.querySelector('.g-edit'); if (x && cel === c) x.focus();
  }
}
app.addEventListener('dblclick', (e) => { const td = e.target.closest('table.grade td[data-k]'); if (td && !e.target.closest('button,input,select,a') && aba === 'planilha' && !F && !C) { getSelection()?.removeAllRanges(); abrirCelula(td); } });
app.addEventListener('keydown', (e) => {
  if (!cel || !e.target.classList?.contains('g-edit')) return;
  if (e.key === 'Enter') { e.preventDefault(); salvarCelula(); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (!cel.salvando) fecharCelula(cel, ''); }
});
app.addEventListener('focusout', (e) => { if (cel && e.target.classList?.contains('g-edit') && !cel.salvando && !e.relatedTarget?.closest?.('.g-edit')) setTimeout(() => { if (cel && !cel.salvando && !document.querySelector('dialog[open]')) salvarCelula(); }, 0); });
app.addEventListener('change', (e) => { if (cel && e.target.classList?.contains('g-edit') && e.target.tagName === 'SELECT') salvarCelula(); });
app.addEventListener('change', async (e) => {
  const id = e.target.dataset.cargo; if (!id) return; const cargo = e.target.value, p = pessoa(id);
  try { if (p.cargo === 'cadastrista' && !(await confirmar('Trocar o cargo?', `${p.nome} passa a ser ${CARGOS[cargo].toLowerCase()} e usa o painel, não mais o app de campo.` + semDono(p), 'Trocar'))) { desenhado = ''; return trocarLista(true); } await acesso(id, { cargo }, 'Cargo alterado. A pessoa precisa entrar de novo.'); }
  catch (x) { avisar(x.message); desenhado = ''; await atualizar(); }
});
const renovar = () => { if (S && !document.hidden && !C && !F && !maisIndo && !mexendo && !cel && aba !== 'locais' && !(aba === 'planilha' && P.linhas.length > 3000) && !(L?.cadastros?.length > 500) && !document.querySelector('dialog[open]')) atualizar(); };
let ajuste; addEventListener('resize', () => { clearTimeout(ajuste); ajuste = setTimeout(() => trocarLista(true), 120); });
addEventListener('beforeunload', (e) => { if (sujo) e.preventDefault(); });
ligarVoltar(() => S && (F || C || mexendo || adicionando || caminho.length || (aba === 'planilha' && P.contrato)), () => { app.querySelector('main .linha>.bola[data-a]')?.click(); });
setInterval(renovar, 20000); document.addEventListener('visibilitychange', renovar);
desenhar(false); atualizar();
