import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, FileDown, FileSpreadsheet, Search } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { mensagemErro } from '../lib/erros'
import { exportarExcel, exportarPdf, type ColunaExport } from '../lib/exportar'
import { useAviso, Vazio } from './base'

export type Coluna<T> = {
  chave: string
  titulo: string
  render: (l: T) => ReactNode
  ordenar?: string // coluna do banco usada na ordenação
  classe?: string
  // No celular a tabela vira cartões: 'titulo' em destaque, 'sub' abaixo, 'meta' à direita.
  mobile?: 'titulo' | 'sub' | 'meta' | 'oculto'
}

export type Consulta = { busca: string; ordem: { coluna: string; asc: boolean } | null; de: number; ate: number }

type Props<T> = {
  colunas: Coluna<T>[]
  buscar: (c: Consulta) => Promise<{ linhas: T[]; total: number }>
  chaveLinha: (l: T) => string
  onLinha?: (l: T) => void
  filtros?: ReactNode
  dependencias?: unknown[]
  placeholderBusca?: string
  semBusca?: boolean
  exportar?: { nome: string; colunas: ColunaExport<T>[] }
  vazio?: { titulo: string; texto?: string; acao?: ReactNode }
  ordemInicial?: { coluna: string; asc: boolean }
  porPagina?: number
}

// Tabela com busca, filtros, ordenação e paginação no servidor, e exportação.
export function Tabela<T>({
  colunas, buscar, chaveLinha, onLinha, filtros, dependencias = [], placeholderBusca = 'Buscar…', semBusca,
  exportar, vazio, ordemInicial, porPagina = 25,
}: Props<T>) {
  const avisar = useAviso()
  const [busca, setBusca] = useState('')
  const [buscaAtiva, setBuscaAtiva] = useState('')
  const [ordem, setOrdem] = useState(ordemInicial ?? null)
  const [pagina, setPagina] = useState(0)
  const [linhas, setLinhas] = useState<T[]>([])
  const [total, setTotal] = useState(0)
  const [carregando, setCarregando] = useState(true)
  const [exportando, setExportando] = useState(false)
  const pedido = useRef(0)

  useEffect(() => {
    const t = setTimeout(() => {
      setBuscaAtiva(busca.trim())
      setPagina(0)
    }, 300)
    return () => clearTimeout(t)
  }, [busca])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => setPagina(0), dependencias)

  const carregar = useCallback(async () => {
    const n = ++pedido.current
    setCarregando(true)
    try {
      const r = await buscar({ busca: buscaAtiva, ordem, de: pagina * porPagina, ate: pagina * porPagina + porPagina - 1 })
      if (n !== pedido.current) return
      setLinhas(r.linhas)
      setTotal(r.total)
    } catch (e) {
      if (n === pedido.current) avisar('erro', mensagemErro(e))
    } finally {
      if (n === pedido.current) setCarregando(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buscaAtiva, ordem, pagina, porPagina, ...dependencias])

  useEffect(() => {
    carregar()
  }, [carregar])

  async function exportarComo(tipo: 'excel' | 'pdf') {
    if (!exportar) return
    setExportando(true)
    try {
      const r = await buscar({ busca: buscaAtiva, ordem, de: 0, ate: 4999 })
      if (tipo === 'excel') await exportarExcel(exportar.nome, exportar.colunas, r.linhas)
      else await exportarPdf(exportar.nome, exportar.colunas, r.linhas, buscaAtiva ? `Busca: ${buscaAtiva}` : undefined)
      avisar('ok', `${r.linhas.length} registro(s) exportado(s).`)
    } catch (e) {
      avisar('erro', mensagemErro(e))
    } finally {
      setExportando(false)
    }
  }

  const paginas = Math.max(1, Math.ceil(total / porPagina))
  const alternarOrdem = (c: string) => setOrdem((o) => (o?.coluna === c ? { coluna: c, asc: !o.asc } : { coluna: c, asc: true }))
  const titulo = colunas.find((c) => c.mobile === 'titulo') ?? colunas[0]
  const sub = colunas.filter((c) => c.mobile === 'sub')
  const meta = colunas.filter((c) => c.mobile === 'meta')
  const resto = colunas.filter((c) => !c.mobile && c !== titulo)

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        {!semBusca && (
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Buscar</span>
            <Search size={17} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-cinza-2" />
            <input className="campo pl-10" placeholder={placeholderBusca} value={busca} onChange={(e) => setBusca(e.target.value)} />
          </label>
        )}
        {filtros && <div className="flex flex-wrap gap-2">{filtros}</div>}
        {exportar && (
          <div className="flex gap-2">
            <button type="button" className="botao-sec" disabled={exportando} onClick={() => exportarComo('excel')} title="Exportar para Excel">
              <FileSpreadsheet size={16} /> <span className="hidden sm:inline">Excel</span>
            </button>
            <button type="button" className="botao-sec" disabled={exportando} onClick={() => exportarComo('pdf')} title="Exportar PDF">
              <FileDown size={16} /> <span className="hidden sm:inline">PDF</span>
            </button>
          </div>
        )}
      </div>

      <div className="cartao overflow-hidden">
        {/* Desktop: tabela */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full border-collapse text-left text-[14px]">
            <thead>
              <tr className="border-b border-borda">
                {colunas.map((c) => (
                  <th key={c.chave} scope="col" className={`px-4 py-3 font-titulo text-[11px] font-bold tracking-[0.1em] whitespace-nowrap text-cinza-2 uppercase ${c.classe ?? ''}`}>
                    {c.ordenar ? (
                      <button type="button" onClick={() => alternarOrdem(c.ordenar!)} className="inline-flex items-center gap-1 uppercase hover:text-branco">
                        {c.titulo}
                        {ordem?.coluna === c.ordenar && (ordem.asc ? <ArrowUp size={12} /> : <ArrowDown size={12} />)}
                      </button>
                    ) : (
                      c.titulo
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {carregando && linhas.length === 0
                ? Array.from({ length: 6 }, (_, i) => (
                    <tr key={i} className="border-b border-borda">
                      {colunas.map((c) => (
                        <td key={c.chave} className="px-4 py-3.5">
                          <div className="esqueleto h-4 w-3/4" />
                        </td>
                      ))}
                    </tr>
                  ))
                : linhas.map((l) => (
                    <tr
                      key={chaveLinha(l)}
                      onClick={onLinha ? () => onLinha(l) : undefined}
                      className={`border-b border-borda last:border-0 ${onLinha ? 'cursor-pointer hover:bg-white/[0.025]' : ''} ${carregando ? 'opacity-60' : ''}`}
                    >
                      {colunas.map((c) => (
                        <td key={c.chave} className={`px-4 py-3 align-middle ${c.classe ?? ''}`}>
                          {c.render(l)}
                        </td>
                      ))}
                    </tr>
                  ))}
            </tbody>
          </table>
        </div>

        {/* Celular: cartões */}
        <ul className="divide-y divide-borda md:hidden">
          {carregando && linhas.length === 0
            ? Array.from({ length: 4 }, (_, i) => (
                <li key={i} className="flex flex-col gap-2 p-4">
                  <div className="esqueleto h-4 w-2/3" />
                  <div className="esqueleto h-3 w-1/2" />
                </li>
              ))
            : linhas.map((l) => {
                const conteudo = (
                  <>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 font-semibold">{titulo.render(l)}</div>
                      <div className="flex shrink-0 flex-col items-end gap-1">{meta.map((c) => <div key={c.chave}>{c.render(l)}</div>)}</div>
                    </div>
                    {sub.map((c) => (
                      <div key={c.chave} className="text-[13px] text-cinza">
                        {c.render(l)}
                      </div>
                    ))}
                    {resto.length > 0 && (
                      <dl className="mt-1 grid grid-cols-2 gap-x-4 gap-y-1 text-[13px]">
                        {resto.map((c) => (
                          <div key={c.chave} className="min-w-0">
                            <dt className="text-[11px] tracking-wide text-cinza-2 uppercase">{c.titulo}</dt>
                            <dd className="m-0 truncate">{c.render(l)}</dd>
                          </div>
                        ))}
                      </dl>
                    )}
                  </>
                )
                return (
                  <li key={chaveLinha(l)} className={carregando ? 'opacity-60' : ''}>
                    {onLinha ? (
                      <button type="button" onClick={() => onLinha(l)} className="flex w-full flex-col gap-1.5 p-4 text-left active:bg-white/[0.03]">
                        {conteudo}
                      </button>
                    ) : (
                      <div className="flex flex-col gap-1.5 p-4">{conteudo}</div>
                    )}
                  </li>
                )
              })}
        </ul>

        {!carregando && linhas.length === 0 && <Vazio titulo={vazio?.titulo ?? 'Nada encontrado'} texto={vazio?.texto} acao={vazio?.acao} />}
      </div>

      <div className="flex items-center justify-between gap-3 text-[13px] text-cinza-2">
        <span>
          {total === 0 ? 'Nenhum registro' : `${pagina * porPagina + 1}–${Math.min(total, (pagina + 1) * porPagina)} de ${total}`}
        </span>
        <div className="flex items-center gap-1">
          <button type="button" aria-label="Página anterior" className="botao-sec px-3" disabled={pagina === 0} onClick={() => setPagina((p) => p - 1)}>
            <ChevronLeft size={16} />
          </button>
          <span className="px-2 tabular-nums">
            {pagina + 1}/{paginas}
          </span>
          <button type="button" aria-label="Próxima página" className="botao-sec px-3" disabled={pagina + 1 >= paginas} onClick={() => setPagina((p) => p + 1)}>
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
    </div>
  )
}

// Aplica busca/ordem/paginação numa query do Supabase.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function aplicarConsulta(q: any, c: Consulta, ordemPadrao: { coluna: string; asc: boolean }) {
  const o = c.ordem ?? ordemPadrao
  return q.order(o.coluna, { ascending: o.asc, nullsFirst: false }).range(c.de, c.ate)
}
