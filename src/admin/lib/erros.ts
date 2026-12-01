// Traduz erros do Supabase/PostgreSQL para mensagens claras em português.
export function mensagemErro(e: unknown): string {
  const err = e as { message?: string; code?: string; details?: string } | null
  const msg = err?.message ?? (typeof e === 'string' ? e : '')
  const code = err?.code ?? ''
  if (!msg) return 'Algo deu errado. Tente de novo.'
  if (code === 'P0001') return msg // mensagens de regra de negócio já vêm em português
  if (code === '42501' || /row-level security|permission denied/i.test(msg)) return 'Seu perfil não tem permissão para esta ação.'
  if (code === '23505' || /duplicate key/i.test(msg)) {
    if (/cpf/i.test(msg)) return 'Já existe um cliente com este CPF.'
    if (/placa/i.test(msg)) return 'Já existe uma moto com esta placa.'
    if (/moto_em_andamento/i.test(msg)) return 'Esta moto já está em outro contrato em andamento.'
    return 'Este registro já existe.'
  }
  if (code === '23514' || /check constraint/i.test(msg)) {
    if (/cpf/i.test(msg)) return 'CPF inválido. Confira os números.'
    if (/placa/i.test(msg)) return 'Placa inválida. Use o padrão ABC1234 ou ABC1D23.'
    if (/telefone/i.test(msg)) return 'Telefone inválido. Use DDD + número.'
    if (/cnh_categoria/i.test(msg)) return 'A CNH precisa ter categoria A.'
    return 'Algum campo tem um valor inválido.'
  }
  if (/Failed to fetch|NetworkError|Load failed/i.test(msg)) return 'Sem conexão com o servidor. Verifique a internet.'
  if (/Invalid login credentials/i.test(msg)) return 'E-mail ou senha incorretos.'
  if (/JWT expired|invalid JWT/i.test(msg)) return 'Sua sessão expirou. Entre de novo.'
  if (/payload too large|exceeded the maximum allowed size/i.test(msg)) return 'Arquivo grande demais.'
  if (/mime type/i.test(msg)) return 'Tipo de arquivo não aceito.'
  return msg
}
