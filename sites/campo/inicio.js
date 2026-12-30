// Tela inicial do cadastrista: feitos hoje, feitos no mês e para corrigir
import { esc, bt, iniciais } from './comum.js';
const mes = () => new Date().toLocaleDateString('pt-BR', { month: 'long' });
export const hoje = () => new Date().toLocaleDateString('pt-BR');
export const nesteMes = (q) => hoje().slice(3) === new Date(q).toLocaleDateString('pt-BR').slice(3);
export const tituloLista = (ver) => ({ dia: 'Feitos hoje', mes: 'Feitos em ' + mes(), corrigir: 'Para corrigir' })[ver];
export const vazioLista = (ver) => ({ dia: 'Nenhum cadastro feito hoje ainda.', mes: 'Nenhum cadastro feito neste mês ainda.', corrigir: 'Tudo certo, nada para corrigir.' })[ver];
// Soma os que já chegaram ao sistema com os que ainda estão na fila do aparelho
function contar(ver, N, fila) {
  const n = ver === 'corrigir' ? fila.filter((x) => x.erro).length : fila.filter((x) => !x.edita && (ver === 'mes' ? nesteMes(x.assinado_em) : new Date(x.assinado_em).toLocaleDateString('pt-BR') === hoje())).length;
  return N ? N[ver] + n : n || '–'; // sem internet desde cedo, mostra ao menos os do aparelho
}
export function inicio({ onde, usuario, ver, N, fila, etapa, total }) {
  const espera = fila.filter((x) => !x.erro).length, feitos = ver === 'corrigir' ? 'dia' : ver, cart = (a, v, dica, on) => `<button type="button" class="cartao conta${on ? ' destaque' : ''}" data-a="${a}" aria-pressed="${on}"><span class="numero">${contar(v, N, fila)}</span><b>${tituloLista(v)}</b><small>${dica}</small></button>`;
  return `<div class="linha"><div class="cresce"><h1 tabindex="-1">Olá, ${esc(usuario.nome.split(' ')[0])}</h1>${onde}</div><div class="bola">${esc(iniciais(usuario.nome))}</div></div>
    <div class="dois">${cart('feitos', feitos, ver === 'dia' ? 'Toque para ver o mês' : ver === 'mes' ? 'Toque para ver hoje' : 'Toque para ver', ver !== 'corrigir')}${cart('verCorrigir', 'corrigir', 'Toque para ver', ver === 'corrigir')}</div>
    ${etapa ? bt('continuar', `Continuar cadastro (etapa ${etapa} de ${total})`) + bt('descartar', 'Descartar e começar outro', 'sec') : bt('novo', '+ Novo cadastro')}
    <div class="linha"><h2 class="cresce">${tituloLista(ver)}</h2>${espera ? `<button type="button" class="link" data-a="tentar">Enviar agora (${espera})</button>` : ''}</div><div id="lista" class="bloco"></div>`;
}
