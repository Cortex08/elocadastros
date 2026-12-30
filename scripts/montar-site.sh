#!/bin/bash
# Baixa o app de campo que está no ar e embute no APK: assim ele abre mesmo sem internet.
set -euo pipefail
S=https://cadastro-moradores-campo.vercel.app
rm -rf www && mkdir -p www/fontes
for f in index.html base.css previa.css mapa.css campo.css campo.js comum.js assinatura.js inicio.js previa.js localizar.js mapa.js logo.png icone.svg manifest.json fonte.woff2 leaflet.js leaflet.css pdf.min.mjs pdf.worker.min.mjs fontes/LiberationSans-Regular.ttf fontes/LiberationSans-Bold.ttf fontes/FoxitSerif.pfb fontes/FoxitSerifBold.pfb; do
  curl -fsS --retry 3 -o "www/$f" "$S/$f" || { echo "FALHOU: $f"; exit 1; }
done
# conferência: o index.html precisa ser o app de verdade e não uma página de erro
grep -q "campo.js" www/index.html
# conferência: cada arquivo de código precisa ser JavaScript de verdade (uma página de erro com status 200 não passa)
for f in campo.js comum.js assinatura.js inicio.js previa.js localizar.js mapa.js; do
  cp "www/$f" "/tmp/conf-$f.mjs"; node --check "/tmp/conf-$f.mjs" || { echo "JS quebrado: $f"; exit 1; }
done
[ "$(stat -c%s www/campo.js)" -gt 20000 ] || { echo "campo.js pequeno demais"; exit 1; }
# versão do APK da localização (segundo plano) e da rede (sem CORS)
cp nativo/localizar.js www/localizar.js
cp nativo/localizar.js /tmp/conf-nativo.mjs && node --check /tmp/conf-nativo.mjs
cp nativo/rede.js www/rede.js; cp nativo/atualizar.js www/atualizar.js
# sem service worker: os arquivos já vêm dentro do APK e uma cópia velha não pode sobrar
grep -q "if ('serviceWorker' in navigator) {" www/campo.js
sed -i "s/if ('serviceWorker' in navigator) {/if (false) {/" www/campo.js
sed -i 's#<script type="module" src="/campo.js"></script>#<script src="/rede.js"></script><script src="/atualizar.js"></script><script type="module" src="/campo.js"></script>#' www/index.html
grep -q 'src="/rede.js"' www/index.html
echo "site embutido: $(ls www | wc -l) itens"
