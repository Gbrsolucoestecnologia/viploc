# VIP LOC — Site + Sistema de Gestão Integrada

Site público da **VIPLOC Motos** (viplocmotos.com.br) e painel administrativo em `/admin`.

React + Vite + TypeScript + Tailwind CSS v4 + Framer Motion · Supabase (Postgres, Auth, Storage, Edge Functions, pg_cron) · deploy na Vercel.

- **Site público** (`src/App.tsx`, `src/components/`): intro "A Chegada VIP", frota, planos, solicitação de locação, contato. Funciona mesmo sem Supabase (usa os dados fixos de `src/config.ts` e `src/data/`).
- **Painel** (`src/admin/`): carregado só em `/admin` (código separado, não pesa no site).
- **Banco** (`supabase/migrations/`): tabelas, regras de acesso (RLS), regras de negócio e rotina diária.
- **Função do servidor** (`supabase/functions/admin-usuarios/`): criação e gestão de usuários do painel.

---

## Variáveis de ambiente

| Variável | Onde | Para quê |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Vercel e `.env.local` | URL do projeto Supabase (Project Settings → API) |
| `VITE_SUPABASE_ANON_KEY` | Vercel e `.env.local` | Chave anon/publishable (pública por definição; a proteção vem do RLS) |

A chave **service_role/secret nunca vai para o site**: ela só existe dentro da Edge Function, onde o Supabase a injeta sozinho (`SUPABASE_SERVICE_ROLE_KEY`). Veja `.env.example`.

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
   ```
   Sem CLI: cole cada arquivo de `supabase/migrations/` (em ordem) no **SQL Editor**. Nesse caso, publique a função `admin-usuarios` pelo painel Edge Functions.
3. **Authentication → Sign In / Providers**: desligue **Allow new users to sign up** (não existe cadastro público).
4. **Authentication → URL Configuration**: Site URL `https://viplocmotos.com.br` e, em Redirect URLs, `https://viplocmotos.com.br/admin/redefinir-senha`.
5. **Authentication → Multi-Factor**: ative **TOTP** (2FA opcional por usuário).
6. **Authentication → Rate Limits**: mantenha baixo o limite de logins por IP (ex.: 15 a cada 5 min). Ele complementa o bloqueio após 5 erros que o painel faz.
7. **Authentication → SMTP**: configure um SMTP próprio (ex.: Resend) para o e-mail de "Esqueci minha senha" sair com o nome da VIP LOC.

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

### 4. Primeiros ajustes no painel
- **Configurações → Empresa**: CNPJ, e-mail, telefones (aparecem nos PDFs).
- **Configurações → Regras financeiras**: multa, juros ao dia, tolerância, dias para inadimplência, caução padrão e **chave Pix**. Vêm zeradas: nada é cobrado até a VIP LOC definir.
- **Configurações → Modelos de documento**: os contratos e termos vêm com uma **estrutura base** (partes, objeto, condições preenchidas automaticamente). As cláusulas marcadas com `[a definir…]` precisam ser revisadas pela VIP LOC e pela assessoria jurídica antes do uso.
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

Para usar a Edge Function localmente: `npx supabase functions serve`.

### Testes
```bash
# Banco: perfis/RLS, contrato completo, multa e juros, caixa, estorno, crédito para compra,
# quitação, concorrência na última moto, inadimplência, vitrine, leads, storage e auditoria.
set -a; eval "$(npx supabase status -o env)"; set +a
node supabase/tests/fluxo.test.mjs

# Interface (Playwright): fluxo completo do contrato pelo painel + site e leads.
node tests/painel.e2e.cjs
```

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
| Mecânico/Oficina | Frota só leitura; revisões, OS e garantias (Fase 2) |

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
- Rotina diária às 06h (Fortaleza) via pg_cron: vencimentos, inadimplência e alertas (vence hoje/amanhã, vencidas, CNH, documentos das motos, contratos terminando).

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
- [x] Configurações: empresa, regras financeiras, mensagens, modelos de documento, categorias, usuários, permissões, minha conta (senha e 2FA), auditoria geral e exportação completa dos dados

## Próximas fases

**Fase 2:** Revisões & Manutenção com OS · Garantias · Patrimônio · Relatórios com exportação e DRE · fluxo de caixa projetado · e-mail diário de resumo · renegociação com aditivo, troca de moto e suspensão de contrato · comparativo de fotos entrega × devolução. (No menu, esses módulos já aparecem com a lista do que vem.)

**Fase 3:** Traccar (GPS/km automático) · gateway Pix/boleto com baixa automática · WhatsApp API oficial · assinatura digital · relatório mensal automático por e-mail.

### Observações
- O bloqueio após 5 tentativas é feito pelo painel. Quem chamar a API de login do Supabase diretamente esbarra no limite por IP do Supabase (passo 1.6), e não no bloqueio do painel.
- As regras financeiras vêm zeradas e os modelos de contrato vêm com cláusulas a definir: isso é proposital, para não presumir condições que a VIP LOC não definiu.
