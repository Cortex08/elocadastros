// Localização ao vivo do cadastrista: só com o app aberto na tela, com aviso visível e botão para desligar.
import { confirmar, iniciais, avisar } from './comum.js';
import { mapaCheio } from './mapa.js';
const TEXTO = 'O controlador e o admin veem no mapa onde você está enquanto o app está aberto na tela.\nFica só a sua última posição, sem o caminho percorrido. Ela é apagada quando você sai da conta ou depois de 24 horas.';
const metros = (a, b) => Math.hypot((a.lat - b.lat) * 111320, (a.lng - b.lng) * 111320 * Math.cos(a.lat * Math.PI / 180));
export function criarLocalizador(api, { usuario, ler, gravar, mudou }) {
  let vigia = null, g = null, em = 0, enviado = null, quando = 0, indo = false, estado = 'desligada', tela = null, parou = '';
  const chave = () => 'loc.' + usuario()?.id, quer = () => ler(chave());
  const mudar = (e) => { estado = e; tela?.mover(e === 'desligada' || e === 'bloqueada' ? null : g); mudou(); };
  const dizer = (e) => { if (parou === e) return; parou = e; api.enviar('POST', 'posicao', { estado: e }).catch(() => { parou = ''; }); };
  async function enviar() {
    const falta = Date.now() - quando; if (indo || !usuario() || estado !== 'ligada' || falta < 15000 || Date.now() - em > 120000 || (enviado && falta < 45000 && metros(g, enviado) < 15)) return;
    indo = true; const x = g; try { await api.enviar('POST', 'posicao', { ...x, aviso: 'rastreio-web-1' }); enviado = x; quando = Date.now(); parou = ''; } catch { /* a próxima posição tenta de novo */ } finally { indo = false; }
    if (estado === 'desligada' && usuario()) { parou = ''; dizer('desligada'); } // desligou enquanto a posição ia
  }
  const chegou = (p) => { if (vigia == null) return; g = { lat: p.coords.latitude, lng: p.coords.longitude, precisao: p.coords.accuracy }; em = Date.now(); mudar('ligada'); enviar(); };
  const falhou = (e) => { if (vigia == null) return; if (e.code === 1) { soltar(); mudar('bloqueada'); dizer('bloqueada'); } else if (estado !== 'ligada') mudar('procurando'); };
  const soltar = () => { if (vigia != null) navigator.geolocation.clearWatch(vigia); vigia = null; };
  function comecar() {
    if (!usuario() || quer() !== 'sim' || vigia != null || document.hidden) return;
    if (!navigator.geolocation) return mudar('bloqueada');
    if (estado !== 'ligada') mudar('procurando');
    vigia = navigator.geolocation.watchPosition(chegou, falhou, { enableHighAccuracy: true, maximumAge: 10000 });
  }
  const parar = () => { soltar(); g = enviado = null; quando = 0; parou = ''; estado = 'desligada'; };
  const escolher = (sim) => { gravar(chave(), sim ? 'sim' : 'nao'); if (sim) { parou = ''; estado = 'desligada'; comecar(); } else { parar(); mudar('desligada'); dizer('desligada'); avisar('Localização desligada'); } };
  document.addEventListener('visibilitychange', () => { if (document.hidden) soltar(); else comecar(); });
  // Quem está parado não gera posição nova: recomeça a leitura de vez em quando, para o painel saber que continua ali
  setInterval(() => { if (estado === 'ligada' && Date.now() - em > 120000) mudar('procurando'); if (vigia != null && Date.now() - em > 40000) { soltar(); comecar(); } else if (vigia != null) enviar(); }, 15000);
  const frase = () => ({ ligada: 'Localização ligada', procurando: 'Buscando localização…', bloqueada: 'Localização bloqueada', desligada: 'Localização desligada' })[estado];
  return {
    comecar, parar, pausar: soltar, // pausa enquanto o cadastro captura o local do imóvel: dois pedidos juntos se atrapalham
    async perguntar() { // uma vez por pessoa neste aparelho
      if (quer() || !usuario() || document.querySelector('dialog[open]')) return comecar();
      const dono = usuario().id, r = await confirmar('Ligar a localização?', TEXTO, 'Ligar', 'Agora não'); if (r !== undefined && usuario()?.id === dono) escolher(r);
    },
    botao: () => `<button type="button" class="aovivo" data-a="ondeEstou"><i class="ponto ${estado === 'ligada' ? 'vivo-on' : estado === 'desligada' ? '' : 'visto'}"></i>${frase()}</button>`,
    abrir() {
      tela = mapaCheio('Sua localização', g, { sigla: iniciais(usuario().nome), classe: 'on',
        vazio: () => (estado === 'bloqueada' ? 'O celular não deixou usar a localização. Libere nas permissões do navegador para este site e toque em Ligar.' : estado === 'procurando' ? 'Buscando onde você está…' : 'A localização está desligada. O painel não vê onde você está.'),
        pe: () => `<p>${TEXTO.split('\n').join(' ')}</p>${estado === 'ligada' || estado === 'procurando' ? '<button type="button" class="btn sec" data-m="nao">Desligar</button>' : '<button type="button" class="btn" data-m="sim">Ligar</button>'}`,
        aoTocar: (b) => escolher(b === 'sim') });
    },
  };
}
