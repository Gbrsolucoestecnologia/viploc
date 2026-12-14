// Envia um lead para o painel (Clientes → Leads). Silencioso: se falhar, o
// atendimento pelo WhatsApp continua normalmente.
const URL_SB = import.meta.env.VITE_SUPABASE_URL as string | undefined
const CHAVE = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

type Lead = { nome?: string; telefone?: string; email?: string; interesse?: 'alugar' | 'comprar' | 'trocar' | 'financiar' | 'outro'; origem: string; mensagem?: string }

export function registrarLead(l: Lead) {
  if (!URL_SB || !CHAVE) return
  fetch(`${URL_SB}/rest/v1/rpc/registrar_lead`, {
    method: 'POST',
    keepalive: true,
    headers: { apikey: CHAVE, Authorization: `Bearer ${CHAVE}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      p_nome: l.nome ?? '', p_telefone: l.telefone ?? '', p_email: l.email ?? '', p_interesse: l.interesse ?? 'alugar',
      p_origem: l.origem, p_mensagem: (l.mensagem ?? '').slice(0, 1800),
    }),
  }).catch(() => {})
}

// Clique no WhatsApp do site: um lead por sessão (sem dados pessoais).
export function cliqueWhatsApp(origem: string) {
  try {
    if (sessionStorage.getItem('viploc-lead-whats')) return
    sessionStorage.setItem('viploc-lead-whats', '1')
  } catch {
    /* sem storage: registra mesmo assim */
  }
  registrarLead({ nome: 'Visitante do site', origem: `whatsapp:${origem}`, mensagem: 'Clicou para falar no WhatsApp.' })
}

// Atendente virtual: ao fim do pré-atendimento, cria o pré-cadastro do
// cliente no painel (Clientes) e avisa a equipe para finalizar.
export function cadastrarPeloChat(d: { nome: string; cpf: string; telefone: string; interesse: string; resumo: string }) {
  if (!URL_SB || !CHAVE) return
  fetch(`${URL_SB}/rest/v1/rpc/chat_cadastrar`, {
    method: 'POST',
    keepalive: true,
    headers: { apikey: CHAVE, Authorization: `Bearer ${CHAVE}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_nome: d.nome, p_cpf: d.cpf, p_telefone: d.telefone, p_interesse: d.interesse, p_resumo: d.resumo.slice(0, 1800) }),
  }).catch(() => {})
}
