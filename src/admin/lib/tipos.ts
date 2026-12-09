// Rótulos e cores dos status usados no painel.
export type Tom = 'ok' | 'alerta' | 'erro' | 'info' | 'ouro' | 'neutro'

export const PERFIS: Record<string, string> = {
  administrador: 'Administrador',
  gerente: 'Gerente',
  atendimento: 'Atendimento/Financeiro',
  mecanico: 'Mecânico/Oficina',
}

export const STATUS_CLIENTE: Record<string, [string, Tom]> = {
  lead: ['Lead', 'info'],
  ativo: ['Ativo', 'ok'],
  inadimplente: ['Inadimplente', 'erro'],
  encerrado: ['Encerrado', 'neutro'],
  bloqueado: ['Bloqueado', 'erro'],
}
export const STATUS_LEAD: Record<string, [string, Tom]> = {
  novo: ['Novo', 'info'],
  em_contato: ['Em contato', 'alerta'],
  proposta: ['Proposta', 'ouro'],
  fechado: ['Fechado', 'ok'],
  perdido: ['Perdido', 'neutro'],
}
export const INTERESSE: Record<string, string> = {
  alugar: 'Alugar', comprar: 'Comprar', trocar: 'Trocar', financiar: 'Financiar', outro: 'Outro',
}
export const STATUS_MOTO: Record<string, [string, Tom]> = {
  disponivel: ['Disponível', 'ok'],
  reservada: ['Reservada', 'info'],
  alugada: ['Alugada', 'ouro'],
  manutencao: ['Em manutenção', 'alerta'],
  parada: ['Parada', 'erro'],
  a_venda: ['À venda', 'info'],
  vendida: ['Vendida', 'neutro'],
}
export const FINALIDADE: Record<string, string> = {
  locacao: 'Locação', venda: 'Venda', locacao_compra: 'Locação com opção de compra',
}
export const MODALIDADE: Record<string, string> = {
  locacao_semanal: 'Locação semanal',
  locacao_mensal: 'Locação mensal',
  locacao_compra: 'Locação com opção de compra',
  venda_parcelada: 'Venda parcelada direta',
}
export const STATUS_CONTRATO: Record<string, [string, Tom]> = {
  rascunho: ['Rascunho', 'neutro'],
  aguardando_aprovacao: ['Aguardando aprovação', 'alerta'],
  aprovado: ['Aprovado', 'info'],
  aguardando_assinatura: ['Aguardando assinatura', 'alerta'],
  ativo: ['Ativo', 'ok'],
  suspenso: ['Suspenso', 'alerta'],
  encerrado: ['Encerrado', 'neutro'],
  quitado: ['Quitado', 'ouro'],
  rescindido: ['Rescindido', 'erro'],
}
export const PERIODICIDADE: Record<string, string> = { semanal: 'Semanal', quinzenal: 'Quinzenal', mensal: 'Mensal' }
export const STATUS_COBRANCA: Record<string, [string, Tom]> = {
  pendente: ['Pendente', 'alerta'],
  vencida: ['Vencida', 'erro'],
  parcial: ['Parcial', 'info'],
  paga: ['Paga', 'ok'],
  cancelada: ['Cancelada', 'neutro'],
}
export const FORMA_PAGAMENTO: Record<string, string> = {
  pix: 'Pix', dinheiro: 'Dinheiro', cartao_credito: 'Cartão de crédito', cartao_debito: 'Cartão de débito',
  transferencia: 'Transferência', boleto: 'Boleto',
}
export const DOC_CLIENTE: Record<string, string> = {
  cnh: 'CNH', comprovante_residencia: 'Comprovante de residência', selfie_documento: 'Selfie com documento', outro: 'Outro',
}
export const DOC_MOTO: Record<string, string> = {
  crlv: 'CRLV', licenciamento: 'Licenciamento', ipva: 'IPVA', seguro: 'Seguro', nota_fiscal: 'Nota fiscal', outro: 'Outro',
}
export const POSICOES_FOTO: [string, string][] = [
  ['frente', 'Frente'], ['traseira', 'Traseira'], ['lateral_esquerda', 'Lateral esquerda'],
  ['lateral_direita', 'Lateral direita'], ['painel', 'Painel'],
]
export const CHECKLIST: [string, string][] = [
  ['freios', 'Freios'], ['luzes', 'Luzes'], ['retrovisores', 'Retrovisores'],
  ['buzina', 'Buzina'], ['corrente', 'Corrente/relação'], ['bateria', 'Bateria'], ['documento', 'Documento (CRLV)'],
]
export const ESTADO_PNEU: Record<string, string> = { bom: 'Bom', regular: 'Regular', ruim: 'Ruim', trocar: 'Trocar' }
export const COMBUSTIVEL: Record<string, string> = { reserva: 'Reserva', '1/4': '1/4', '1/2': '1/2', '3/4': '3/4', cheio: 'Cheio' }
export const ANEXO_VISTORIA: Record<string, string> = { foto: 'Foto', termo_presencial: 'Termo presencial assinado', orcamento: 'Orçamento / laudo', outro: 'Outro' }
export const ACESSORIOS: [string, string][] = [
  ['capacete', 'Capacete'], ['bau', 'Baú'], ['chave_reserva', 'Chave reserva'], ['suporte_celular', 'Suporte de celular'],
]
export const APLICATIVOS = ['Uber', '99', 'iFood', 'Rappi', 'Loggi', 'Lalamove', 'inDrive', 'Outro']

// ---------- Fase 2 ----------
export const OS_TIPO: Record<string, string> = { preventiva: 'Preventiva', corretiva: 'Corretiva', sinistro: 'Sinistro' }
export const OS_STATUS: Record<string, [string, Tom]> = {
  agendada: ['Agendada', 'info'],
  aberta: ['Em andamento', 'alerta'],
  concluida: ['Concluída', 'ok'],
  cancelada: ['Cancelada', 'neutro'],
}
export const SITUACAO_REVISAO: Record<string, [string, Tom]> = {
  vencida: ['Vencida', 'erro'],
  proxima: ['Próxima', 'alerta'],
  ok: ['Em dia', 'ok'],
}
export const SITUACAO_GARANTIA: Record<string, [string, Tom]> = {
  ativa: ['Ativa', 'ok'],
  vencendo: ['Vence em 30 dias', 'alerta'],
  acionada: ['Acionada', 'info'],
  vencida: ['Vencida', 'neutro'],
  encerrada: ['Encerrada', 'neutro'],
  cancelada: ['Cancelada', 'neutro'],
}
export const STATUS_ACIONAMENTO: Record<string, [string, Tom]> = {
  em_analise: ['Em análise', 'alerta'],
  aprovado: ['Aprovado', 'info'],
  negado: ['Negado', 'erro'],
  resolvido: ['Resolvido', 'ok'],
}
export const COBERTURAS = ['Motor', 'Câmbio', 'Embreagem', 'Sistema elétrico', 'Suspensão', 'Freios']
export const ESTADO_PATRIMONIO: Record<string, [string, Tom]> = {
  novo: ['Novo', 'ok'],
  bom: ['Bom', 'ok'],
  regular: ['Regular', 'alerta'],
  danificado: ['Danificado', 'erro'],
  baixado: ['Baixado', 'neutro'],
}
export const MOV_PATRIMONIO: Record<string, string> = {
  cadastro: 'Cadastro', emprestimo: 'Entregue ao cliente', devolucao: 'Devolvido', transferencia: 'Transferência',
  estado: 'Mudança de estado', baixa: 'Baixa', nao_devolvido: 'Não devolvido',
}
export const STATUS_MULTA: Record<string, [string, Tom]> = {
  pendente: ['Pendente', 'alerta'],
  repassada: ['Repassada ao cliente', 'info'],
  paga: ['Em contas a pagar', 'ok'],
  cancelada: ['Cancelada', 'neutro'],
}
export const TIPO_ADITIVO: Record<string, string> = {
  renegociacao: 'Renegociação', troca_moto: 'Troca de moto', suspensao: 'Suspensão', reativacao: 'Reativação',
}
