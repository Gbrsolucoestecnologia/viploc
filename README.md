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
| WhatsApp, endereço, horário, Instagram, CNPJ, preço "a partir de", caução | `src/config.ts` |
| Motos da frota (modelo, ano, consumo, disponível, foto) | `src/data/frota.ts` |
| Planos e preços | `src/data/planos.ts` |
| Perguntas frequentes | `src/data/faq.ts` |
| Números com contador | `src/components/Numeros.tsx` |
| Imagens (logo, fachada, fotos) | `public/img/` |

Tudo que está entre colchetes `[...]` é texto provisório para trocar pelo real.

**Fotos da frota:** salve em `public/img/frota/` e preencha `foto: '/img/frota/nome.jpg'` na moto. Sem foto, o card mostra o espaço "Foto da moto".

**Mapa e "Como chegar":** usam `mapaBusca` em `src/config.ts`. Coloque o endereço completo ou o nome exato da loja no Google Maps.

## Seções

Abertura animada → Header fixo (menu hambúrguer no celular) → Hero → Vantagens → Nossa frota → faixa de slogans → A loja → Planos → Como funciona (estrada com motinho que avança com a rolagem) → Números → Orçamento (formulário que envia pelo WhatsApp) → faixa de slogans → Localização → Dúvidas → CTA final → Rodapé. Botão flutuante do WhatsApp.

## Animações

- Abertura só na primeira visita (fica salva no navegador), com botão **Pular** e tecla Esc.
- Com "reduzir movimento" ativado no sistema, a abertura não aparece e as animações são desligadas.
