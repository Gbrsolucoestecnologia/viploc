export type Plano = {
  nome: string
  descricao: string
  preco: string
  periodo: string
  itens: string[]
  destaque?: boolean
}

export const planos: Plano[] = [
  {
    nome: 'Semanal',
    descricao: 'Pra quem quer começar já.',
    preco: 'R$ [VALOR]',
    periodo: '/semana',
    itens: ['Moto rastreada', 'Manutenção preventiva', 'Suporte pelo WhatsApp'],
  },
  {
    nome: 'Mensal',
    descricao: 'Pra quem roda todo dia.',
    preco: 'R$ [VALOR]',
    periodo: '/mês',
    itens: ['Tudo do plano semanal', 'Menor valor por semana', 'Prioridade no atendimento', '[Benefício extra]'],
    destaque: true,
  },
  {
    nome: 'Quinzenal',
    descricao: 'Meio-termo pra testar a rotina.',
    preco: 'R$ [VALOR]',
    periodo: '/15 dias',
    itens: ['Moto rastreada', 'Manutenção preventiva', 'Suporte pelo WhatsApp'],
  },
]
