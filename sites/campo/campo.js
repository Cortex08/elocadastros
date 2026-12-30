import { pendente, esc, chip, bt, topo, alerta, iniciais, dia, textoGps, grupo, detalhes, conferir, avisar, uuid, ico, criarApi, telaEntrada, entrar, ligar, ligarVoltar, camada, segurar, manter, confirmar, trocarSenha, juntar, motivo, focarCampo, caber, etapaDo, partes, resumoDados, faixa, abrirTermo, aplicar, temDoc, guardarLocais, abrirLocal, escolherLocal, ehLocal, primeiraRua, localExiste, escolha } from './comum.js';
import { quadro, areaAssinatura, telaCheia, ajustar, vale } from './assinatura.js';
import { inicio, hoje, nesteMes, vazioLista } from './inicio.js';
import { criarLocalizador } from './localizar.js';
import { mapaDoImovel } from './mapa.js';
const app = document.getElementById('app');
const ler = (k, p = null) => { try { return JSON.parse(localStorage.getItem('campo.' + k)) ?? p; } catch { return p; } };
const gravar = (k, v) => { try { if (v == null) localStorage.removeItem('campo.' + k); else localStorage.setItem('campo.' + k, JSON.stringify(v)); return true; } catch { return false; } };
let S = ler('sessao'), aba = 'cadastro', C = null, F = null, primeiro = false, erro = '', matricula = '', L = null, falhaLista = '', filtro = { busca: '', situacao: '', escopo: '' }, vez = 0, enviando = false, relogio, pag = [0], vistos = 0, parte = 0, ultimo = '', ver = 'dia', N = null, abrindo = 0;
const GRUPOS = [[0], [1], [2], [3, 4]], FIM = 5, CONFERE = 4, TODAS = [0, 1, 2, 3, 4]; // telas: 4 de perguntas (a de água tem a localização), depois conferência e assinatura
const telaDo = (campo) => (campo === 'gps' ? 2 : campo === 'assinatura' ? FIM : GRUPOS.findIndex((g) => g.includes(etapaDo(campo))));
const DO_TERMO = 'nome cpf rg tel email rua bairro cidade cep protocolo vinculo desde unidades familias endresp docs outro'.split(' ');
// O que o responsável leu ao assinar, sem diferenças que não aparecem no termo (pontos do CPF, sobras de campos escondidos)
const chaveTermo = (d) => JSON.stringify(DO_TERMO.map((k) => { const v = String(d[k] ?? '').replace(/\s+/g, ' ').trim(); return ['cpf', 'tel', 'cep'].includes(k) ? v.replace(/\D/g, '') : (['unidades', 'familias'].includes(k) && d.vinculo !== '5') || (k === 'outro' && !temDoc(d, 'outro')) ? '' : v; }));
const precisaAssinar = () => !F.edita || !F.assinado || chaveTermo(F.dados) !== chaveTermo(F.antes);
// A assinatura só vale para os dados que estavam na tela quando ela foi feita
function conferirAssinatura() {
  if (!(F.tracos.length || F.contrato || F.ok) || F.termo === chaveTermo(F.dados)) return true;
  F.tracos.length = 0; F.contrato = F.ok = false; F.refazer = true; F.termo = null; return false;
}
const AVISO = 'aviso-rascunho-1'; // versão do texto sobre uso dos dados; muda quando o texto mudar
// Fase de teste: mostra "Pular", que completa a etapa com dados fictícios. Para o uso real, trocar por false.
const TESTE = true, EXEMPLO = { nome: 'TESTE Morador Fictício', cpf: '52998224725', numero: '100', qtd: '3', vinculo: '1', desde: '01/01/2020', unidades: '2', docs: 'rg,cpf,indicacao,posse', outro: 'Documento de teste' };
const uid = () => S?.usuario.id;
const fila = () => ler('fila.' + uid(), []);
const rascunho = () => ler('rascunho.' + uid());
// Cadastro novo tem um rascunho por pessoa; alteração e correção da fila têm um por cadastro
const chaveF = (f) => (f.edita || f.daFila ? `edicao.${uid()}.${f.edita || f.id}` : 'rascunho.' + uid());
const guardarRascunho = () => { if (!F || ((F.edita || F.daFila) && !F.mexeu)) return; F.em = Date.now(); if (!gravar(chaveF(F), F)) avisar('Sem espaço no aparelho para guardar o rascunho.'); };
const minhas = (p) => { try { return Object.keys(localStorage).filter((k) => k.startsWith('campo.' + p)).map((k) => k.slice(6)); } catch { return []; } };
const edicoes = () => minhas(`edicao.${uid()}.`).map((k) => ler(k)).filter(Boolean);
for (const k of [...minhas('rascunho.'), ...minhas('edicao.')]) { const f = ler(k); if (f?.em && Date.now() - f.em > 7 * 864e5) gravar(k, null); } // dado de morador não fica esquecido no aparelho
const api = criarApi(() => S?.token, (m, usado) => {
  for (const d of document.querySelectorAll('dialog[open]')) if (d.matches('.cheia')) d.dispatchEvent(new Event('salvar')); else d.close();
  onde.parar(); guardarRascunho(); if (ler('sessao')?.token === usado) gravar('sessao', null); // outra pessoa pode ter entrado em outra aba
  S = null; C = null; F = null; L = null; erro = m; desenhar();
});

const onde = criarLocalizador(api, { usuario: () => S?.usuario, ler, gravar, mudou: () => { const b = app.querySelector('.aovivo'); if (b) b.outerHTML = onde.botao(); } });
const pedirLocal = () => onde.perguntar().then(renovar);

// ---------- Fila: cadastro feito sem internet fica no aparelho até a API confirmar ----------
async function enviarFila() {
  if (!S || enviando || !fila().some((x) => !x.erro)) return;
  enviando = true;
  const dono = uid(), chave = 'fila.' + dono; let enviados = 0, feito = null;
  const pular = new Set(), trabalho = async () => {
    for (;;) {
      if (uid() !== dono) break;
      const x = ler(chave, []).find((y) => !y.erro && !pular.has(y.id)); if (!x) break;
      const tirar = (fn) => gravar(chave, ler(chave, []).flatMap((y) => (y.id === x.id && y.pedido === x.pedido ? fn(y) : [y])));
      try {
        const { edita, antes, ...corpo } = x; if (edita) delete corpo.id;
        const r = await api.repetir(edita ? 'PUT' : 'POST', edita ? 'cadastros/' + edita : 'cadastros', { ...corpo, enviado_em: new Date().toISOString() }, 2);
        if (x.id === ultimo) feito = r;
        if (!tirar(() => [])) break; enviados++;
        if (!edita && uid() === dono) { const g = N || ler('feitos.' + dono); if (g?.data === hoje()) { const q = new Date(x.assinado_em); if (nesteMes(q)) g.mes++; if (q.toLocaleDateString('pt-BR') === hoje()) g.dia++; N = g; gravar('feitos.' + dono, g); } }
      } catch (e) {
        if (e.status >= 500) { pular.add(x.id); const agora = Date.now(), conta = !x.tent_em || agora - x.tent_em > 6e5, t = (x.tent || 0) + (conta ? 1 : 0); tirar((y) => [t >= 6 ? { ...y, erro: 'O sistema não aceitou este envio depois de várias tentativas. Toque para abrir e tentar de novo, ou fale com o admin.', codigo: 'servidor' } : conta ? { ...y, tent: t, tent_em: agora } : y]); continue; } // este fica para depois, sem segurar os outros
        if (e.passageiro || e.status === 401) break;
        if (!tirar((y) => [{ ...y, erro: e.message, campo: e.campo, codigo: e.codigo }])) break;
      }
    }
  };
  try { if (navigator.locks) await navigator.locks.request(chave, { ifAvailable: true }, (t) => (t ? trabalho() : null)); else await trabalho(); } finally { enviando = false; }
  if (enviados) avisar(enviados === 1 ? 'Cadastro salvo e enviado' : enviados + ' cadastros salvos e enviados');
  if (feito && uid() === dono && !F && !C && aba === 'cadastro') { C = feito; parte = 0; ultimo = ''; return desenhar(); }
  if (uid() === dono && !F && !C) { await carregar(); renovar(); }
}
async function contagem() { // guardada por dia, para aparecer mesmo sem internet
  const k = 'feitos.' + uid(), g = ler(k); N = g?.data === hoje() ? g : null;
  try { N = { ...(await api.ler('feitos')), data: hoje() }; if (S) gravar(k, N); } catch { /* fica a última do dia */ }
}
async function carregar(mais) {
  if (!S || aba === 'perfil') return;
  const minha = ++vez, p = aba !== 'cadastro' ? Object.fromEntries(Object.entries(filtro).filter(([, v]) => v)) : ver === 'corrigir' ? { situacao: 'corrigir' } : { periodo: ver };
  const conta = aba === 'cadastro' && !mais && contagem();
  if (mais && L?.cadastros.length) p.antes = String(L.cadastros.at(-1).numero); else if (L?.cadastros.length > 50) p.limite = String(Math.min(500, L.cadastros.length));
  try { const r = await api.buscar(p); if (minha !== vez) return; L = mais ? { ...r, cadastros: [...L.cadastros, ...r.cadastros] } : r; falhaLista = ''; await conta; return true; }
  catch (e) { if (minha === vez) falhaLista = e.message; await conta; }
}
guardarLocais(ler('locais', []));
async function buscarLocais() { // fica guardado no aparelho para funcionar sem internet
  if (!S) return;
  try {
    const { locais } = await api.ler('locais'); if (JSON.stringify(locais) === JSON.stringify(ler('locais'))) return;
    gravar('locais', locais); guardarLocais(locais); const f = F; if (!f) return; abrirLocal(f.dados); if (f.n !== 1) return;
    const a = document.activeElement; if (!a?.matches?.('input:not([type=hidden])')) return desenhar(false);
    a.addEventListener('blur', () => setTimeout(() => { if (F === f && f.n === 1) desenhar(false); }, 450), { once: true }); // não mexe na tela enquanto a pessoa digita
  } catch { /* usa a lista guardada */ }
}
// Atualiza só o que mudou: a busca que a pessoa está digitando não é tocada
function renovar() { if (!S || F || C || document.querySelector('dialog[open]')) return; if (aba === 'cadastro') desenhar(false); else listar(); }
async function atualizar() { buscarLocais(); await carregar(); renovar(); }

// ---------- Telas ----------
const cartao = (c) => `<button type="button" class="cartao item linha" data-a="abrir" data-v="${c.id}"><span class="cresce"><b>${esc(c.nome)}</b><small>Nº ${c.numero} · ${esc(c.rua)}${aba === 'consulta' && filtro.escopo ? ' · ' + esc(c.cadastrista) : ''}</small></span>${chip(c.situacao)}</button>`;
const naFila = () => fila().map((x) => `<button type="button" class="cartao item linha" data-a="daFila" data-v="${x.id}"><span class="cresce"><b>${esc(x.dados.nome)}</b><small>${esc(x.erro || (x.edita ? 'Alteração: vai sozinha' : 'Vai sozinho') + ' quando houver internet')}</small></span><span class="chip ${x.erro ? 'corrigir' : 'fila'}">${x.erro ? 'Corrigir' : 'Na fila'}</span></button>`);
const paradas = () => edicoes().map((f) => `<button type="button" class="cartao item linha" data-a="retomar" data-v="${f.edita || f.id}"><span class="cresce"><b>${esc(f.dados.nome)}</b><small>Correção pela metade, etapa ${f.n + 1} de ${FIM + 1}</small></span><span class="chip fila">Continuar</span></button>`);
const vazio = (t) => `<p class="vazio">${t}</p>`;
const TELAS = {
  cadastro() { const r = rascunho(); return inicio({ onde: onde.botao(), usuario: S.usuario, ver, N, fila: fila(), etapa: r && Math.min(r.n, FIM) + 1, total: FIM + 1 }); },
  consulta: () => `${topo(filtro.escopo ? 'Todos os cadastros' : 'Seus cadastros', filtro.escopo ? 'Só para consultar. Alterar, só os seus' : 'Toque em um cadastro para ver ou alterar')}<div class="filtros">${escolha('escopo', 'Mostrar', [['', 'Só os meus'], ['todos', 'Todos da equipe']], filtro.escopo, { atr: 'id="escopo"' })}<input id="busca" type="search" aria-label="Buscar cadastro" placeholder="Nome, CPF, rua…" value="${esc(filtro.busca)}">${escolha('situacao', 'Situação', [['', 'Todas'], ['analise', 'Em análise'], ['corrigir', 'Corrigir'], ['aprovado', 'Aprovado']], filtro.situacao, { atr: 'id="situacao"' })}</div><div id="lista" class="bloco"></div>`,
  perfil: () => `<div class="linha"><div class="bola">${esc(iniciais(S.usuario.nome))}</div><div class="cresce"><h1 tabindex="-1">${esc(S.usuario.nome)}</h1><p class="muted">Matrícula ${esc(S.usuario.matricula)}</p></div><span class="chip">Cadastrista</span></div>
    <section class="cartao bloco"><h2>Seu acesso</h2><p class="muted">Você faz cadastros novos e altera apenas os seus. Em Consulta, também pode ver os cadastros da equipe, só para ler. Quem aprova é o controlador, no painel.</p></section>
    <section class="cartao bloco"><h2>Neste aparelho</h2><p class="muted">${fila().length ? `${fila().length} cadastro(s) esperando envio.` : 'Tudo enviado.'}${rascunho() || edicoes().length ? ' Há cadastro pela metade.' : ''} ${navigator.onLine ? 'Conectado.' : 'Sem internet.'}</p>${deOutros() ? `<p class="muted">De outra pessoa: ${deOutros()} esperando envio.</p>${bt('assumir', 'Enviar no meu nome', 'sec')}` : ''}</section><div class="acoes">${bt('senha', 'Trocar senha', 'sec')}${bt('sair', 'Sair da conta', 'sec')}</div>`,
};
function listar() {
  const l = document.getElementById('lista'); if (!l || F || C) return;
  const itens = [...(aba === 'consulta' && (filtro.busca || filtro.situacao) ? [] : [...paradas(), ...naFila()]), ...(L?.cadastros.map(cartao) || [])];
  const ruim = falhaLista ? alerta(falhaLista) + bt('recarregar', 'Tentar de novo', 'sec') : '';
  if (!itens.length) { l.innerHTML = ruim || vazio(!L ? 'Carregando…' : aba === 'cadastro' ? vazioLista(ver) : 'Nenhum cadastro aqui.'); return; }
  while (pag.length > 1 && pag.at(-1) >= itens.length) pag.pop();
  vistos = caber(l, itens, pag.at(-1), L?.tem_mais, undefined, ruim);
}
const detalhe = () => C.de_outro ? `${topo(esc(C.nome), `Nº ${C.numero} · ${dia(C.feito_em || C.criado_em)}`, 'fechar')}<div class="linha">${chip(C.situacao)}<span class="chip ${C.assinado ? 'aprovado' : 'fila'}">${C.assinado ? 'Assinado' : 'Sem assinatura'}</span></div><p class="muted">Cadastro de ${esc(C.cadastrista)}. Só para consulta: CPF, telefone e outros dados pessoais ficam ocultos.</p>${detalhes(C, parte)}` : `${topo(esc(C.nome), `Nº ${C.numero} · ${dia(C.feito_em || C.criado_em)}`, 'fechar')}${faixa(C)}${motivo(C)}${pendente(C, false)}${C.pendente ? bt('cancelarPedido', 'Cancelar o pedido de alteração', 'sec') : ''}${bt('editar', ler(`edicao.${uid()}.${C.id}`)?.versao === C.versao ? 'Continuar alteração' : 'Pedir alteração')}${detalhes(C, parte)}`;
const TERMO = `<p>O responsável declara, sob as penas da lei, a relação com o imóvel informada neste cadastro.</p><p>Declara estar ciente de que, caso deixe de ser responsável pelo pagamento das contas de consumo de água e/ou esgoto do(s) imóvel(is), deverá entrar em contato com a Sabesp para solicitar o encerramento da relação contratual, sob pena de se manter responsável pelos débitos caso não avise.</p><p>Declara que recebeu o contrato de adesão nesta data e está ciente da obrigatoriedade de manter o cadastro atualizado conforme Cláusula Quinta – Deveres do Usuário - item 5.1.5 “Informar corretamente e manter sempre atualizados os dados cadastrais”.</p>`;
// Rascunho: precisa da aprovação da Sabesp antes do uso real
const USO = `<p><b>Uso dos seus dados (LGPD, Lei 13.709/2018)</b></p><p>Neste cadastro ficam seu nome, documentos, contato, nascimento, número de moradores, a situação da água e do esgoto, a localização do imóvel no mapa e sua assinatura. Eles servem para o cadastro de clientes da Sabesp e para o contrato deste imóvel, e são vistos só pela equipe do cadastro e pela Sabesp. Você pode pedir à Sabesp para ver, corrigir ou excluir seus dados.</p>`;
const cartaoGps = () => `<div class="cartao linha gps"><div class="cresce"><b>Localização do imóvel</b><p class="muted" role="status">${F.buscando ? 'Marcando onde o imóvel está…' : F.erroGps ? esc(F.erroGps) : F.gps ? textoGps(F.gps) + (F.gps.precisao ? ` (cerca de ${Math.round(F.gps.precisao)} m)${F.gps.precisao > 50 ? ' · sinal fraco: vá para céu aberto e toque em De novo' : ''}` : '') : 'Obrigatória. Fique perto do imóvel, a céu aberto.'}</p></div><button type="button" class="btn sec" data-a="gps"${F.buscando ? ' disabled' : ''}>${F.buscando ? 'Marcando' : F.gps ? 'De novo' : 'Capturar'}</button></div>`;
function formulario() {
  if (F.n === FIM) conferirAssinatura();
  const caixa = (n, t) => `<label class="linha leve"><input type="checkbox" name="${n}"${F[n] ? ' checked' : ''}><span class="cresce">${t}</span></label>`;
  const meio = F.n < CONFERE ? GRUPOS[F.n].map((g) => grupo(g, F.dados)).join('') + (F.n === 2 ? cartaoGps() : '')
    : F.n === CONFERE ? `${partes(['Pessoa', 'Imóvel', 'Água', 'Termo'], Math.min(parte, 3))}<div class="colunas">${resumoDados(F.dados, F.gps, Math.min(parte, 3))}</div>`
    : !precisaAssinar() ? '<p class="vazio">A assinatura continua valendo, porque nada do termo mudou.</p>'
    : `${F.refazer || (F.edita && F.assinado) ? '<p class="alerta fixa">Os dados do termo mudaram. O responsável precisa assinar de novo.</p>' : ''}<div class="termo" tabindex="0" aria-label="Texto do termo">${TERMO}${USO}</div>${caixa('contrato', 'Leu o termo e recebeu o contrato de adesão.')}${F.edita ? '' : caixa('ok', 'Foi informado sobre o uso dos dados (no fim do texto).')}${areaAssinatura()}`;
  const titulo = ['Quem é o responsável?', 'Onde fica o imóvel?', 'Água e localização', 'Relação e documentos', 'Confira os dados', 'Termo e assinatura'][F.n];
  return `${topo(titulo, `${F.edita ? 'Alterar cadastro' : 'Novo cadastro'} · Etapa ${F.n + 1} de ${FIM + 1}`, 'sairForm', 'fechar')}<div class="barra" aria-hidden="true">${Array.from({ length: FIM + 1 }, (_, i) => `<i class="${i <= F.n ? 'on' : ''}"></i>`).join('')}</div><form class="cheio" data-form="cadastro" novalidate>${meio}${alerta(erro)}<div class="acoes fundo">${F.n ? bt('volta', 'Voltar', 'sec') : ''}${F.daFila ? '<button type="button" class="link" data-a="excluirFila">Excluir</button>' : ''}${TESTE && !F.edita && !F.daFila && F.n < CONFERE ? '<button type="button" class="link" data-a="pular">Pular</button>' : ''}<button class="btn">${F.n === FIM ? (F.edita ? 'Salvar alteração' : 'Salvar cadastro') : 'Continuar'}</button></div></form>`;
}
function deOutros() { return minhas('fila.').filter((k) => k !== 'fila.' + uid()).reduce((n, k) => n + ler(k, []).length, 0); }
function outrasFilas() {
  const n = deOutros();
  return n ? `<p class="alerta">${n === 1 ? 'Há 1 cadastro' : `Há ${n} cadastros`} neste aparelho esperando envio. Entre com a matrícula de quem cadastrou.</p>` : '';
}
const assinou = () => { erro = ''; app.querySelector('form>.alerta:not(.fixa)')?.remove(); F.assinado_em = new Date().toISOString(); F.termo = chaveTermo(F.dados); F.refazer = false; F.mexeu = true; guardarRascunho(); };
function desenhar(foco = true) {
  if (!foco) return manter(app, pintar);
  pintar(); app.querySelector('h1')?.focus({ preventScroll: true });
}
function pintar() {
  if (S && (F || C)) camada();
  if (!S) app.innerHTML = telaEntrada({ titulo: 'Cadastro de Moradores', texto: 'App do cadastrista', primeiro, erro, extra: outrasFilas(), matricula });
  else app.innerHTML = `<div class="telefone"><div class="corpo rolagem">${F ? formulario() : C ? detalhe() : TELAS[aba]()}</div>${F ? '' : `<nav class="abas" aria-label="Abas">${[['cadastro', 'Cadastro', 'mais'], ['consulta', 'Consulta', 'busca'], ['perfil', 'Perfil', 'perfil']].map(([k, t, i]) => `<button type="button" data-a="aba" data-v="${k}"${k === aba ? ' aria-current="page"' : ''}>${ico(i)}${t}</button>`).join('')}</nav>`}</div>`;
  listar();
  const cv = app.querySelector('.quadro'); if (cv && F) quadro(cv, (F.tracos ||= []), assinou);
  if (S && F && F.n === 2 && !F.gps && !F.buscando && !F.erroGps) capturarGps(); // marca o imóvel sozinho ao chegar na etapa
}
// Marca onde o imóvel está. Usada pelo botão e sozinha ao abrir a etapa. A localização ao vivo é pausada para os dois pedidos não brigarem.
function capturarGps() {
  const f = F; if (!f || f.buscando) return;
  const fim = (e) => { onde.comecar(); f.buscando = false; f.erroGps = e; if (F === f) { f.mexeu = true; guardarRascunho(); pintarGps(); } };
  const pintarGps = () => { const c = app.querySelector('.gps'); if (F === f && c) c.outerHTML = cartaoGps(); };
  if (!navigator.geolocation) return fim('Este aparelho não informa a localização.');
  f.buscando = true; f.erroGps = ''; onde.pausar(); pintarGps();
  navigator.geolocation.getCurrentPosition((p) => { f.gps = { lat: p.coords.latitude, lng: p.coords.longitude, precisao: p.coords.accuracy }; fim(''); }, (e) => fim(e.code === 1 ? 'Libere a localização nas permissões do navegador para capturar o imóvel.' : 'Não consegui marcar o imóvel. Vá para fora, a céu aberto, e toque em Capturar.'), { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
}
function falhar(e) { erro = e.message; if (F || !S) { if (F && e.campo) { const i = telaDo(e.campo); if (i >= 0) F.n = i; } desenhar(false); focarCampo(app, e.campo); } else { erro = ''; avisar(e.message); } }

const vaziosDe = () => { const d = { tipo: 'Residencial', ocup: 'Próprio', agua: 'Ligação regular', esgoto: 'Rede coletora', qtd: '1' }, u = ler('local.' + uid(), {}); if (localExiste(u.nucleo_id)) { escolherLocal(d, 'contrato_id', u.contrato_id); escolherLocal(d, 'nucleo_id', u.nucleo_id); } return d; };
const trocarVer = (v) => { ver = v; L = null; pag = [0]; pintar(); app.querySelector('.conta.destaque')?.focus({ preventScroll: true }); atualizar(); };
const abrirF = (f) => { abrindo++; F = f; erro = ''; abrirLocal(F.dados); desenhar(); buscarLocais(); };
const passo = (n) => { F.n = n; parte = 0; erro = ''; segurar(); guardarRascunho(); desenhar(); };
const emEspera = (id) => fila().find((x) => x.edita === id);
const sairF = () => { F = null; erro = ''; segurar(); desenhar(); atualizar(); };
// Outra pessoa mudou o mesmo cadastro: junta as duas alterações em vez de perder uma
async function juntarVersao() { const c = await api.ler('cadastros/' + F.edita), j = juntar(F.dados, F.antes, c.dados); Object.assign(F, { dados: abrirLocal(j.dados), antes: { ...c.dados }, versao: c.versao, assinado: c.assinado, pedido: uuid(), n: 0, mexeu: true }); if (!F.gps) F.gps = c.gps; guardarRascunho(); erro = j.texto; desenhar(); }
ligar(app, {
  primeiro() { matricula = app.querySelector('[name=matricula]').value; primeiro = !primeiro; erro = ''; desenhar(); },
  aba(v) { abrindo++; aba = v; ver = 'dia'; C = null; erro = ''; filtro = { busca: '', situacao: '', escopo: '' }; L = null; pag = [0]; desenhar(); atualizar(); },
  feitos() { trocarVer(ver === 'dia' ? 'mes' : 'dia'); },
  verCorrigir() { trocarVer('corrigir'); },
  novo() {
    if (rascunho()) { avisar('Já existe um cadastro pela metade neste aparelho.'); return desenhar(); } // feito em outra aba
    abrirF({ n: 0, id: uuid(), pedido: uuid(), dados: vaziosDe(), gps: null, ok: false, tracos: [] }); guardarRascunho();
  },
  continuar() { const r = rascunho(); if (!r) return desenhar(); abrirF({ ...r, n: Math.min(r.n, FIM), buscando: false }); },
  retomar(v) { const f = ler(`edicao.${uid()}.${v}`); if (!f) return desenhar(); abrirF({ ...f, buscando: false }); },
  async descartar() { if (!(await confirmar('Descartar o cadastro?', `O cadastro${rascunho()?.dados.nome ? ' de ' + rascunho().dados.nome : ''} que está pela metade será apagado.`, 'Descartar'))) return; gravar('rascunho.' + uid(), null); this.novo(); },
  abrir(v) { // não segura a tela: se a pessoa for para outro lugar, a resposta atrasada é ignorada
    const minha = ++abrindo; app.querySelector(`[data-v="${v}"]`)?.classList.add('indo');
    api.ler('cadastros/' + v).then((c) => { if (minha === abrindo && S && !F) { C = c; parte = 0; desenhar(); } }, (e) => { if (minha !== abrindo || !S) return; app.querySelector('.indo')?.classList.remove('indo'); falhar(e); });
  },
  parte(v) { parte = +v; desenhar(false); },
  lerMotivo() { confirmar('Alteração recusada', C.motivo, 'Fechar', ''); },
  async depois() { const prox = pag.at(-1) + vistos; if (L?.tem_mais && prox >= L.cadastros.length + (filtro.busca || filtro.situacao ? 0 : fila().length + edicoes().length) && !(await carregar(true))) return listar(); pag.push(prox); listar(); },
  antes() { if (pag.length > 1) pag.pop(); listar(); },
  fechar() { C = null; segurar(); desenhar(); atualizar(); },
  async cancelarPedido() {
    if (!(await confirmar('Cancelar o pedido?', 'O cadastro continua como está e o pedido de alteração é apagado.', 'Cancelar pedido')) || !C) return;
    try { C = await api.repetir('PUT', 'cadastros/' + C.id, { versao: C.versao, cancelar: true, dados: C.dados }, 2); avisar('Pedido cancelado'); desenhar(); } catch (e) { falhar(e); }
  },
  async daFila(v) {
    const x = fila().find((y) => y.id === v); if (!x) return desenhar(false); if (!x.erro) return avisar('Este cadastro está na fila de envio.');
    const soltar = () => { gravar('fila.' + uid(), fila().filter((y) => y.id !== x.id)); gravar(`edicao.${uid()}.${x.edita || x.id}`, null); desenhar(false); avisar('Excluído deste aparelho'); };
    if (x.codigo === 'excluido') { if (await confirmar('Cadastro excluído', 'O admin excluiu este cadastro do sistema. Descartar este envio do aparelho?', 'Descartar')) soltar(); return; }
    const f = ler(`edicao.${uid()}.${x.edita || x.id}`); if (f) return abrirF({ ...f, buscando: false });
    const base = { n: Math.max(0, telaDo(x.campo)), pedido: uuid(), dados: { ...x.dados }, gps: x.gps, ok: true, contrato: true, tracos: (x.assinatura || []).map((t) => [...t]), assinado_em: x.assinado_em, termo: chaveTermo(x.dados), daFila: true, filaId: x.id };
    if (x.edita || ['ja_enviado', 'pedido_reutilizado', 'versao_antiga'].includes(x.codigo)) { // já existe no sistema: vira alteração do que está lá
      let c; try { c = await api.ler('cadastros/' + (x.edita || x.id)); } catch (e) { if (F) return; if (e.status === 404) { if (await confirmar('Cadastro não encontrado', 'Este cadastro não existe mais no sistema. Excluir este envio do aparelho?', 'Excluir')) soltar(); } else falhar(e); return; }
      if (F) return;
      abrirF({ ...base, edita: c.id, versao: x.edita && x.codigo !== 'versao_antiga' ? x.versao : c.versao, antes: { ...c.dados }, assinado: c.assinado });
      if (x.codigo === 'versao_antiga') { F.dados = abrirLocal(juntar(F.dados, x.antes || c.dados, c.dados).dados); F.n = 0; }
    } else abrirF({ ...base, id: x.id });
    F.mexeu = true; erro = x.erro; desenhar(false); focarCampo(app, x.campo);
  },
  async excluirFila() {
    const nome = F.dados.nome; if (!(await confirmar('Excluir da fila?', `${F.edita ? 'A alteração' : 'O cadastro'} de ${nome} ainda não foi para o sistema e será ${F.edita ? 'apagada' : 'apagado'} deste aparelho.`, 'Excluir')) || !F) return;
    gravar('fila.' + uid(), fila().filter((y) => y.id !== F.filaId)); gravar(chaveF(F), null); sairF(); avisar('Excluído deste aparelho');
  },
  tentar() { if (!navigator.onLine) return avisar('Ainda sem internet. Os cadastros continuam guardados.'); avisar('Enviando…'); enviarFila().then(() => { if (S && fila().some((x) => !x.erro)) avisar('Não deu para enviar agora. Os cadastros continuam guardados.'); }); },
  editar() {
    const e = emEspera(C.id); if (e) return e.erro ? this.daFila(e.id) : avisar('A alteração deste cadastro ainda está na fila de envio.');
    const f = ler(`edicao.${uid()}.${C.id}`); if (f?.versao === C.versao) { avisar('Continuando de onde você parou'); return abrirF({ ...f, buscando: false }); }
    abrirF({ n: 0, edita: C.id, versao: C.versao, pedido: uuid(), dados: { ...C.dados }, antes: { ...C.dados }, assinado: C.assinado, gps: C.gps, tracos: [] });
  },
  termo: () => abrirTermo(api, C),
  ondeEstou() { onde.abrir(); },
  verMapa() { mapaDoImovel((C?.nome || F?.dados.nome || 'Imóvel'), F ? F.gps : C.gps); },
  enderecoAtual() { escolherLocal(F.dados, 'rua_id', F.dados.rua_id); F.mexeu = true; guardarRascunho(); desenhar(false); },
  desfazer() { F.tracos.pop(); assinou(); desenhar(false); },
  apagar() { F.tracos.length = 0; assinou(); desenhar(false); },
  ampliar() { telaCheia(F.tracos, (mudou) => { if (!F) return; if (mudou) assinou(); desenhar(false); }); },
  async sairForm() {
    if ((F.edita || F.daFila) && F.mexeu) { const r = await confirmar('Parar a correção?', 'Você pode guardar o que já mudou neste aparelho e continuar depois.', 'Guardar', 'Descartar'); if (r === undefined || !F) return; if (r) guardarRascunho(); else gravar(chaveF(F), null); } else guardarRascunho();
    sairF();
  },
  volta() { passo(F.n - 1); },
  async pular() {
    if (F.n === 1 && !F.dados.rua_id) { await buscarLocais(); if (!primeiraRua(F.dados)) return falhar({ message: 'Ainda não há nenhuma rua. Crie um contrato, um núcleo e uma rua no painel, na aba Locais.' }); }
    for (let i = 0, r; i < 20 && (r = conferir(F.dados, GRUPOS[F.n])); i++) { if (r[0] === 'numero') escolherLocal(F.dados, 'numero', String(100 + Math.floor(Math.random() * 9000))); else F.dados[r[0]] = EXEMPLO[r[0]] ?? ''; F.dados.protocolo = 'TESTE'; }
    if (F.n === 2 && !F.gps) F.gps = { lat: -23.55, lng: -46.63, precisao: 20 }; // fase de teste: localização fictícia do imóvel
    passo(F.n + 1);
  },
  gps() { capturarGps(); },
  recarregar() { atualizar(); },
  senha() { trocarSenha(api); },
  async assumir() {
    const n = deOutros(); if (!(await confirmar('Enviar no seu nome?', `${n} cadastro(s) de outra pessoa estão parados neste aparelho. Eles vão para o sistema como feitos por você.\nUse só se quem cadastrou não puder mais entrar.`, 'Enviar no meu nome'))) return;
    for (const k of minhas('fila.').filter((x) => x !== 'fila.' + uid())) { const vai = ler(k, []).filter((x) => !x.edita); if (gravar('fila.' + uid(), [...fila(), ...vai.map((x) => ({ ...x, erro: undefined, pedido: uuid() }))])) { const resta = ler(k, []).filter((x) => x.edita); gravar(k, resta.length ? resta : null); } }
    desenhar(false); enviarFila();
  },
  async sair() {
    const n = fila().length, t = [n && `${n} cadastro(s) ainda não foram enviados. Eles ficam guardados aqui e só vão quando você entrar de novo.`, (rascunho() || edicoes().length) && 'O que está pela metade será apagado deste aparelho.', !navigator.onLine && 'Você está sem internet e só vai conseguir entrar de novo quando ela voltar.'].filter(Boolean);
    if (t.length && !(await confirmar('Sair da conta?', t.join('\n'), 'Sair'))) return;
    const u = uid(); for (const k of ['rascunho.' + u, 'feitos.' + u, 'local.' + u, ...minhas(`edicao.${u}.`)]) gravar(k, null);
    onde.parar(); api.enviar('POST', 'sair', {}).catch(() => {}); S = null; gravar('sessao', null); L = null; C = null; erro = ''; aba = 'cadastro'; desenhar();
  },
}, {
  async entrar(f) { matricula = f.elements.matricula.value; const r = await entrar(api, primeiro, f); S = r; gravar('sessao', S); primeiro = false; erro = ''; matricula = ''; aba = 'cadastro'; desenhar(); atualizar(); enviarFila(); pedirLocal(); },
  async cadastro() {
    const ruim = conferir(F.dados, GRUPOS[F.n] || TODAS);
    if (ruim) return falhar({ message: ruim[1], campo: ruim[0] });
    if (F.n === 2) { // a localização do imóvel é obrigatória
      if (F.buscando) return falhar({ message: 'Espere terminar de marcar a localização do imóvel.', campo: 'gps' });
      if (!F.gps) return falhar({ message: 'Falta a localização do imóvel. Fique perto da casa, a céu aberto, e toque em Capturar.', campo: 'gps' });
    }
    if (F.n === 1) gravar('local.' + uid(), { contrato_id: F.dados.contrato_id, nucleo_id: F.dados.nucleo_id });
    if (F.n < FIM) { passo(F.n + 1); if (F.n === 1) buscarLocais(); return; }
    const assina = precisaAssinar(); if (assina && !conferirAssinatura()) return falhar({ message: '' });
    if (assina) {
      if (!F.contrato) return falhar({ message: 'Confirme que o responsável leu o termo e recebeu o contrato.', campo: 'contrato' });
      if (!F.edita && !F.ok) return falhar({ message: 'Marque a confirmação do uso dos dados.', campo: 'ok' });
      if (!vale(F.tracos)) return falhar({ message: F.tracos.length ? 'A assinatura ficou pequena demais. Peça para assinar de novo.' : 'Falta a assinatura do responsável no quadro.' });
    }
    const assinatura = assina ? { assinatura: ajustar(F.tracos), assinado_em: F.assinado_em } : {};
    const guardar = (x) => gravar('fila.' + uid(), [...fila().filter((y) => y.id !== x.id && y.id !== F.filaId), x]), cheio = { message: 'Sem espaço no aparelho para guardar o cadastro. Libere espaço e tente de novo.' };
    if (F.edita) {
      const f = F, corpo = { pedido: f.pedido, versao: f.versao, dados: f.dados, gps: f.gps, ...assinatura };
      try {
        const c = await api.repetir('PUT', 'cadastros/' + f.edita, { ...corpo, enviado_em: new Date().toISOString() }, 2);
        if (f.filaId) gravar('fila.' + uid(), fila().filter((y) => y.id !== f.filaId)); gravar(chaveF(f), null);
        F = null; C = c; parte = 0; erro = ''; segurar(); avisar(c.versao !== f.versao ? 'Alteração pedida. Vale depois da aprovação' : 'Nada foi alterado'); return desenhar();
      } catch (e) {
        if (F !== f) throw e; if (e.codigo === 'versao_antiga') return juntarVersao(); f.pedido = e.passageiro ? f.pedido : uuid(); if (!e.passageiro) throw e;
        if (!guardar({ id: 'alt-' + f.edita, edita: f.edita, antes: f.antes, ...corpo })) return falhar(cheio);
        gravar(chaveF(f), null); C = null; aba = 'cadastro'; avisar('Sem conexão: alteração guardada, será enviada sozinha.'); return sairF();
      }
    }
    const r = rascunho(); if (!F.daFila && fila().some((y) => y.id === F.id)) { avisar('Este cadastro já foi salvo em outra aba.'); return sairF(); }
    const x = { id: F.id, pedido: F.pedido, dados: F.dados, gps: F.gps, consentimento: true, aviso: AVISO, ...assinatura }; ultimo = x.id;
    if (!guardar(x)) return falhar(cheio);
    gravar(chaveF(F), null); F = null; aba = 'cadastro'; erro = ''; segurar(); desenhar();
    if (navigator.onLine) enviarFila(); else avisar('Sem internet: cadastro guardado, será enviado sozinho.');
  },
}, falhar);
app.addEventListener('input', (e) => {
  const t = e.target;
  if (t.id === 'busca' || t.id === 'situacao' || t.id === 'escopo') { filtro[t.id] = t.value; if (t.id === 'escopo') desenhar(false); clearTimeout(relogio); relogio = setTimeout(async () => { pag = [0]; await carregar(); listar(); }, 300); }
  else if (F && t.name) { erro = ''; F.mexeu = true; app.querySelector('form>.alerta:not(.fixa)')?.remove(); if (t.name === 'ok' || t.name === 'contrato') { F[t.name] = t.checked; if (!F.tracos.length) F.termo = chaveTermo(F.dados); } else if (ehLocal(t.name)) { escolherLocal(F.dados, t.name, t.value); if (t.name !== 'numero') desenhar(false); } else { aplicar(F.dados, t); if (t.name === 'vinculo') desenhar(false); } guardarRascunho(); }
});
let ajuste; addEventListener('resize', () => { clearTimeout(ajuste); ajuste = setTimeout(listar, 120); });
addEventListener('online', () => { enviarFila(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && S && !F && !C) { enviarFila(); atualizar(); } });
setInterval(() => { if (navigator.onLine) enviarFila(); }, 15000);
ligarVoltar(() => S && (F || C), () => { if (F) { const b = app.querySelector('[data-a=volta]') || app.querySelector('[data-a=sairForm]'); b.click(); } else app.querySelector('[data-a=fechar]').click(); });
navigator.storage?.persist?.().catch(() => {}); // o aparelho não apaga os cadastros guardados quando faltar espaço
desenhar(false); atualizar(); enviarFila(); if (S) pedirLocal();
if ('serviceWorker' in navigator) {
  const tinha = navigator.serviceWorker.controller; navigator.serviceWorker.register('/sw.js').catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (tinha && !F && !document.querySelector('dialog[open]')) location.reload(); }); // versão nova pronta
}
