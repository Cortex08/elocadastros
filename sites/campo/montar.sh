# Confere os arquivos e junta a fonte e o leitor de PDF; se algo vier diferente, a publicação para
set -e
sha1sum -c somas.txt
mkdir -p public/fontes
cp *.html *.js *.css *.svg *.png manifest.json public/
N=node_modules
cp $N/@fontsource-variable/plus-jakarta-sans/files/plus-jakarta-sans-latin-wght-normal.woff2 public/fonte.woff2
cp $N/leaflet/dist/leaflet-src.esm.js public/leaflet.js; cp $N/leaflet/dist/leaflet.css public/
cp $N/pdfjs-dist/legacy/build/pdf.min.mjs $N/pdfjs-dist/legacy/build/pdf.worker.min.mjs public/
cp $N/pdfjs-dist/standard_fonts/LiberationSans-Regular.ttf $N/pdfjs-dist/standard_fonts/LiberationSans-Bold.ttf $N/pdfjs-dist/standard_fonts/FoxitSerif.pfb $N/pdfjs-dist/standard_fonts/FoxitSerifBold.pfb public/fontes/
sha1sum -c prontos.txt
