# VIPLOC Motos — site

Site da **VIPLOC Motos**, locação semanal de motocicletas em Fortaleza, CE.

React + Vite + TypeScript + Tailwind CSS v4 + Framer Motion + lucide-react. Site estático: não tem banco de dados nem painel administrativo. Os dados ficam em arquivos simples, e as solicitações vão direto para o WhatsApp da VIPLOC.

## Rodar

```bash
npm install
npm run dev      # desenvolvimento em http://localhost:5173
npm run build    # gera o site em dist/
npm run preview  # testa o build
```

A pasta `dist/` funciona em qualquer hospedagem estática (Vercel, Netlify, GitHub Pages, Hostinger…), inclusive em subpasta.

## Onde editar

| O quê | Arquivo |
| --- | --- |
| WhatsApp, Instagram, endereço, horários, textos do banner, "Sobre" e fotos da estrutura | `src/config.ts` |
| Frota: modelos, marca, cilindrada, descrição, características, fotos, valor semanal e quantidades | `src/data/motos.ts` |
| Planos: nome, categoria, valor, duração, condições, benefícios e motos em que valem | `src/data/planos.ts` |
| Termos de locação (com versão), termos de uso e política de privacidade | `src/data/termos.ts` |
| Imagens | `public/img/` (use `.webp`) |
| SEO, Open Graph, favicon e dados estruturados | `index.html` |

Tudo entre `[colchetes]` ainda precisa ser fornecido pela VIPLOC. **As motos e os planos atuais são exemplos**: troque pelos oficiais e, em `src/config.ts`, mude `modoDemonstracao` para `false` para tirar a faixa "Conteúdo demonstrativo".

### Disponibilidade

Os indicadores ("Disponíveis agora", "Motos na frota", "Alugadas" e a barra por modelo) são calculados a partir de `unidades` em cada moto de `src/data/motos.ts`. Moto com `disponiveis: 0` aparece como **Indisponível**, e o botão de alugar fica desativado. Sem painel, esses números precisam ser atualizados no arquivo sempre que mudar o estoque.

### Fotos das motos

Salve em `public/img/frota/` e liste em `fotos` (a primeira é a principal). Use só fotos reais da moto da frota. Sem foto, o card mostra o espaço "Foto da moto".

### Termos

Ao mudar o texto de `termos` em `src/data/termos.ts`, aumente `versao` e atualize `data`. A versão aceita vai na mensagem da solicitação.

## Como funciona a solicitação

1. **Seus dados**: nome completo, CPF (máscara e verificação dos dígitos), e-mail e WhatsApp (com DDD).
2. **Moto**: só aparecem motos com unidade disponível.
3. **Plano**: só planos que valem para a moto escolhida, com resumo.
4. **Datas**: mini calendário; o 1º toque marca a retirada e o 2º a devolução (dias passados ficam bloqueados).
5. **Termos**: texto completo e aceite obrigatório.
6. **Revisão**: resumo com CPF parcial (`***.456.789-**`), datas e botões para corrigir.

Ao enviar, o site gera um número de solicitação (`VIP-AAMMDD-XXXXX`) e abre o WhatsApp **(85) 99116-7115** com a mensagem pronta. O CPF completo não vai na mensagem. Nada é guardado no site: a solicitação só chega à VIPLOC quando o cliente toca em enviar no WhatsApp.

## Seções

Abertura (uma vez por sessão, com "Pular" e "Conheça nossas motos") → Cabeçalho transparente que escurece ao rolar → Banner → Nossa frota (carrossel com arraste, setas, indicadores e detalhes) → Disponibilidade da frota → Planos semanais → Como funciona → Sobre a VIPLOC → Fachada e estrutura (galeria, endereço, horários, "Como chegar" e mapa) → Contato (formulário que abre o WhatsApp) → Rodapé com termos de uso e política de privacidade. Botão flutuante do WhatsApp em todas as telas.

A abertura aparece na primeira visita de cada sessão. Para vê-la de novo, abra o site com `?intro` no fim do endereço (ex.: `http://localhost:5173/?intro`). Com "reduzir movimento" ativado no aparelho, a abertura aparece só com transições suaves de opacidade, e as outras animações do site são desligadas.
