# VIP LOC — Site + Sistema de Gestão Integrada

Site público da **VIPLOC Motos** (viplocmotos.com.br) e painel administrativo em `/admin`.

React + Vite + TypeScript + Tailwind CSS v4 + Framer Motion · Supabase (Postgres, Auth, Storage, Edge Functions, pg_cron) · deploy na Vercel.

- **Site público** (`src/App.tsx`, `src/components/`): intro "A Chegada VIP", frota, planos, solicitação de locação, contato. Funciona mesmo sem Supabase (usa os dados fixos de `src/config.ts` e `src/data/`).
- **Painel** (`src/admin/`): carregado só em `/admin` (código separado, não pesa no site).
- **Banco** (`supabase/migrations/`): tabelas, regras de acesso (RLS), regras de negócio e rotina diária.
- **Funções do servidor** (`supabase/functions/`): `admin-usuarios` (criação e gestão de usuários do painel) e `resumo-diario` (e-mail diário de resumo).

---

## Variáveis de ambiente

| Variável | Onde | Para quê |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Vercel e `.env.local` | URL do projeto Supabase (Project Settings → API) |
| `VITE_SUPABASE_ANON_KEY` | Vercel e `.env.local` | Chave anon/publishable (pública por definição; a proteção vem do RLS) |

A chave **service_role/secret nunca vai para o site**: ela só existe dentro das Edge Functions, onde o Supabase a injeta sozinho (`SUPABASE_SERVICE_ROLE_KEY`). Veja `.env.example`.

Segredos das Edge Functions (Supabase → Edge Functions → Secrets, ou `npx supabase secrets set NOME=valor`). Nenhum deles vai para a Vercel nem para o navegador. Para a Fase 2 (e-mail diário e relatório mensal):

| Segredo | Para quê |
| --- | --- |
| `CRON_SECRET` | Senha que o agendador do banco usa para chamar a função. Gere uma longa e aleatória; é o mesmo valor do `viploc_cron_secret` no Vault (passo 1.8) |
| `RESEND_API_KEY` | Chave da [Resend](https://resend.com) para enviar o e-mail. Sem ela, a função monta o e-mail mas não envia |
| `RESUMO_REMETENTE` | Ex.: `VIP LOC <painel@viplocmotos.com.br>` (domínio verificado na Resend) |
| `PAINEL_URL` | `https://viplocmotos.com.br/admin` (link do botão do e-mail) |

Para a Fase 3 (integrações). Só cadastre os da integração que for usar; sem eles, a integração fica parada e o painel funciona como antes:

| Segredo | Integração | Onde conseguir |
| --- | --- | --- |
| `ASAAS_API_KEY` | Pix/boleto | Asaas → Integrações → Chave de API |
| `ASAAS_WEBHOOK_TOKEN` | Pix/boleto | Uma senha sua, também cadastrada no webhook do Asaas (campo "Token de autenticação") |
| `ASAAS_URL` | Pix/boleto (opcional) | Só para testar no sandbox: `https://api-sandbox.asaas.com/v3` |
| `WHATSAPP_TOKEN` | WhatsApp | Meta for Developers → app → WhatsApp → token permanente de usuário do sistema |
| `WHATSAPP_PHONE_ID` | WhatsApp | Meta → WhatsApp → API Setup → "Phone number ID" |
| `WHATSAPP_VERIFY_TOKEN` | WhatsApp | Uma senha sua, também usada ao cadastrar o webhook na Meta |
| `WHATSAPP_APP_SECRET` | WhatsApp | Meta → app → Configurações → Básico → "Chave secreta do app" (confere a assinatura do webhook) |
| `ZAPSIGN_TOKEN` | Assinatura | ZapSign → Configurações → Integração → Token de API |
| `ZAPSIGN_WEBHOOK_SECRET` | Assinatura | Uma senha sua, usada no fim da URL do webhook (`?token=`) |
| `TRACCAR_URL` | Rastreador | Endereço do seu servidor Traccar, ex.: `https://gps.seudominio.com.br` |
| `TRACCAR_TOKEN` | Rastreador | Traccar → Preferências → Token (ou use `TRACCAR_USUARIO` + `TRACCAR_SENHA`) |

Sem essas duas variáveis, o site público funciona normalmente com os dados fixos e o `/admin` mostra "Painel ainda não conectado".

---

## Colocar no ar (primeira vez)

### 1. Supabase
1. Crie o projeto em supabase.com (região São Paulo).
2. Aplique o banco. Pelo terminal, com a [CLI do Supabase](https://supabase.com/docs/guides/cli):
   ```bash
   npx supabase login
   npx supabase link --project-ref SEU_PROJECT_REF
   npx supabase db push            # aplica supabase/migrations/*
   npx supabase functions deploy admin-usuarios
   npx supabase functions deploy resumo-diario --no-verify-jwt
   npx supabase functions deploy integracoes --no-verify-jwt
   ```
   Sem CLI: cole cada arquivo de `supabase/migrations/` (em ordem) no **SQL Editor**. Nesse caso, publique as funções pelo painel Edge Functions (na `resumo-diario` e na `integracoes`, desligue "Verify JWT": elas conferem a senha do agendador, o token do webhook ou o perfil de quem chama).
3. **Authentication → Sign In / Providers**: desligue **Allow new users to sign up** (não existe cadastro público).
4. **Authentication → URL Configuration**: Site URL `https://viplocmotos.com.br` e, em Redirect URLs, `https://viplocmotos.com.br/admin/redefinir-senha`.
5. **Authentication → Multi-Factor**: ative **TOTP** (2FA opcional por usuário).
6. **Authentication → Rate Limits**: mantenha baixo o limite de logins por IP (ex.: 15 a cada 5 min). Ele complementa o bloqueio após 5 erros que o painel faz.
7. **Authentication → SMTP**: configure um SMTP próprio (ex.: Resend) para o e-mail de "Esqueci minha senha" sair com o nome da VIP LOC.
8. **E-mail diário de resumo** (06h30): cadastre os segredos da tabela acima e, no **SQL Editor**, guarde no Vault o endereço do projeto e a mesma senha do `CRON_SECRET`:
   ```sql
   select vault.create_secret('https://SEU_PROJECT_REF.supabase.co', 'viploc_url');
   select vault.create_secret('A_MESMA_SENHA_DO_CRON_SECRET', 'viploc_cron_secret');
   ```
   Para testar: **Configurações → Alertas e e-mail → Enviar teste para mim**. Os mesmos dois segredos do Vault ligam as rotinas da Fase 3 (Pix a cada 15 min, rastreador a cada 10 min, WhatsApp às 09h e relatório mensal no dia 1 às 06h45).
9. **Integrações (Fase 3)**: cadastre os segredos da integração (tabela acima), abra **Configurações → Integrações**, clique em **Testar conexão**, copie a URL do webhook para o painel do provedor e ligue a rotina:
   - **Asaas:** Integrações → Webhooks → nova URL com o token `ASAAS_WEBHOOK_TOKEN`, eventos de cobrança (`PAYMENT_RECEIVED`, `PAYMENT_CONFIRMED`, `PAYMENT_DELETED`, `PAYMENT_REFUNDED`).
   - **WhatsApp:** em WhatsApp → Configuration, cole a URL do webhook e o `WHATSAPP_VERIFY_TOKEN`, e assine o campo `messages`. Crie e aprove no WhatsApp Manager três modelos em português (`lembrete_vencimento`, `vencimento_hoje`, `cobranca_vencida`; os nomes podem ser mudados no painel), cada um com 5 variáveis nesta ordem: nome, descrição da parcela, valor, vencimento, link/Pix. Exemplo: *"Olá, {{1}}! A {{2}} da VIP LOC, de {{3}}, vence em {{4}}. Pague por aqui: {{5}}"*.
   - **ZapSign:** Configurações → Webhooks → URL `…/integracoes/webhook/zapsign?token=SEU_ZAPSIGN_WEBHOOK_SECRET`, eventos de documento assinado e recusado.
   - **Traccar:** em cada moto, preencha o **ID do rastreador** com o identificador do dispositivo no Traccar (IMEI). Na 1ª leitura o km do rastreador é calibrado com o km da moto; depois sobe sozinho.

### 2. Primeiro administrador
1. **Authentication → Users → Add user**: e-mail + senha, marque "Auto Confirm".
2. **SQL Editor**:
   ```sql
   insert into public.profiles (id, nome, email, perfil)
   select id, 'Seu Nome', email, 'administrador' from auth.users where email = 'seu@email.com';
   ```
3. Os demais usuários são criados pelo próprio painel em **Configurações → Usuários**.

### 3. Vercel
1. Importe o repositório. Framework: **Vite** (o `vercel.json` já cuida das rotas do `/admin` e do `noindex`).
2. Em **Settings → Environment Variables**, cadastre `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
3. Ligue o domínio `viplocmotos.com.br`.

### 3b. Alternativa gratuita: GitHub Pages
O repositório já tem a publicação automática em `.github/workflows/pages.yml`. A cada push no `main`, o site vai para `https://gbrsolucoestecnologia.github.io/viploc/`.
1. **Settings → Pages → Build and deployment → Source: GitHub Actions** (uma vez só).
2. Opcional, para o painel funcionar: **Settings → Secrets and variables → Actions**, cadastre `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` e, no Supabase, adicione `https://gbrsolucoestecnologia.github.io/viploc/admin/redefinir-senha` nas Redirect URLs.
3. Para publicar de novo sem mudar código: **Actions → Publicar no GitHub Pages → Run workflow**.

O build usa `BASE_PATH=/viploc/` (o site fica numa subpasta); na Vercel/domínio próprio continua `/`.

### 4. Primeiros ajustes no painel
- **Configurações → Empresa**: CNPJ, e-mail, telefones (aparecem nos PDFs).
- **Configurações → Regras financeiras**: multa, juros ao dia, tolerância, dias para inadimplência, caução padrão e **chave Pix**. Vêm zeradas: nada é cobrado até a VIP LOC definir.
- **Configurações → Modelos de documento**: os contratos e termos vêm com uma **estrutura base** (partes, objeto, condições preenchidas automaticamente). As cláusulas marcadas com `[a definir…]` precisam ser revisadas pela VIP LOC e pela assessoria jurídica antes do uso.
- **Configurações → Planos de manutenção**: ajuste os intervalos de óleo, relação, freios etc. por modelo. **Alertas e e-mail**: dias de aviso e e-mail diário.
- **Patrimônio**: cadastre capacetes, baús e rastreadores para entregá-los nos contratos.
- **Frota**: cadastre as motos. Marque "Exibir no site" e ligue **Site → Vitrine de motos** para o site passar a mostrar o estoque real.

---

## Desenvolvimento local

```bash
npm install
npx supabase start                 # Supabase local (precisa de Docker)
npx supabase status -o env         # pegue API_URL e ANON_KEY para o .env.local
npm run dev                        # http://localhost:5173  ·  painel em /admin
```

`.env.local`:
```
VITE_SUPABASE_URL=http://127.0.0.1:54321
VITE_SUPABASE_ANON_KEY=<ANON_KEY do supabase status>
```

Para entrar no painel local com dados de exemplo: `node scripts/dados-demo.mjs` (cria `admin@viploc.local` / `VipLoc2026` e, num banco vazio, 4 motos, 2 clientes e um contrato com pagamentos).

Para usar a Edge Function localmente: `npx supabase functions serve`.

Para testar o e-mail diário localmente: `npx supabase functions serve --env-file arquivo.env` (com `CRON_SECRET=...`) e
`curl -X POST http://127.0.0.1:54321/functions/v1/resumo-diario -H 'x-cron-secret: ...'` — sem `RESEND_API_KEY` a resposta traz o HTML do e-mail.

### Testes
Rode em um banco recém-criado (`npx supabase db reset`), nesta ordem:
```bash
set -a; eval "$(npx supabase status -o env)"; set +a
# Banco — Fase 1: perfis/RLS, contrato completo, multa e juros, caixa, estorno, crédito para compra,
# quitação, concorrência na última moto, inadimplência, vitrine, leads, storage e auditoria.
node supabase/tests/fluxo.test.mjs
# Banco — Fase 2: km e planos, OS (empresa/cliente, agendada, cancelada), multas, patrimônio e depreciação,
# renegociação, suspensão, troca de moto, garantias, relatórios, DRE, fluxo de caixa, rotina e resumo.
node supabase/tests/fase2.test.mjs

# Interface (Playwright, com `npm run dev` rodando)
node tests/painel.e2e.cjs   # Fase 1: contrato pelo painel + site e leads
node tests/fase2.e2e.cjs    # Fase 2: OS → garantia, patrimônio, aditivo, troca de moto, relatórios
```

**Fase 3 (integrações)** — testada contra um simulador dos provedores (Asaas, Meta, ZapSign, Traccar e Resend), sem contas reais:
1. `node tests/mock-provedores.mjs` (simulador na porta 54399).
2. Crie um arquivo de segredos de teste (ex.: `fn.env`) apontando para o simulador. O endereço é o gateway da rede Docker do Supabase: `docker network inspect supabase_network_viploc -f '{{(index .IPAM.Config 0).Gateway}}'` (ex.: `172.18.0.1`):
   ```
   CRON_SECRET=segredo-teste-123
   ASAAS_URL=http://172.18.0.1:54399/asaas/v3
   ASAAS_API_KEY=chave-asaas-teste
   ASAAS_WEBHOOK_TOKEN=webhook-asaas-teste
   WHATSAPP_API_URL=http://172.18.0.1:54399/meta
   WHATSAPP_TOKEN=token-meta-teste
   WHATSAPP_PHONE_ID=123456789
   WHATSAPP_VERIFY_TOKEN=verifica-teste
   WHATSAPP_APP_SECRET=app-secret-teste
   ZAPSIGN_URL=http://172.18.0.1:54399/zapsign
   ZAPSIGN_TOKEN=token-zapsign-teste
   ZAPSIGN_WEBHOOK_SECRET=webhook-zapsign-teste
   TRACCAR_URL=http://172.18.0.1:54399/traccar
   TRACCAR_USUARIO=admin
   TRACCAR_SENHA=admin
   RESEND_URL=http://172.18.0.1:54399/resend
   RESEND_API_KEY=re_teste
   ```
3. `npx supabase functions serve --env-file fn.env`
4. `node supabase/tests/fase3.test.mjs` (Pix, webhooks, rotinas, WhatsApp, assinatura, rastreador e PDF mensal) e `node tests/fase3.e2e.cjs` (interface).

---

## O que tem em cada parte

### Intro "A Chegada VIP" (`src/components/Intro.tsx`)
Farol no escuro → feixe de luz dourado cruzando a tela com rastro de partículas → moldura se desenhando → piloto com fade e escala → "VIP"/"LOC" subindo com máscara e brilho metálico → subtítulo abrindo o espaçamento → barra de carregamento → a logo vai para o cabeçalho e a cortina abre (≈3,2 s).
- Botão "Pular ›"; clicar ou tocar em qualquer lugar também pula.
- Uma vez por sessão (`?intro` no endereço força). Não aparece no `/admin` nem para robôs de busca.
- Com "reduzir movimento", mostra só a logo com fade de 0,8 s.
- Peso: ~72 KB de imagens (recortes da logo oficial). Liga/desliga em **Site → Textos e banner**.

### Acesso ao painel
Cadeado discreto no rodapé → `/admin/login`. Login com Supabase Auth, bloqueio de 15 min após 5 erros, sessão expira após 30 min sem uso, "Esqueci minha senha" por e-mail, 2FA (TOTP) opcional em **Configurações → Minha conta**. Usuário com 2FA só tem acesso aos dados depois do código (a regra é aplicada no banco).

### Perfis
| Perfil | Acesso |
| --- | --- |
| Administrador | Tudo |
| Gerente | Tudo, exceto usuários; configurações só leitura. Aprova contratos, bloqueia/libera clientes, rescinde, cancela cobranças |
| Atendimento/Financeiro | Clientes, contratos, cobranças, pagamentos, caixa; frota só leitura |
| Mecânico/Oficina | Frota só leitura; revisões, OS, km e garantias |

As permissões por módulo (ver/criar/editar/excluir) são editáveis em **Configurações → Permissões** e valem no banco (RLS), não só nas telas.

### Regras de negócio no banco
- Contrato: Rascunho → Aguardando aprovação → Aprovado (moto **Reservada**) → Aguardando assinatura → Ativo (moto **Alugada**) → Encerrado / Quitado (moto **Vendida**) / Rescindido. Registra quem aprovou e quem liberou, com data e hora.
- A moto só é liberada com **versão do contrato assinada** e **vistoria de entrega concluída** (5 fotos obrigatórias + assinatura do cliente).
- Cronograma (caução + parcelas) gerado na ativação. Parcelas vencem com tolerância. Multa e juros são calculados na baixa. Pagamento parcial é aceito.
- Crédito para compra acumulado. Ao fim das parcelas, gera o residual. Pago tudo, o contrato vira **Quitado** e a moto **Vendida**. Também há quitação antecipada.
- Cliente vira **Inadimplente** automaticamente e volta a **Ativo** ao regularizar. Bloqueado ou inadimplente só recebe contrato com liberação justificada de gerente.
- Duas aprovações simultâneas para a mesma moto: só uma passa.
- Nada financeiro é apagado: estorno e cancelamento exigem motivo e ficam no histórico.
- Log de auditoria em tudo, com uma aba "Histórico" em clientes, motos e contratos.
- Rotina diária às 06h (Fortaleza) via pg_cron: vencimentos, inadimplência e alertas (vence hoje/amanhã, vencidas, CNH, documentos das motos, contratos terminando, revisões por km/data, garantias vencendo, moto parada há mais de X dias, OS agendada para hoje). Às 06h30 sai o e-mail de resumo.
- OS: ao abrir, a moto vai para **Em manutenção**; ao fechar, volta ao status anterior (Alugada, se estiver em contrato). O custo vira conta a pagar ligada à moto; se for avaria do cliente, também vira cobrança no contrato e ocorrência na ficha.
- Renegociação (gerente) cancela as parcelas futuras sem pagamento e gera o novo cronograma; suspensão pausa as parcelas futuras e a reativação as devolve a partir da nova data; troca de moto mantém as cobranças. Cada ação gera um **aditivo** numerado, com PDF a partir do modelo.
- Contrato só é encerrado depois de conferir o patrimônio emprestado (devolvido ou não devolvido).

---

## Fase 1 — o que foi feito

- [x] Intro animada "A Chegada VIP"
- [x] Cadeado no rodapé, login, recuperação de senha, bloqueio por tentativas, expiração por inatividade, 2FA opcional, perfis com RLS
- [x] Dashboard: ocupação, motos por status, receita do mês (prevista × recebida), inadimplência, contratos ativos/novos, gráfico de 6 meses, vencendo hoje/vencidas com WhatsApp, documentos vencendo, contratos terminando, atalhos
- [x] Clientes: cadastro completo (CPF validado, CNH categoria A, CEP automático, aplicativos), consentimento LGPD, CPF mascarado nas listas, documentos, ocorrências, financeiro, histórico, bloqueio com motivo e leads do site com funil
- [x] Frota: cadastro completo (placa Mercosul/antiga, RENAVAM, chassi), fotos em WebP, documentos com validade, contratos, rentabilidade, QR Code imprimível, arquivamento
- [x] Contratos: assistente em 5 passos com prévia do cronograma, aprovação, PDF a partir do modelo (CT-AAAA-NNNN), versões com "Marcar como assinado", vistorias de entrega e devolução com fotos e assinatura na tela, liberação, cobranças, pagamentos com recibo em PDF e envio pelo WhatsApp, 2ª via, estorno, encerramento com desconto de avarias na caução, rescisão, quitação antecipada, termos de entrega, devolução e quitação
- [x] Financeiro: contas a receber (com régua de inadimplência e lançamentos avulsos), contas a pagar (recorrência mensal, moto como centro de custo), caixa do dia (abertura, entradas/saídas por forma, fechamento com conferência)
- [x] Site: textos e banner (imagem ou vídeo), contatos, horários, SEO, intro liga/desliga, galeria de fotos e vídeos (arrastar e soltar, ordenar, legenda, ativar), vitrine sincronizada com a frota, **Pré-visualizar** e **Publicar**
- [x] Cobrança no WhatsApp em 1 clique, com mensagens editáveis
- [x] Busca global (Ctrl+K), central de notificações, tabelas com busca, filtros, ordenação, paginação no servidor e exportação para Excel e PDF
- [x] Tutorial guiado no primeiro acesso de cada usuário (passo a passo por todo o painel, respeitando o perfil; registrado em `profiles.tutorial_visto_em`) e botão de dicas (lâmpada) com dicas de uso por tela e "Rever o tutorial"
- [x] Configurações: empresa, regras financeiras, mensagens, modelos de documento, categorias, usuários, permissões, minha conta (senha e 2FA), auditoria geral e exportação completa dos dados

## Fase 2 — o que foi feito

- [x] **Revisões & Manutenção:** plano preventivo por modelo (km e/ou dias, o que vencer primeiro, com aviso antes), histórico de km (manual, check-in, oficina, vistoria), previsão por moto com agendamento pelo WhatsApp, OS com tipo, km, defeito, serviços, peças, mão de obra, oficina/mecânico, fotos antes/depois, agendamento, PDF, custo da empresa ou do cliente, indicadores (custo por moto e por km, tempo médio parada, motos com mais ocorrências)
- [x] **Ficha da moto:** abas Revisões/OS e Multas e sinistros (multa ligada automaticamente a quem estava com a moto no dia, repasse ao cliente e lançamento em contas a pagar)
- [x] **Garantias:** recebidas (fornecedor, NF anexada, prazo em dias/km, a partir da OS) e concedidas (cliente, cobertura, termo de garantia em PDF), acionamento com resultado, painel com ativas, vencendo em 30 dias e acionadas
- [x] **Patrimônio:** nº PT-NNNN com etiqueta QR Code, categoria, foto, NF, valor, local/responsável, estado, entrega ao cliente no contrato e conferência na devolução, transferência, baixa, movimentações com histórico e depreciação linear
- [x] **Contratos:** renegociar (aditivo), trocar a moto (definitiva ou reserva), suspender e reativar, atualizar km, comparativo de fotos entrega × devolução
- [x] **Relatórios** (período + PDF com logo + Excel): faturamento, inadimplência (aging por cliente), ocupação, rentabilidade e retorno por moto, custos de manutenção, contratos, clientes, patrimônio e depreciação, DRE
- [x] **Financeiro:** fluxo de caixa realizado + projetado (30/60/90 dias) e DRE simplificada mensal
- [x] **Dashboard:** revisões próximas, OS em andamento, garantias vencendo, ocupação dos últimos 6 meses, ranking de rentabilidade, atalho "Abrir OS"
- [x] **Configurações:** planos de manutenção, categorias de patrimônio (vida útil), alertas (dias de aviso), e-mail diário (liga/desliga geral e por pessoa, envio de teste), mensagem de revisão com `{{revisao.item}}` e `{{revisao.data}}`
- [x] **E-mail diário de resumo** para gerentes e administradores (Resend), disparado pelo próprio banco
- [x] Busca global também por nº de OS e de patrimônio

## Fase 3 — o que foi feito

- [x] **Pix e boleto com baixa automática (Asaas):** botão "Pix/boleto" em cada parcela (QR Code, copia e cola, linha digitável, boleto em PDF e página de pagamento, envio pelo WhatsApp), multa e juros iguais aos do painel, geração automática X dias antes do vencimento, baixa pelo webhook com recibo e caixa, conferência a cada 15 min (pagamento cujo aviso se perdeu) e cancelamento do Pix quando a parcela é paga no balcão
- [x] **WhatsApp API oficial (Meta):** envio pelo painel e lembretes automáticos às 09h (X dias antes, no dia e 1/3/7 dias depois, configurável), com o link de pagamento; status enviada/entregue/lida pelo webhook; nunca repete a mesma mensagem no mesmo dia
- [x] **Assinatura digital (ZapSign):** "Assinar digitalmente" em cada versão do contrato ou aditivo, link para o cliente (e para a VIP LOC, se quiser); o PDF assinado volta sozinho e a versão fica assinada
- [x] **Rastreadores (Traccar):** posição a cada 10 min, localização na ficha da moto, mapa da frota, km automático (revisões por km), alertas de moto alugada parada e de moto fora da área permitida
- [x] **Relatório mensal automático:** no dia 1, PDF do mês anterior (resumo, DRE, faturamento, contratos, clientes, frota, manutenção e inadimplência) enviado aos administradores e guardado em Relatórios → Relatórios mensais (dá para gerar de qualquer mês)
- [x] **Configurações → Integrações:** liga/desliga e opções de cada integração, quais chaves faltam (sem mostrar valores), teste de conexão, URLs dos webhooks e registro das últimas execuções
- [x] Segurança: chaves só no servidor; webhooks conferidos por token ou assinatura; rotinas só com a senha do agendador; ações do painel conferem o perfil

### Observações
- O bloqueio após 5 tentativas é feito pelo painel. Quem chamar a API de login do Supabase diretamente esbarra no limite por IP do Supabase (passo 1.6), e não no bloqueio do painel.
- As regras financeiras vêm zeradas e os modelos de contrato, aditivo e termo de garantia vêm com cláusulas a definir: isso é proposital, para não presumir condições que a VIP LOC não definiu.
- Os intervalos dos planos de manutenção (ex.: óleo a cada 1.500 km) são exemplos: ajuste ao manual de cada modelo em Configurações.
- A DRE é por regime de caixa (data do pagamento). Caução recebida e devolvida fica fora do resultado. Lançamentos manuais do caixa só entram se tiverem categoria.
- Provedores escolhidos: Asaas, WhatsApp Cloud API (Meta), ZapSign e Traccar. Cada um fica num arquivo próprio em `supabase/functions/integracoes/` (`asaas.ts`, `whatsapp.ts`, `zapsign.ts`, `traccar.ts`): trocar por Mercado Pago/Efí ou Clicksign/Autentique é reescrever só aquele arquivo.
- As integrações foram testadas contra um simulador que imita as APIs. Antes de ligar em produção, faça um teste real com cada conta (o Asaas tem sandbox: `ASAAS_URL=https://api-sandbox.asaas.com/v3`).
- A rentabilidade por moto soma os pagamentos dos contratos da moto atual do contrato: depois de uma troca de moto, a receita passa a contar para a moto nova.
