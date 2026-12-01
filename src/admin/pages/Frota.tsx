import { Map as MapaIcone, Plus } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { urlPublica } from '../lib/arquivos'
import { useAuth } from '../lib/auth'
import { placa } from '../lib/formato'
import { supabase } from '../lib/supabase'
import { FINALIDADE, STATUS_MOTO } from '../lib/tipos'
import { Cabecalho, SeloStatus } from '../ui/base'
import { aplicarConsulta, Tabela, type Consulta } from '../ui/Tabela'
import { MotoForm, type Moto } from './MotoForm'
import { MapaFrota } from './Rastreio'

export default function Frota() {
  const { pode } = useAuth()
  const ir = useNavigate()
  const [params, setParams] = useSearchParams()
  const [status, setStatus] = useState(params.get('status') ?? '')
  const [finalidade, setFinalidade] = useState('')
  const [novo, setNovo] = useState(params.get('novo') === '1')
  const [mapa, setMapa] = useState(false)

  async function buscar(c: Consulta) {
    let q = supabase.from('motos').select('*', { count: 'exact' }).is('excluido_em', null)
    if (status) q = q.eq('status', status)
    if (finalidade) q = q.eq('finalidade', finalidade)
    if (c.busca) {
      const b = c.busca.replace(/[,()%*]/g, ' ').trim()
      const p = b.toUpperCase().replace(/[^A-Z0-9]/g, '')
      q = q.or(`placa.ilike.%${p || b}%,modelo.ilike.%${b}%,marca.ilike.%${b}%,chassi.ilike.%${p || b}%,renavam.like.%${b}%`)
    }
    const { data, count, error } = await aplicarConsulta(q, c, { coluna: 'placa', asc: true })
    if (error) throw error
    return { linhas: data as Moto[], total: count ?? 0 }
  }

  return (
    <>
      <Cabecalho
        titulo="Frota"
        sub="Motos, documentos, vistorias e rentabilidade."
        acoes={<>
          <button type="button" className="botao-sec" onClick={() => setMapa(true)}><MapaIcone size={16} /> Mapa da frota</button>
          {pode('frota', 'criar') && <button type="button" className="botao-ouro" onClick={() => setNovo(true)}><Plus size={16} /> Nova moto</button>}
        </>}
      />
      <Tabela<Moto>
        buscar={buscar}
        dependencias={[status, finalidade]}
        chaveLinha={(l) => l.id}
        onLinha={(l) => ir(`/admin/frota/${l.id}`)}
        placeholderBusca="Placa, modelo, chassi ou RENAVAM"
        filtros={
          <>
            <select aria-label="Filtrar por status" className="campo w-auto" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">Todos os status</option>
              {Object.entries(STATUS_MOTO).map(([k, [r]]) => <option key={k} value={k}>{r}</option>)}
            </select>
            <select aria-label="Filtrar por finalidade" className="campo w-auto" value={finalidade} onChange={(e) => setFinalidade(e.target.value)}>
              <option value="">Todas as finalidades</option>
              {Object.entries(FINALIDADE).map(([k, r]) => <option key={k} value={k}>{r}</option>)}
            </select>
          </>
        }
        colunas={[
          {
            chave: 'placa', titulo: 'Moto', ordenar: 'placa', mobile: 'titulo',
            render: (l) => (
              <span className="flex items-center gap-3">
                <span className="size-11 shrink-0 overflow-hidden rounded-lg border border-borda bg-painel-2">
                  {l.fotos[0] && <img src={urlPublica(l.fotos[0])} alt="" loading="lazy" className="h-full w-full object-cover" />}
                </span>
                <span className="min-w-0">
                  <span className="block font-titulo font-bold tracking-wide">{placa(l.placa)}</span>
                  <span className="block truncate text-[13px] font-normal text-cinza">{l.marca} {l.modelo} {l.ano_modelo ?? ''} {l.cor}</span>
                </span>
              </span>
            ),
          },
          { chave: 'fin', titulo: 'Finalidade', render: (l) => <span className="text-cinza">{FINALIDADE[l.finalidade]}</span> },
          { chave: 'km', titulo: 'Km', ordenar: 'km_atual', render: (l) => <span className="tabular-nums">{l.km_atual.toLocaleString('pt-BR')}</span> },
          { chave: 'site', titulo: 'No site', render: (l) => (l.exibir_no_site ? 'Sim' : '—') },
          { chave: 'status', titulo: 'Status', ordenar: 'status', mobile: 'meta', render: (l) => <SeloStatus mapa={STATUS_MOTO} valor={l.status} /> },
        ]}
        exportar={{
          nome: 'frota',
          colunas: [['Placa', (l) => placa(l.placa)], ['Marca', (l) => l.marca], ['Modelo', (l) => l.modelo], ['Ano', (l) => l.ano_modelo], ['Cor', (l) => l.cor],
            ['Km', (l) => l.km_atual], ['Status', (l) => STATUS_MOTO[l.status]?.[0]], ['Finalidade', (l) => FINALIDADE[l.finalidade]], ['RENAVAM', (l) => l.renavam], ['Chassi', (l) => l.chassi]],
        }}
        vazio={{ titulo: 'Nenhuma moto encontrada' }}
      />
      {mapa && <MapaFrota onFechar={() => setMapa(false)} />}
      {novo && <MotoForm onFechar={() => { setNovo(false); setParams({}) }} onSalvo={(id) => ir(`/admin/frota/${id}`)} />}
    </>
  )
}
