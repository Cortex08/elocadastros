// Tela inicial do painel (cards) e ícones do menu. Só desenho: quem navega é o painel.js.
import { esc, chip, dia } from './comum.js';

const D = {
  inicio: 'M4 11l8-7 8 7M6 10v10h12V10M10 20v-5h4v5',
  analise: 'M9 12l2 2 4-4M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18',
  consulta: 'M4 6h16M4 12h16M4 18h10',
  planilha: 'M4 5h16v14H4zM4 10h16M4 15h16M10 5v14',
  mapa: 'M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11zM12 8a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5',
  locais: 'M3 21h18M5 21V9l7-5 7 5v12M9 21v-6h6v6',
  equipe: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6M3 20c0-3 3-5 6-5s6 2 6 5M17 11a2.5 2.5 0 1 0 0-5M17 15c2.5 0 4 1.7 4 4',
  resumo: 'M5 20V11M12 20V4M19 20v-6',
  lixeira: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6',
  perfil: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8M4 21c0-4 4-6 8-6s8 2 8 6',
  seta: 'M9 5l7 7-7 7',
};
export const icone = (k) => `<svg class="in-i" viewBox="0 0 24 24" aria-hidden="true"><path d="${D[k] || D.consulta}"/></svg>`;

// O item do menu que fica aceso: Análise é parte de Cadastros; Produção é parte do Início
export const menuDe = (aba) => ({ analise: 'consulta', resumo: 'inicio', lixeira: 'inicio' }[aba] || aba);

const nome1 = (n) => String(n || '').trim().split(/\s+/)[0] || '';
export const saudacao = (usuario) => `Olá, ${esc(nome1(usuario.nome))}. O que você quer fazer?`;

// L é a resposta de "resumo" (pode ainda não ter chegado: os cards aparecem do mesmo jeito)
export function inicio(L, admin) {
  const n = (k) => (L ? Number(L[k]) || 0 : null);
  const plural = (x, um, varios) => `${x} ${x === 1 ? um : varios}`;
  const stats = L ? `<div class="in-stats" aria-label="Totais">${[['total', 'Cadastros', ''], ['aprovado', 'Aprovados', 'ok'], ['analise', 'Alterações pendentes', 'azul']].map(([k, t, c]) => `<div class="in-stat ${c}"><b>${n(k).toLocaleString('pt-BR')}</b><span>${t}</span></div>`).join('')}</div>` : '';
  const cards = [
    ['analise', 'Alterações pedidas', L ? (n('analise') ? `${plural(n('analise'), 'alteração esperando', 'alterações esperando')} você` : 'Nada esperando agora') : 'Mudanças esperando você', true, L ? n('analise') : 0],
    ['consulta', 'Cadastros', 'Buscar e abrir qualquer cadastro'],
    ['planilha', 'Planilhas', 'Tabelas por contrato, com filtros'],
    ['mapa', 'Mapa ao vivo', 'Onde a equipe está agora'],
    ['locais', 'Locais', 'Contratos, núcleos e ruas'],
    ...(admin ? [['equipe', 'Equipe', 'Pessoas, cargos e acessos'], ['resumo', 'Produção', 'Quanto cada cadastrista fez'], ['lixeira', 'Lixeira', 'Cadastros excluídos, guardados por 30 dias']] : []),
  ];
  const rec = (L?.recentes || []).slice(0, 6);
  const recentes = rec.length ? `<section class="in-rec" aria-label="Últimos cadastros"><div class="in-rec-topo"><h2>Últimos cadastros</h2><button type="button" class="btn sec" data-a="aba" data-v="consulta">Ver todos</button></div>${rec.map((c) => `<button type="button" class="in-lin" data-a="abrir" data-v="${esc(c.id)}"><span class="n">Nº ${c.numero}</span><b>${esc(c.nome)}</b><span class="rua">${esc(c.rua)}</span><span class="quem">${esc(c.cadastrista)}</span><span>${dia(c.feito_em)}</span>${chip(c.situacao)}</button>`).join('')}</section>` : '';
  return `${stats}<div class="in-cards">${cards.map(([k, t, d, forte, qtd]) => `<button type="button" class="in-card${forte ? ' forte' : ''}" data-a="aba" data-v="${k}"><span class="in-ico">${icone(k)}</span><span class="in-txt"><b>${t}</b><small>${esc(d)}</small></span>${qtd ? `<span class="in-badge" aria-hidden="true">${qtd > 999 ? '999+' : qtd}</span>` : `<span class="in-seta">${icone('seta')}</span>`}</button>`).join('')}</div>${recentes}`;
}
