# Convite – Cecília 1 aninho 🦋

Site de convite "Jardim das Borboletas". React + Vite + Tailwind + Framer Motion, **sem backend**: as confirmações vão direto para o WhatsApp.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # gera dist/ (site estático)
```

## O que editar
- **`src/config.ts`**: nome, data, horário, local, endereço, links de mapa, WhatsApp, Pix, data limite, tamanhos, galeria, "Meu primeiro ano" e música. Tudo entre `[colchetes]` falta preencher.
- **`index.html`**: troque `[URL_DO_SITE]` pelo endereço final, para a foto aparecer no link do WhatsApp.
- **Fotos** (de preferência `.webp`): `public/cecilia.webp` (cabeçalho), `public/local/` (galeria), `public/primeiro-ano/01.webp` a `12.webp`.
  Os caminhos no config ficam **sem barra inicial** (`local/01.webp`).

## Deploy
- **Vercel**: importe o repositório e defina *Root Directory* = `aniversario-cecilia` (build `npm run build`, saída `dist`).
- **GitHub Pages**: publique o conteúdo de `dist/` (o `base: './'` já funciona em subpasta).

O QR Code Pix é gerado no navegador no padrão BR Code (EMV + CRC16) e muda com o valor. A música é uma caixinha de música sintetizada (Web Audio), sem arquivo para baixar.
