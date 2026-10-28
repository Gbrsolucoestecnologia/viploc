# VIP Loc — Landing page

Landing page da **VIP Loc — Locação de motos** (Fortaleza, CE). Site estático: HTML, CSS e JS puros, sem build.

## Como abrir

Abra o `index.html` no navegador, ou sirva a pasta:

```bash
python3 -m http.server 8000
# http://localhost:8000
```

Para publicar de graça: GitHub → Settings → Pages → *Deploy from a branch* → escolha esta branch e a pasta `/ (root)`.

## Abertura animada

A moto da própria logomarca (`assets/img/moto-emblema.png`) entra acelerando com rastros de velocidade, freia com um leve balanço e poeira, e "puxa" o nome VIP LOC, seguido de um reflexo dourado. Aparece uma vez por sessão, tem botão **Pular** (ou tecla Esc) e é desativada para quem usa "reduzir movimento".

## O que preencher

Procure por colchetes `[...]` no `index.html`:

- Valores dos planos e da caução (`[R$ VALOR]`)
- Idade mínima, telefone, CNPJ, endereço, Instagram
- Respostas do FAQ marcadas com `[...]`

O número do WhatsApp fica em `assets/js/main.js` (`WHATSAPP_NUMERO`, só dígitos com 55 + DDD). Todos os botões de WhatsApp usam esse número.

## Estrutura

```
index.html
assets/css/style.css
assets/js/main.js
assets/img/   logo, emblema da moto, wordmark, fotos da loja
assets/fonts/ Archivo e Manrope (SIL Open Font License)
```
