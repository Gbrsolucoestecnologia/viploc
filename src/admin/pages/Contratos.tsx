import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { brl, data, placa } from '../lib/formato'
import { supabase } from '../lib/supabase'
import { MODALIDADE, PERIODICIDADE, STATUS_CONTRATO } from '../lib/tipos'
import { Cabecalho, SeloStatus } from '../ui/base'
import { aplicarConsulta, Tabela, type Consulta } from '../ui/Tabela'

type Linha = {
  id: string; numero: string; status: string; modalidade: string; valor_periodo: number; periodicidade: string; num_periodos: number; data_inicio: string; criado_em: string
  cliente: { nome: string }; moto: { placa: string; modelo: string }
}

export default function Contratos() {
  const { pode } = useAuth()
  const ir = useNavigate()
  const [status, setStatus] = useState('andamento')

  async function buscar(c: Consulta) {
    let q = supabase.from('contratos').select('id,numero,status,modalidade,valor_periodo,periodicidade,num_periodos,data_inicio,criado_em,cliente:clientes!inner(nome),moto:motos!inner(placa,modelo)', { count: 'exact' }).is('excluido_em', null)
    if (status === 'andamento') q = q.in('status', ['rascunho', 'aguardando_aprovacao', 'aprovado', 'aguardando_assinatura', 'ativo'])
    else if (status) q = q.eq('status', status)
    if (c.busca) {
      const b = c.busca.replace(/[,()%*]/g, ' ').trim()
      const p = b.toUpperCase().replace(/[^A-Z0-9]/g, '')
      // Busca por número; cliente e placa usam filtros nos relacionamentos.
      if (/^CT|^\d/i.test(b)) q = q.ilike('numero', `%${b}%`)
      else if (/^[A-Z]{3}\d/.test(p)) q = q.ilike('moto.placa', `%${p}%`)
      else q = q.ilike('cliente.nome', `%${b}%`)
    }
    const { data: linhas, count, error } = await aplicarConsulta(q, c, { coluna: 'criado_em', asc: false })
    if (error) throw error
    return { linhas: linhas as unknown as Linha[], total: count ?? 0 }
  }

  return (
    <>
      <Cabecalho
        titulo="Contratos"
        sub="Do rascunho à quitação, com cobranças, pagamentos e documentos."
        acoes={pode('contratos', 'criar') && <button type="button" className="botao-ouro" onClick={() => ir('/admin/contratos/novo')}><Plus size={16} /> Novo contrato</button>}
      />
      <Tabela<Linha>
        buscar={buscar}
        dependencias={[status]}
        chaveLinha={(l) => l.id}
        onLinha={(l) => ir(`/admin/contratos/${l.id}`)}
        placeholderBusca="Nº do contrato (CT-…), placa ou nome do cliente"
        filtros={
          <select aria-label="Filtrar por situação" className="campo w-auto" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="andamento">Em andamento</option>
            <option value="">Todos</option>
            {Object.entries(STATUS_CONTRATO).map(([k, [r]]) => <option key={k} value={k}>{r}</option>)}
          </select>
        }
        colunas={[
          { chave: 'numero', titulo: 'Contrato', ordenar: 'numero', mobile: 'titulo', render: (l) => <span className="font-titulo font-bold">{l.numero}</span> },
          { chave: 'cliente', titulo: 'Cliente', mobile: 'sub', render: (l) => l.cliente.nome },
          { chave: 'moto', titulo: 'Moto', render: (l) => <span><span className="font-semibold">{placa(l.moto.placa)}</span> <span className="text-cinza">{l.moto.modelo}</span></span> },
          { chave: 'mod', titulo: 'Modalidade', render: (l) => <span className="text-cinza">{MODALIDADE[l.modalidade]}</span> },
          { chave: 'valor', titulo: 'Valor', ordenar: 'valor_periodo', render: (l) => <span className="tabular-nums">{brl(l.valor_periodo)} <span className="text-cinza-2">/{PERIODICIDADE[l.periodicidade].toLowerCase()}</span></span> },
          { chave: 'inicio', titulo: 'Início', ordenar: 'data_inicio', render: (l) => data(l.data_inicio) },
          { chave: 'status', titulo: 'Situação', ordenar: 'status', mobile: 'meta', render: (l) => <SeloStatus mapa={STATUS_CONTRATO} valor={l.status} /> },
        ]}
        exportar={{
          nome: 'contratos',
          colunas: [['Contrato', (l) => l.numero], ['Cliente', (l) => l.cliente.nome], ['Placa', (l) => placa(l.moto.placa)], ['Modalidade', (l) => MODALIDADE[l.modalidade]],
            ['Valor', (l) => l.valor_periodo], ['Periodicidade', (l) => PERIODICIDADE[l.periodicidade]], ['Períodos', (l) => l.num_periodos], ['Início', (l) => data(l.data_inicio)], ['Situação', (l) => STATUS_CONTRATO[l.status]?.[0]]],
        }}
        vazio={{ titulo: 'Nenhum contrato encontrado' }}
      />
    </>
  )
}
