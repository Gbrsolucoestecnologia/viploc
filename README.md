# VIP Loc — Landing page

Landing page da **VIP Loc — Locação de Motos** (Fortaleza, CE), para entregadores e motoristas de aplicativo.

React + Vite + TypeScript + Tailwind CSS v4 + Framer Motion + lucide-react.

## Rodar

```bash
npm install
npm run dev      # desenvolvimento em http://localhost:5173
npm run build    # gera o site em dist/
npm run preview  # testa o build
```

A pasta `dist/` pode ir para qualquer hospedagem estática (Vercel, Netlify, GitHub Pages, Hostinger…).

## Onde editar

| O quê | Arquivo |
| --- | --- |
| WhatsApp, endereço, horário, Instagram, CNPJ, caução, idade mínima | `src/config.ts` → `config` |
| Planos e preços (inclusive o número usado no simulador) | `src/config.ts` → `planos` |
| Requisitos, Alugar x Comprar, depoimentos, fotos da galeria | `src/config.ts` |
| Motos da frota (modelo, ano, consumo, disponível, foto) | `src/data/motos.ts` |
| Perguntas frequentes | `src/data/faq.ts` |
| Imagens | `public/img/` (use .webp) |
| SEO, Open Graph, favicon | `index.html` |

Tudo que está entre colchetes `[...]` é texto provisório: troque pelos dados reais. Nada de preço, número ou depoimento foi inventado.

**WhatsApp:** em `config.whatsapp`, só dígitos com 55 + DDD (ex.: `5585999998888`). Enquanto estiver `55[NUMERO]`, os botões e o formulário não chegam à loja.

**Simulador:** preencha `valorNumero` de cada plano em reais (ex.: `350`). Com `0`, o simulador mostra `R$ [VALOR]` no custo e na sobra.

**Endereço:** `config.endereco` alimenta o mapa, o botão "Como chegar até a loja" (Google Maps) e o Waze.

**Fotos:** frota em `public/img/frota/` (campo `foto` em `motos.ts`); galeria e depoimentos pelo campo `foto` em `config.ts`. Sem foto, aparece o espaço reservado.

**Domínio:** quando o site tiver endereço, descomente o `canonical`/`og:url` no `index.html` e use a URL completa em `og:image`.

## Seções

Abertura → Header → Hero → Vantagens → Nossa frota → A loja (galeria com lightbox) → Alugar x Comprar → Simulador de ganhos → Planos (o botão já seleciona o plano no formulário) → Como funciona → Requisitos → Depoimentos → Orçamento (com validação, envia pelo WhatsApp) → Localização (mapa, Google Maps e Waze) → Dúvidas → CTA final → Rodapé. Faixas douradas de slogans entre seções e WhatsApp flutuante.

## Animações

- Abertura só na primeira visita (fica salva no navegador), com botão **Pular** e tecla Esc.
- Com "reduzir movimento" ativado no sistema, a abertura não aparece e as animações são desligadas.
