// Prévia do termo dentro do app: desenha o PDF na tela, sem baixar. Baixar e compartilhar são opcionais.
import { ico, camada, segurar, alerta, avisar } from './comum.js';
let leitor;
const abrirLeitor = () => (leitor ||= import('/pdf.min.mjs').then((p) => { p.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs'; return p; }).catch((e) => { leitor = null; throw e; }));

export function previa(api, c) {
  const d = document.createElement('dialog'), nome = `termo-${c.numero}.pdf`; let arq, pag, zoom = 1, vez = 0;
  d.className = 'previa'; d.setAttribute('aria-label', 'Termo de responsabilidade');
  d.innerHTML = `<div class="previa-topo"><button type="button" class="bola" data-p="fechar" aria-label="Fechar">${ico('fechar')}</button><h2 class="cresce" tabindex="-1" autofocus>Termo Nº ${c.numero}</h2><button type="button" class="bola" data-p="menos" aria-label="Diminuir" disabled>−</button><button type="button" class="bola" data-p="mais" aria-label="Aumentar" disabled>+</button></div>
    <div class="previa-folha"><p class="vazio" role="status">Abrindo o termo…</p></div><div class="previa-pe" hidden><button type="button" class="btn sec" data-p="baixar">Baixar</button><button type="button" class="btn" data-p="mandar">Compartilhar</button></div>`;
  const area = d.querySelector('.previa-folha'), b = (n) => d.querySelector(`[data-p=${n}]`);
  const desenhar = async () => {
    const minha = ++vez, base = pag.getViewport({ scale: 1 }), larg = Math.min(area.clientWidth - 20, 900) * zoom, nitido = Math.min(devicePixelRatio || 1, 3, 4096 / larg);
    const vp = pag.getViewport({ scale: (larg / base.width) * nitido }), cv = document.createElement('canvas'); cv.width = vp.width; cv.height = vp.height; cv.style.width = larg + 'px'; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Termo de responsabilidade preenchido, de ' + c.nome);
    await pag.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise; if (minha !== vez) return;
    const x = (area.scrollLeft + area.clientWidth / 2) / area.scrollWidth, y = (area.scrollTop + area.clientHeight / 2) / area.scrollHeight;
    area.replaceChildren(cv); area.scrollLeft = x * area.scrollWidth - area.clientWidth / 2; area.scrollTop = zoom === 1 ? 0 : y * area.scrollHeight - area.clientHeight / 2;
    b('menos').disabled = zoom <= 1; b('mais').disabled = zoom >= 4;
  };
  const carregar = async () => {
    area.innerHTML = '<p class="vazio" role="status">Abrindo o termo…</p>';
    try {
      const vem = abrirLeitor(); vem.catch(() => {}); // o leitor e o arquivo vêm juntos
      const blob = await api.baixar(`cadastros/${c.id}/termo`); arq = new File([blob], nome, { type: 'application/pdf' });
      d.querySelector('.previa-pe').hidden = false; b('mandar').hidden = !navigator.canShare?.({ files: [arq] });
      const p = await vem, doc = await p.getDocument({ data: new Uint8Array(await blob.arrayBuffer()), standardFontDataUrl: '/fontes/', isEvalSupported: false }).promise; pag = await doc.getPage(1); if (d.open) await desenhar();
    } catch (e) { if (d.open) area.innerHTML = `<div class="bloco">${alerta(arq ? 'Não consegui mostrar o termo aqui. Use Baixar para abrir.' : e.message)}<button type="button" class="btn sec" data-p="tentar">Tentar de novo</button></div>`; }
  };
  const F = {
    fechar() { d.close(); }, tentar: carregar,
    mais() { zoom = Math.min(4, zoom * 1.6); desenhar(); }, menos() { zoom = zoom < 1.7 ? 1 : zoom / 1.6; desenhar(); },
    baixar() { const a = document.createElement('a'), u = URL.createObjectURL(arq); a.href = u; a.download = nome; d.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); avisar('PDF do termo baixado'); d.close(); },
    async mandar() { try { await navigator.share({ files: [arq], title: nome }); } catch (e) { if (e.name !== 'AbortError') F.baixar(); } },
  };
  d.addEventListener('click', (e) => { const f = e.target.closest('[data-p]')?.dataset.p; if (f) F[f](); });
  area.addEventListener('dblclick', () => { if (!pag) return; zoom = zoom > 1 ? 1 : 2.2; desenhar(); });
  let ajuste; const girar = () => { clearTimeout(ajuste); ajuste = setTimeout(() => { if (pag) desenhar(); }, 150); }; addEventListener('resize', girar);
  d.addEventListener('close', () => { removeEventListener('resize', girar); d.remove(); segurar(); });
  document.body.append(d); camada(); d.showModal(); carregar();
}
