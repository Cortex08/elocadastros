// Localização ao vivo do cadastrista: só com o app aberto na tela, com aviso visível e botão para desligar.
import { confirmar, iniciais, avisar } from './comum.js';
import { mapaCheio } from './mapa.js';
const NATIVO = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
const BG = NATIVO ? window.Capacitor.registerPlugin('BackgroundGeolocation') : null;
const TEXTO_APP = 'Este celular é da empresa. Enquanto você estiver com a conta aberta, o controlador e o admin veem no mapa onde você está, mesmo com a tela apagada ou o app em segundo plano.\nFica só a sua última posição, sem o caminho percorrido. Ela é apagada quando você sai da conta ou depois de 24 horas.\nNa primeira vez, o Android pede a permissão de localização: escolha “Permitir durante o uso do app” e aceite as notificações. Uma notificação fixa avisa que a localização está ligada. Em celular Xiaomi, Samsung ou Motorola, deixe a bateria do app em “Sem restrições”, senão o Android pode parar a localização.';
const TEXTO = 'O controlador e o admin veem no mapa onde você está enquanto o app está aberto na tela.\nFica só a sua última posição, sem o caminho percorrido. Ela é apagada quando você sai da conta ou depois de 24 horas.';
const metros = (a, b) => Math.hypot((a.lat - b.lat) * 111320, (a.lng - b.lng) * 111320 * Math.cos(a.lat * Math.PI / 180));
export function criarLocalizador(api, { usuario, ler, gravar, mudou }) {
  let vigia = null, obs = null, web = null, motivo = '', tentou = 0, g = null, em = 0, enviado = null, quando = 0, indo = false, estado = 'desligada', tela = null, parou = '';
  const chave = () => 'loc.' + usuario()?.id, quer = () => ler(chave());
  const mudar = (e) => { estado = e; tela?.mover(e === 'desligada' || e === 'bloqueada' ? null : g); mudou(); };
  const dizer = (e) => { if (parou === e) return; parou = e; api.enviar('POST', 'posicao', { estado: e }).catch(() => { parou = ''; }); };
  async function enviar() {
    const falta = Date.now() - quando; if (indo || !usuario() || estado !== 'ligada' || falta < 15000 || Date.now() - em > 120000 || (enviado && falta < 45000 && metros(g, enviado) < 15)) return;
    indo = true; const x = g; try { await api.enviar('POST', 'posicao', { ...x, aviso: 'rastreio-app-1' }); enviado = x; quando = Date.now(); parou = ''; } catch { /* a próxima posição tenta de novo */ } finally { indo = false; }
    if (estado === 'desligada' && usuario()) { parou = ''; dizer('desligada'); } // desligou enquanto a posição ia
  }
  const chegou = (p) => { if (vigia == null) return; g = { lat: p.coords.latitude, lng: p.coords.longitude, precisao: p.coords.accuracy }; em = Date.now(); tentou = 0; motivo = ''; mudar('ligada'); enviar(); };
  const falhou = (e) => { if (vigia == null) return; if (e.code === 1 || e.code === 'NOT_AUTHORIZED') { soltar(); mudar('bloqueada'); dizer('bloqueada'); } else if (estado !== 'ligada') mudar('procurando'); };
  const soltar = () => { if (NATIVO) { if (web != null) { navigator.geolocation.clearWatch(web); web = null; } const i = vigia; vigia = null; if (i != null && i !== 'novo') BG.removeWatcher({ id: i }).catch(() => {}); if (i === 'novo') obs = 'parar'; return; } if (vigia != null) navigator.geolocation.clearWatch(vigia); vigia = null; };
  function comecar() {
    if (!usuario() || quer() !== 'sim' || vigia != null || (document.hidden && !NATIVO)) return;
    if (NATIVO) { // serviço do Android: continua com a tela apagada e o app fechado na bolinha
      if (estado !== 'ligada') mudar('procurando');
      vigia = 'novo'; obs = null;
      const ligarWeb = () => { if (web == null && navigator.geolocation && !document.hidden) web = navigator.geolocation.watchPosition(chegou, () => {}, { enableHighAccuracy: true, maximumAge: 10000 }); };
      ligarWeb(); // reforço: com o app na tela, o navegador do app também informa a posição
      BG.addWatcher({ backgroundTitle: 'Elo Cadastros', backgroundMessage: 'Localização de trabalho ligada', requestPermissions: true, stale: false, distanceFilter: 15 },
        (l, e) => { if (e) { motivo = String(e.code || e.message || '').slice(0, 40); return falhou(e); } if (l) chegou({ coords: { latitude: l.latitude, longitude: l.longitude, accuracy: l.accuracy } }); })
        .then((id) => { if (obs === 'parar' || vigia !== 'novo') { BG.removeWatcher({ id }).catch(() => {}); obs = null; } else vigia = id; })
        .catch((e) => { motivo = String((e && (e.code || e.message)) || '').slice(0, 40); const r = vigia === 'novo' && /not running/i.test(motivo) && tentou++ < 6; if (vigia === 'novo') vigia = null; if (r) { setTimeout(comecar, 2000); mudar('procurando'); } else if (e && e.code === 'NOT_AUTHORIZED') mudar('bloqueada'); else mudar('procurando'); });
      return;
    }
    if (!navigator.geolocation) return mudar('bloqueada');
    if (estado !== 'ligada') mudar('procurando');
    vigia = navigator.geolocation.watchPosition(chegou, falhou, { enableHighAccuracy: true, maximumAge: 10000 });
  }
  const parar = () => { soltar(); g = enviado = null; quando = 0; parou = ''; estado = 'desligada'; };
  const escolher = (sim) => { gravar(chave(), sim ? 'sim' : 'nao'); if (sim) { parou = ''; estado = 'desligada'; comecar(); } else { parar(); mudar('desligada'); dizer('desligada'); avisar('Localização desligada'); } };
  if (!NATIVO) document.addEventListener('visibilitychange', () => { if (document.hidden) soltar(); else comecar(); });
  else document.addEventListener('visibilitychange', () => { if (!document.hidden && vigia == null && usuario() && quer() === 'sim' && (estado === 'bloqueada' || estado === 'procurando')) { tentou = 0; comecar(); } if (document.hidden) { if (web != null) { navigator.geolocation.clearWatch(web); web = null; } } else if (vigia != null && web == null && navigator.geolocation) web = navigator.geolocation.watchPosition(chegou, () => {}, { enableHighAccuracy: true, maximumAge: 10000 }); });
  // Quem está parado não gera posição nova: recomeça a leitura de vez em quando, para o painel saber que continua ali
  setInterval(() => { if (estado === 'ligada' && Date.now() - em > 120000) mudar('procurando'); if (NATIVO && vigia == null && estado === 'procurando' && usuario() && quer() === 'sim') comecar(); if (NATIVO) { if (vigia != null) enviar(); } else if (vigia != null && Date.now() - em > 40000) { soltar(); comecar(); } else if (vigia != null) enviar(); }, 15000);
  const frase = () => ({ ligada: 'Localização ligada', procurando: 'Buscando localização…', bloqueada: 'Localização bloqueada', desligada: 'Localização desligada' })[estado];
  return {
    comecar, parar, pausar: () => { if (!NATIVO) soltar(); }, // pausa enquanto o cadastro captura o local do imóvel: dois pedidos juntos se atrapalham
    async perguntar() { // uma vez por pessoa neste aparelho
      if (NATIVO) { // celular da empresa: sem opção de desligar; só um aviso na primeira vez
        if (quer() === 'sim') return comecar();
        const dono = usuario()?.id; await confirmar('Localização de trabalho', TEXTO_APP, 'Entendi', ''); if (dono && usuario()?.id === dono) { gravar(chave(), 'sim'); comecar(); } return;
      }
      if (quer() || !usuario() || document.querySelector('dialog[open]')) return comecar();
      const dono = usuario().id, r = await confirmar('Ligar a localização?', TEXTO, 'Ligar', 'Agora não'); if (r !== undefined && usuario()?.id === dono) escolher(r);
    },
    botao: () => `<button type="button" class="aovivo" data-a="ondeEstou"><i class="ponto ${estado === 'ligada' ? 'vivo-on' : estado === 'desligada' ? '' : 'visto'}"></i>${frase()}</button>`,
    abrir() {
      tela = mapaCheio('Sua localização', g, { sigla: iniciais(usuario().nome), classe: 'on',
        vazio: () => (estado === 'bloqueada' ? (NATIVO ? 'O Android não liberou a localização para o app. Toque em Abrir configurações, escolha Permissões, Localização e Permitir durante o uso do app.' : 'O celular não deixou usar a localização. Libere nas permissões do navegador para este site e toque em Ligar.') : estado === 'procurando' ? 'Buscando onde você está…' + (motivo ? ' (' + motivo + ')' : '') + (NATIVO ? ' Se demorar, vá para um lugar aberto e confira se a localização do celular está ligada.' : '') : 'A localização está desligada. O painel não vê onde você está.'),
        pe: () => `<p>${(NATIVO ? TEXTO_APP : TEXTO).split('\n').join(' ')}</p>${NATIVO ? (estado === 'ligada' ? '' : '<button type="button" class="btn" data-m="cfg">Abrir configurações do app</button>') : estado === 'ligada' || estado === 'procurando' ? '<button type="button" class="btn sec" data-m="nao">Desligar</button>' : '<button type="button" class="btn" data-m="sim">Ligar</button>'}`,
        aoTocar: (b) => { if (b === 'cfg') BG.openSettings().catch(() => {}); else escolher(b === 'sim'); } });
    },
  };
}
