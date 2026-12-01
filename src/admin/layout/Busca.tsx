import { Bike, Boxes, FileText, Search, User, Wrench } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'

type Resultado = { tipo: 'cliente' | 'moto' | 'contrato' | 'os' | 'patrimonio'; id: string; titulo: string; subtitulo: string }
const ICONES = { cliente: User, moto: Bike, contrato: FileText, os: Wrench, patrimonio: Boxes }
const ROTAS = { cliente: '/admin/clientes/', moto: '/admin/frota/', contrato: '/admin/contratos/', os: '/admin/manutencao/os/', patrimonio: '/admin/patrimonio/' }

// Busca global (Ctrl+K): placa, nome, CPF, telefone ou nº do contrato.
export function BuscaGlobal({ aberta, onFechar }: { aberta: boolean; onFechar: () => void }) {
  const [q, setQ] = useState('')
  const [res, setRes] = useState<Resultado[]>([])
  const [sel, setSel] = useState(0)
  const [buscando, setBuscando] = useState(false)
  const entrada = useRef<HTMLInputElement>(null)
  const ir = useNavigate()

  useEffect(() => {
    if (!aberta) return
    setQ('')
    setRes([])
    setTimeout(() => entrada.current?.focus(), 20)
  }, [aberta])

  useEffect(() => {
    if (q.trim().length < 2) {
      setRes([])
      return
    }
    const t = setTimeout(async () => {
      setBuscando(true)
      const { data } = await supabase.rpc('busca_global', { p_q: q.trim() })
      setRes((data as Resultado[]) ?? [])
      setSel(0)
      setBuscando(false)
    }, 220)
    return () => clearTimeout(t)
  }, [q])

  if (!aberta) return null
  const abrir = (r: Resultado) => {
    onFechar()
    ir(ROTAS[r.tipo] + r.id)
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-start justify-center bg-black/70 p-4 pt-[10vh] backdrop-blur-sm" onMouseDown={(e) => e.target === e.currentTarget && onFechar()}>
      <div role="dialog" aria-modal="true" aria-label="Busca global" className="w-full max-w-xl overflow-hidden rounded-2xl border border-borda-2 bg-painel shadow-2xl">
        <label className="flex items-center gap-3 border-b border-borda px-4">
          <Search size={18} className="text-ouro" />
          <span className="sr-only">Buscar</span>
          <input
            ref={entrada}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onFechar()
              if (e.key === 'ArrowDown') setSel((s) => Math.min(res.length - 1, s + 1))
              if (e.key === 'ArrowUp') setSel((s) => Math.max(0, s - 1))
              if (e.key === 'Enter' && res[sel]) abrir(res[sel])
            }}
            placeholder="Placa, nome, CPF, contrato, OS ou patrimônio"
            className="min-h-14 flex-1 bg-transparent text-[16px] outline-none placeholder:text-cinza-2"
          />
          <kbd className="hidden rounded border border-borda-2 px-1.5 text-[11px] text-cinza-2 sm:block">Esc</kbd>
        </label>
        <ul className="max-h-[50vh] overflow-y-auto p-2">
          {q.trim().length >= 2 && !buscando && res.length === 0 && <li className="px-3 py-6 text-center text-[14px] text-cinza-2">Nada encontrado.</li>}
          {res.map((r, i) => {
            const Icone = ICONES[r.tipo]
            return (
              <li key={r.tipo + r.id}>
                <button
                  type="button"
                  onMouseEnter={() => setSel(i)}
                  onClick={() => abrir(r)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left ${i === sel ? 'bg-white/[0.06]' : ''}`}
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-ouro/10 text-ouro">
                    <Icone size={17} />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{r.titulo}</span>
                    <span className="block truncate text-[13px] text-cinza-2">{r.subtitulo}</span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
