// Só no APK: as chamadas /api/ saem pelo celular (sem CORS) e voltam como resposta normal do navegador.
(function () {
  const C = window.Capacitor;
  if (!C || !C.isNativePlatform || !C.isNativePlatform()) return;
  const BASE = 'https://cadastro-moradores-campo.vercel.app';
  const web = window.fetch.bind(window);
  const bytes = (b64) => { const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
  const corpo = (b) => { if (b == null) return undefined; if (typeof b !== 'string') return b; try { return JSON.parse(b); } catch (e) { return b; } };
  window.fetch = async function (recurso, opcoes) {
    const url = typeof recurso === 'string' ? recurso : recurso && recurso.url;
    if (typeof url !== 'string' || !url.startsWith('/api/')) return web(recurso, opcoes);
    const o = opcoes || {}, sinal = o.signal;
    if (sinal && sinal.aborted) throw new DOMException('Aborted', 'AbortError');
    const http = C.Plugins.CapacitorHttp || C.registerPlugin('CapacitorHttp');
    const headers = {}; new Headers(o.headers || {}).forEach((v, k) => { headers[k] = v; });
    const pedido = http.request({ url: BASE + url, method: (o.method || 'GET').toUpperCase(), headers, data: corpo(o.body), responseType: 'blob', connectTimeout: 15000, readTimeout: 45000 });
    const cancelar = new Promise((_, no) => { if (sinal) sinal.addEventListener('abort', () => no(new DOMException('Aborted', 'AbortError')), { once: true }); });
    let r; try { r = await Promise.race([pedido, cancelar]); } catch (e) { if (e && e.name === 'AbortError') throw e; throw new TypeError('Failed to fetch'); } // sem internet: o mesmo erro do navegador, que o app já sabe tratar
    const h = new Headers(); for (const k in (r.headers || {})) { try { h.set(k, r.headers[k]); } catch (e) { /* cabeçalho inválido */ } }
    const vazio = r.status === 204 || r.status === 205 || r.data == null || r.data === '';
    return new Response(vazio ? null : bytes(r.data), { status: r.status, headers: h });
  };
})();
