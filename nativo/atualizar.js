// Só no APK: avisa quando existe versão nova do app e leva para baixar.
(function () {
  const C = window.Capacitor;
  if (!C || !C.isNativePlatform || !C.isNativePlatform()) return;
  const REPO = 'Cortex08/elocadastros', BAIXAR = 'https://github.com/' + REPO + '/releases/download/apk-atual/Elo-Cadastros.apk';
  let minha = 0, ultima = 0, aviso = null;
  const css = document.createElement('style');
  css.textContent = '.atz-b{position:fixed;left:10px;bottom:84px;z-index:9998;width:38px;height:38px;border:0;border-radius:50%;background:#e8f0fe;color:#0b63e5;font:700 18px/1 sans-serif;opacity:.65;box-shadow:0 1px 6px rgba(0,0,0,.18)}' +
    '.atz-c{position:fixed;left:12px;right:12px;bottom:12px;z-index:9999;display:flex;align-items:center;gap:10px;padding:12px 14px;border-radius:16px;background:#0b63e5;color:#fff;font:600 14px/1.3 sans-serif;box-shadow:0 4px 18px rgba(0,0,0,.25)}' +
    '.atz-c span{flex:1}.atz-c button{border:0;border-radius:999px;padding:10px 16px;font:700 14px sans-serif;background:#fff;color:#0b63e5}.atz-c .x{background:transparent;color:#fff;padding:10px 6px}';
  document.head.appendChild(css);
  const fechar = () => { if (aviso) { aviso.remove(); aviso = null; } };
  const mostrarDica = () => { try { const d = document.createElement('div'); d.className = 'atz-c'; d.style.bottom = '84px'; d.innerHTML = '<span></span><button type="button" class="x">✕</button>'; d.querySelector('span').textContent = 'Quando o download terminar, toque no arquivo. Se o Android pedir, permita instalar apps deste navegador.'; d.querySelector('.x').onclick = () => d.remove(); document.body.appendChild(d); setTimeout(() => d.remove(), 15000); } catch (e) { /* só uma dica */ } };
  function mostrar(texto, baixar) {
    fechar(); aviso = document.createElement('div'); aviso.className = 'atz-c'; aviso.setAttribute('role', 'status');
    aviso.innerHTML = '<span></span>' + (baixar ? '<button type="button" class="ir">Atualizar agora</button>' : '') + '<button type="button" class="x" aria-label="Fechar">✕</button>';
    aviso.querySelector('span').textContent = texto;
    aviso.querySelector('.x').onclick = fechar;
    const ir = aviso.querySelector('.ir'); if (ir) ir.onclick = () => { mostrarDica(); window.location.href = BAIXAR; };
    document.body.appendChild(aviso);
    if (!baixar) setTimeout(fechar, 5000);
  }
  // O arquivo versao.json do release não tem o limite de consultas da API do GitHub (que é por internet e estoura com a equipe toda no mesmo wifi)
  async function versaoNova() {
    const http = C.Plugins && C.Plugins.CapacitorHttp ? C.Plugins.CapacitorHttp : C.registerPlugin('CapacitorHttp');
    try {
      const r = await http.get({ url: 'https://github.com/' + REPO + '/releases/download/apk-atual/versao.json?t=' + Date.now(), connectTimeout: 10000, readTimeout: 15000 });
      const d = typeof r.data === 'string' ? JSON.parse(r.data) : r.data;
      if (r.status === 200 && d && d.n) return Number(d.n);
    } catch (e) { /* tenta pela API */ }
    const r = await fetch('https://api.github.com/repos/' + REPO + '/releases/tags/apk-atual', { cache: 'no-store' });
    if (!r.ok) throw new Error('http');
    return Number(((await r.json()).name || '').match(/v(\d+)/)?.[1] || 0);
  }
  async function conferir(aMao) {
    if (!aMao && Date.now() - ultima < 30 * 60000) return; ultima = Date.now();
    try {
      if (!minha) minha = (await (await fetch('/versao.json', { cache: 'no-store' })).json()).n || 0;
      const n = await versaoNova();
      if (n > minha) mostrar('Tem versão nova do app (v' + n + '). Você está na v' + minha + '.', true);
      else if (aMao) mostrar('Seu app está atualizado (v' + minha + ').', false);
    } catch (e) { if (aMao) mostrar('Não deu para verificar agora. Confira a internet e tente de novo daqui a pouco.', false); }
  }
  function ligar() {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'atz-b'; b.textContent = '↻'; b.setAttribute('aria-label', 'Verificar atualização do app');
    b.onclick = () => conferir(true); document.body.appendChild(b);
    conferir(false); document.addEventListener('visibilitychange', () => { if (!document.hidden) conferir(false); });
  }
  if (document.body) ligar(); else document.addEventListener('DOMContentLoaded', ligar);
})();
