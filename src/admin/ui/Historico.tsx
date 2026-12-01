import { useEffect, useState } from 'react'
import { dataHora } from '../lib/formato'
import { supabase } from '../lib/supabase'
import { Carregando, Vazio } from './base'

type Evento = { id: number; tabela: string; acao: string; descricao: string; usuario_nome: string; criado_em: string; dados_antes: Record<string, unknown> | null; dados_depois: Record<string, unknown> | null }

const TABELAS: Record<string, string> = {
  clientes: 'Cadastro', cliente_documentos: 'Documento', cliente_ocorrencias: 'Ocorrência', motos: 'Cadastro', moto_documentos: 'Documento',
  contratos: 'Contrato', cobrancas: 'Cobrança', pagamentos: 'Pagamento', vistorias: 'Vistoria', contrato_versoes: 'Versão', contrato_documentos: 'Documento',
}
const IGNORAR = new Set(['atualizado_em', 'criado_em', 'cpf_mascarado'])

function resumo(e: Evento) {
  if (e.descricao) return e.descricao
  const t = TABELAS[e.tabela] ?? e.tabela
  if (e.acao === 'criou') return `${t} criado(a)`
  if (e.acao === 'editou' && e.dados_antes && e.dados_depois) {
    const campos = Object.keys(e.dados_depois).filter((k) => !IGNORAR.has(k) && JSON.stringify(e.dados_antes![k]) !== JSON.stringify(e.dados_depois![k]))
    if (!campos.length) return `${t} atualizado(a)`
    return `${t}: alterou ${campos.map((c) => c.replace(/_/g, ' ')).join(', ')}`
  }
  return `${t} ${e.acao}`
}

// Linha do tempo de auditoria (quem fez o quê e quando) de uma entidade.
export function Historico({ entidade, id }: { entidade: string; id: string }) {
  const [eventos, setEventos] = useState<Evento[] | null>(null)
  useEffect(() => {
    supabase.from('audit_log').select('*').eq('entidade', entidade).eq('entidade_id', id).order('criado_em', { ascending: false }).limit(200)
      .then(({ data }) => setEventos((data as Evento[]) ?? []))
  }, [entidade, id])
  if (!eventos) return <Carregando />
  if (!eventos.length) return <Vazio titulo="Sem histórico ainda" />
  return (
    <ol className="relative ml-2 border-l border-borda-2 pl-6">
      {eventos.map((e) => (
        <li key={e.id} className="relative pb-5 last:pb-0">
          <span className="absolute top-1.5 -left-[29px] size-2.5 rounded-full border-2 border-fundo bg-ouro" />
          <p className="text-[14px] font-medium">{resumo(e)}</p>
          <p className="text-[12px] text-cinza-2">{e.usuario_nome} · {dataHora(e.criado_em)}</p>
        </li>
      ))}
    </ol>
  )
}
