import { AlertCircle, Inbox, Loader2, X } from 'lucide-react'
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import type { Tom } from '../lib/tipos'

// ---------- Selo de status ----------
const TONS: Record<Tom, string> = {
  ok: 'bg-ok/12 text-ok ring-ok/30',
  alerta: 'bg-alerta/12 text-alerta ring-alerta/30',
  erro: 'bg-erro/12 text-erro ring-erro/30',
  info: 'bg-info/12 text-info ring-info/30',
  ouro: 'bg-ouro/12 text-ouro-claro ring-ouro/35',
  neutro: 'bg-white/5 text-cinza ring-white/10',
}
export function Selo({ tom = 'neutro', children }: { tom?: Tom; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[12px] font-semibold ring-1 ${TONS[tom]}`}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
      {children}
    </span>
  )
}
export function SeloStatus({ mapa, valor }: { mapa: Record<string, [string, Tom]>; valor: string }) {
  const [rotulo, tom] = mapa[valor] ?? [valor, 'neutro']
  return <Selo tom={tom}>{rotulo}</Selo>
}

// ---------- Cabeçalho de página ----------
export function Cabecalho({ titulo, sub, acoes }: { titulo: ReactNode; sub?: ReactNode; acoes?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="font-titulo text-[22px] font-extrabold tracking-tight sm:text-[26px]">{titulo}</h1>
        {sub && <p className="mt-1 text-[14px] text-cinza">{sub}</p>}
      </div>
      {acoes && <div className="flex flex-wrap gap-2">{acoes}</div>}
    </div>
  )
}

// ---------- Campo de formulário ----------
export function Campo({
  rotulo, erro, ajuda, children, className = '', obrigatorio,
}: { rotulo: string; erro?: string; ajuda?: string; children: (props: { id: string; 'aria-invalid'?: boolean; 'aria-describedby'?: string }) => ReactNode; className?: string; obrigatorio?: boolean }) {
  const id = useId()
  return (
    <div className={`flex min-w-0 flex-col gap-1.5 ${className}`}>
      <label htmlFor={id} className="text-[13px] font-semibold text-cinza">
        {rotulo} {obrigatorio && <span className="text-ouro">*</span>}
      </label>
      {children({ id, ...(erro ? { 'aria-invalid': true, 'aria-describedby': `${id}-erro` } : {}) })}
      {erro ? (
        <p id={`${id}-erro`} className="flex items-center gap-1 text-[12px] font-medium text-erro">
          <AlertCircle size={13} /> {erro}
        </p>
      ) : ajuda ? (
        <p className="text-[12px] text-cinza-2">{ajuda}</p>
      ) : null}
    </div>
  )
}

// ---------- Abas ----------
export function Abas<T extends string>({ abas, ativa, onChange }: { abas: [T, string, number?][]; ativa: T; onChange: (a: T) => void }) {
  return (
    <div role="tablist" className="nao-imprimir -mx-4 flex gap-1 overflow-x-auto border-b border-borda px-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
      {abas.map(([id, rotulo, n]) => (
        <button
          key={id}
          role="tab"
          type="button"
          aria-selected={ativa === id}
          onClick={() => onChange(id)}
          className={`-mb-px flex min-h-11 shrink-0 items-center gap-2 border-b-2 px-3 text-[14px] font-semibold transition ${
            ativa === id ? 'border-ouro text-branco' : 'border-transparent text-cinza-2 hover:text-cinza'
          }`}
        >
          {rotulo}
          {n != null && n > 0 && <span className="rounded-full bg-white/8 px-1.5 text-[11px] text-cinza">{n}</span>}
        </button>
      ))}
    </div>
  )
}

// ---------- Modal ----------
export function Modal({
  aberto, onFechar, titulo, children, rodape, largura = 'md',
}: { aberto: boolean; onFechar: () => void; titulo: string; children: ReactNode; rodape?: ReactNode; largura?: 'sm' | 'md' | 'lg' | 'xl' }) {
  const painel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!aberto) return
    const anterior = document.activeElement as HTMLElement | null
    const t = setTimeout(() => painel.current?.querySelector<HTMLElement>('input,select,textarea,button:not([data-fechar])')?.focus(), 40)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onFechar()
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      clearTimeout(t)
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
      anterior?.focus()
    }
  }, [aberto, onFechar])
  if (!aberto) return null
  const w = { sm: 'sm:max-w-md', md: 'sm:max-w-xl', lg: 'sm:max-w-3xl', xl: 'sm:max-w-5xl' }[largura]
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && onFechar()}>
      <div ref={painel} role="dialog" aria-modal="true" aria-label={titulo} className={`flex max-h-[94dvh] w-full flex-col rounded-t-2xl border border-borda-2 bg-painel shadow-2xl sm:rounded-2xl ${w}`}>
        <div className="flex items-center justify-between gap-3 border-b border-borda px-5 py-4">
          <h2 className="font-titulo text-[17px] font-bold">{titulo}</h2>
          <button data-fechar type="button" onClick={onFechar} aria-label="Fechar" className="flex size-10 items-center justify-center rounded-full text-cinza hover:bg-white/5 hover:text-branco">
            <X size={20} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">{children}</div>
        {rodape && <div className="flex flex-wrap justify-end gap-2 border-t border-borda px-5 py-4">{rodape}</div>}
      </div>
    </div>
  )
}

// ---------- Confirmação (com motivo opcional/obrigatório) ----------
type PedidoConfirma = {
  titulo: string
  texto: ReactNode
  botao?: string
  perigo?: boolean
  motivo?: 'obrigatorio' | 'opcional'
  resolver: (r: { ok: boolean; motivo: string }) => void
}
const ConfirmaCtx = createContext<(p: Omit<PedidoConfirma, 'resolver'>) => Promise<{ ok: boolean; motivo: string }>>(async () => ({ ok: false, motivo: '' }))
export const useConfirmar = () => useContext(ConfirmaCtx)

// ---------- Avisos (toast) ----------
type Aviso = { id: number; tipo: 'ok' | 'erro' | 'info'; texto: string }
const AvisoCtx = createContext<(tipo: Aviso['tipo'], texto: string) => void>(() => {})
export const useAviso = () => useContext(AvisoCtx)

export function ProvedoresUI({ children }: { children: ReactNode }) {
  const [avisos, setAvisos] = useState<Aviso[]>([])
  const avisar = useCallback((tipo: Aviso['tipo'], texto: string) => {
    const id = Date.now() + Math.random()
    setAvisos((a) => [...a.slice(-3), { id, tipo, texto }])
    setTimeout(() => setAvisos((a) => a.filter((x) => x.id !== id)), tipo === 'erro' ? 7000 : 4000)
  }, [])

  const [pedido, setPedido] = useState<PedidoConfirma | null>(null)
  const [motivo, setMotivo] = useState('')
  const confirmar = useCallback(
    (p: Omit<PedidoConfirma, 'resolver'>) =>
      new Promise<{ ok: boolean; motivo: string }>((resolver) => {
        setMotivo('')
        setPedido({ ...p, resolver })
      }),
    [],
  )
  const fechar = (ok: boolean) => {
    pedido?.resolver({ ok, motivo: motivo.trim() })
    setPedido(null)
  }
  const motivoFalta = pedido?.motivo === 'obrigatorio' && motivo.trim().length < 5

  return (
    <AvisoCtx.Provider value={avisar}>
      <ConfirmaCtx.Provider value={confirmar}>
        {children}
        <Modal
          aberto={!!pedido}
          onFechar={() => fechar(false)}
          titulo={pedido?.titulo ?? ''}
          largura="sm"
          rodape={
            <>
              <button type="button" className="botao-sec" onClick={() => fechar(false)}>Cancelar</button>
              <button type="button" disabled={motivoFalta} className={pedido?.perigo ? 'botao-perigo' : 'botao-ouro'} onClick={() => fechar(true)}>
                {pedido?.botao ?? 'Confirmar'}
              </button>
            </>
          }
        >
          <div className="flex flex-col gap-4 text-[15px] leading-relaxed text-cinza">
            <div>{pedido?.texto}</div>
            {pedido?.motivo && (
              <Campo rotulo={pedido.motivo === 'obrigatorio' ? 'Motivo (obrigatório)' : 'Observação (opcional)'}>
                {(p) => <textarea {...p} rows={3} className="campo resize-none" value={motivo} onChange={(e) => setMotivo(e.target.value)} />}
              </Campo>
            )}
          </div>
        </Modal>
        <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-20 z-[90] flex flex-col items-center gap-2 px-4 sm:bottom-6 sm:items-end">
          {avisos.map((a) => (
            <div
              key={a.id}
              role={a.tipo === 'erro' ? 'alert' : 'status'}
              className={`pointer-events-auto w-full max-w-sm rounded-xl border px-4 py-3 text-[14px] font-medium shadow-2xl backdrop-blur ${
                a.tipo === 'ok' ? 'border-ok/40 bg-[#0f1f15]/95 text-[#bbf7d0]' : a.tipo === 'erro' ? 'border-erro/40 bg-[#2a1010]/95 text-[#fecaca]' : 'border-info/40 bg-[#0f172a]/95 text-[#bfdbfe]'
              }`}
            >
              {a.texto}
            </div>
          ))}
        </div>
      </ConfirmaCtx.Provider>
    </AvisoCtx.Provider>
  )
}

// ---------- Estados ----------
export function Carregando({ texto = 'Carregando…' }: { texto?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-16 text-cinza-2">
      <Loader2 size={18} className="animate-spin" /> {texto}
    </div>
  )
}
export function Vazio({ titulo, texto, acao }: { titulo: string; texto?: string; acao?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
      <span className="flex size-12 items-center justify-center rounded-full border border-borda-2 text-cinza-2">
        <Inbox size={22} />
      </span>
      <p className="font-titulo font-bold">{titulo}</p>
      {texto && <p className="max-w-sm text-[14px] text-cinza-2">{texto}</p>}
      {acao}
    </div>
  )
}
export function EmBreve({ titulo, itens }: { titulo: string; itens: string[] }) {
  return (
    <div className="cartao p-8">
      <p className="rotulo">Fase 2</p>
      <h2 className="mt-2 font-titulo text-xl font-bold">{titulo}</h2>
      <p className="mt-2 max-w-xl text-[14px] leading-relaxed text-cinza">Este módulo faz parte da próxima fase. O que vem nele:</p>
      <ul className="mt-4 grid gap-2 text-[14px] text-cinza sm:grid-cols-2">
        {itens.map((i) => (
          <li key={i} className="flex gap-2">
            <span className="mt-2 size-1.5 shrink-0 rounded-full bg-ouro" /> {i}
          </li>
        ))}
      </ul>
    </div>
  )
}

// ---------- Cartão de indicador ----------
export function Kpi({ rotulo, valor, detalhe, destaque, icone }: { rotulo: string; valor: ReactNode; detalhe?: ReactNode; destaque?: boolean; icone?: ReactNode }) {
  return (
    <div className={`flex min-w-0 flex-col gap-3 rounded-[14px] border p-5 ${destaque ? 'border-ouro/40 bg-gradient-to-br from-ouro/12 to-painel' : 'border-borda bg-painel'}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="rotulo">{rotulo}</span>
        {icone && <span className="text-ouro">{icone}</span>}
      </div>
      <div className="font-titulo text-[26px] font-extrabold leading-none tabular-nums">{valor}</div>
      {detalhe && <div className="text-[13px] text-cinza-2">{detalhe}</div>}
    </div>
  )
}

export function Linha({ k, v }: { k: string; v: ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(120px,40%)_1fr] gap-3 border-b border-borda py-2.5 text-[14px] last:border-0">
      <dt className="text-cinza-2">{k}</dt>
      <dd className="m-0 min-w-0 break-words font-medium">{v || '—'}</dd>
    </div>
  )
}
