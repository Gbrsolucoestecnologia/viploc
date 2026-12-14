import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { mensagemErro } from '../lib/erros'
import { data, dataHora, soDigitos, telefone } from '../lib/formato'
import { supabase } from '../lib/supabase'
import { INTERESSE, STATUS_CLIENTE, STATUS_LEAD } from '../lib/tipos'
import { linkWhatsApp } from '../lib/whatsapp'
import { Abas, Cabecalho, Selo, SeloStatus, useAviso } from '../ui/base'
import { WhatsIcone } from '../ui/icones'
import { aplicarConsulta, Tabela, type Consulta } from '../ui/Tabela'
import { ClienteForm, type Cliente } from './ClienteForm'

type Lead = { id: string; nome: string; telefone: string; email: string; interesse: string; origem: string; mensagem: string; status: string; criado_em: string }

const limpar = (s: string) => s.replace(/[,()%*]/g, ' ').trim()

export default function Clientes() {
  const { pode } = useAuth()
  const avisar = useAviso()
  const ir = useNavigate()
  const [params, setParams] = useSearchParams()
  const [aba, setAba] = useState<'clientes' | 'leads'>(params.get('aba') === 'leads' ? 'leads' : 'clientes')
  const [status, setStatus] = useState(params.get('pendente') === '1' ? 'pendente' : '')
  const [statusLead, setStatusLead] = useState('abertos')
  const [novo, setNovo] = useState(params.get('novo') === '1')
  const [versao, setVersao] = useState(0)

  async function buscarClientes(c: Consulta) {
    let q = supabase.from('clientes').select('id,nome,cpf_mascarado,telefone,email,status,cnh_validade,aplicativos,criado_em,cadastro_pendente,origem', { count: 'exact' }).is('excluido_em', null)
    if (status === 'pendente') q = q.eq('cadastro_pendente', true)
    else if (status) q = q.eq('status', status)
    if (c.busca) {
      const b = limpar(c.busca)
      const d = soDigitos(b)
      q = q.or([`nome.ilike.%${b}%`, d.length >= 3 ? `cpf.like.%${d}%` : '', d.length >= 3 ? `telefone.like.%${d}%` : '', `email.ilike.%${b}%`].filter(Boolean).join(','))
    }
    const { data: linhas, count, error } = await aplicarConsulta(q, c, { coluna: 'nome', asc: true })
    if (error) throw error
    return { linhas: linhas as Cliente[], total: count ?? 0 }
  }

  async function buscarLeads(c: Consulta) {
    let q = supabase.from('leads').select('*', { count: 'exact' }).is('excluido_em', null)
    if (statusLead === 'abertos') q = q.in('status', ['novo', 'em_contato', 'proposta'])
    else if (statusLead) q = q.eq('status', statusLead)
    if (c.busca) {
      const b = limpar(c.busca)
      q = q.or(`nome.ilike.%${b}%,telefone.like.%${soDigitos(b) || b}%`)
    }
    const { data: linhas, count, error } = await aplicarConsulta(q, c, { coluna: 'criado_em', asc: false })
    if (error) throw error
    return { linhas: linhas as Lead[], total: count ?? 0 }
  }

  async function mudarLead(l: Lead, s: string) {
    const { error } = await supabase.from('leads').update({ status: s }).eq('id', l.id)
    if (error) return avisar('erro', mensagemErro(error))
    setVersao((v) => v + 1)
  }

  return (
    <>
      <Cabecalho
        titulo="Clientes"
        sub="Cadastro, situação e leads que chegam pelo site."
        acoes={pode('clientes', 'criar') && <button type="button" className="botao-ouro" onClick={() => setNovo(true)}><Plus size={16} /> Novo cliente</button>}
      />
      <Abas abas={[['clientes', 'Clientes'], ['leads', 'Leads do site']]} ativa={aba} onChange={(a) => { setAba(a); setParams(a === 'leads' ? { aba: 'leads' } : {}) }} />
      <div className="mt-4">
        {aba === 'clientes' ? (
          <Tabela<Cliente>
            buscar={buscarClientes}
            dependencias={[status, versao]}
            chaveLinha={(l) => l.id}
            onLinha={(l) => ir(`/admin/clientes/${l.id}`)}
            placeholderBusca="Nome, CPF, telefone ou e-mail"
            filtros={
              <select aria-label="Filtrar por situação" className="campo w-auto" value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="">Todas as situações</option>
                <option value="pendente">Cadastro a finalizar (chat do site)</option>
                {Object.entries(STATUS_CLIENTE).map(([k, [r]]) => <option key={k} value={k}>{r}</option>)}
              </select>
            }
            colunas={[
              { chave: 'nome', titulo: 'Nome', ordenar: 'nome', mobile: 'titulo', render: (l) => <span className="flex flex-wrap items-center gap-2"><span className="font-semibold">{l.nome}</span>{l.cadastro_pendente && <Selo tom="alerta">Finalizar cadastro</Selo>}</span> },
              { chave: 'cpf', titulo: 'CPF', render: (l) => <span className="tabular-nums text-cinza">{l.cpf_mascarado}</span>, mobile: 'sub' },
              { chave: 'tel', titulo: 'Telefone', render: (l) => telefone(l.telefone) },
              { chave: 'apps', titulo: 'Aplicativos', render: (l) => <span className="text-cinza">{l.aplicativos.join(', ') || '—'}</span> },
              { chave: 'cnh', titulo: 'CNH vence', ordenar: 'cnh_validade', render: (l) => data(l.cnh_validade) },
              { chave: 'status', titulo: 'Situação', ordenar: 'status', mobile: 'meta', render: (l) => <SeloStatus mapa={STATUS_CLIENTE} valor={l.status} /> },
            ]}
            exportar={{
              nome: 'clientes',
              colunas: [['Nome', (l) => l.nome], ['CPF', (l) => l.cpf_mascarado], ['Telefone', (l) => telefone(l.telefone)], ['E-mail', (l) => l.email],
                ['Situação', (l) => STATUS_CLIENTE[l.status]?.[0]], ['CNH vence', (l) => data(l.cnh_validade)], ['Cadastro', (l) => data(l.criado_em)]],
            }}
            vazio={{ titulo: 'Nenhum cliente encontrado' }}
          />
        ) : (
          <Tabela<Lead>
            buscar={buscarLeads}
            dependencias={[statusLead, versao]}
            chaveLinha={(l) => l.id}
            placeholderBusca="Nome ou telefone"
            filtros={
              <select aria-label="Filtrar leads" className="campo w-auto" value={statusLead} onChange={(e) => setStatusLead(e.target.value)}>
                <option value="abertos">Em aberto</option>
                <option value="">Todos</option>
                {Object.entries(STATUS_LEAD).map(([k, [r]]) => <option key={k} value={k}>{r}</option>)}
              </select>
            }
            colunas={[
              { chave: 'nome', titulo: 'Nome', mobile: 'titulo', render: (l) => <span className="font-semibold">{l.nome || 'Sem nome'}</span> },
              { chave: 'int', titulo: 'Interesse', mobile: 'sub', render: (l) => `${INTERESSE[l.interesse] ?? l.interesse} · ${l.origem}` },
              { chave: 'msg', titulo: 'Mensagem', render: (l) => <span className="line-clamp-2 max-w-xs text-cinza">{l.mensagem || '—'}</span> },
              { chave: 'data', titulo: 'Chegou em', ordenar: 'criado_em', render: (l) => dataHora(l.criado_em) },
              {
                chave: 'status', titulo: 'Funil', mobile: 'meta',
                render: (l) =>
                  pode('clientes', 'editar') ? (
                    <select aria-label="Etapa do funil" className="campo min-h-9 w-auto py-1 text-[13px]" value={l.status} onClick={(e) => e.stopPropagation()} onChange={(e) => mudarLead(l, e.target.value)}>
                      {Object.entries(STATUS_LEAD).map(([k, [r]]) => <option key={k} value={k}>{r}</option>)}
                    </select>
                  ) : <SeloStatus mapa={STATUS_LEAD} valor={l.status} />,
              },
              {
                chave: 'acao', titulo: '', render: (l) => l.telefone ? (
                  <a href={linkWhatsApp(l.telefone, `Olá, ${l.nome.split(' ')[0] || ''}! Aqui é da VIP LOC. Vi seu contato pelo site.`)} target="_blank" rel="noopener" onClick={(e) => e.stopPropagation()} className="inline-flex size-10 items-center justify-center rounded-xl bg-[#25d366]/15 text-[#25d366]" aria-label="Chamar no WhatsApp">
                    <WhatsIcone />
                  </a>
                ) : null,
              },
            ]}
            exportar={{ nome: 'leads', colunas: [['Nome', (l) => l.nome], ['Telefone', (l) => telefone(l.telefone)], ['Interesse', (l) => INTERESSE[l.interesse]], ['Origem', (l) => l.origem], ['Etapa', (l) => STATUS_LEAD[l.status]?.[0]], ['Data', (l) => dataHora(l.criado_em)], ['Mensagem', (l) => l.mensagem]] }}
            vazio={{ titulo: 'Nenhum lead', texto: 'Os formulários e cliques no WhatsApp do site aparecem aqui.' }}
          />
        )}
      </div>
      {novo && (
        <ClienteForm
          aberto
          onFechar={() => { setNovo(false); setParams({}) }}
          onSalvo={(id) => ir(`/admin/clientes/${id}`)}
        />
      )}
    </>
  )
}
