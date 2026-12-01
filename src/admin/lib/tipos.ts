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
  ['pneus', 'Pneus'], ['freios', 'Freios'], ['luzes', 'Luzes'], ['retrovisores', 'Retrovisores'],
  ['buzina', 'Buzina'], ['corrente', 'Corrente/relação'], ['bateria', 'Bateria'], ['documento', 'Documento (CRLV)'],
]
export const ACESSORIOS: [string, string][] = [
  ['capacete', 'Capacete'], ['bau', 'Baú'], ['chave_reserva', 'Chave reserva'], ['suporte_celular', 'Suporte de celular'],
]
export const APLICATIVOS = ['Uber', '99', 'iFood', 'Rappi', 'Loggi', 'Lalamove', 'inDrive', 'Outro']
