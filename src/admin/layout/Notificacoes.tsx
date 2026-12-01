import { Bell, CheckCheck } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { dataHora } from '../lib/formato'
import { supabase } from '../lib/supabase'

type Notif = { id: string; titulo: string; mensagem: string; link: string; criado_em: string; tipo: string }

export function Notificacoes() {
  const { sessao } = useAuth()
  const [aberto, setAberto] = useState(false)
  const [lista, setLista] = useState<Notif[]>([])
  const [lidas, setLidas] = useState<Set<string>>(new Set())
  const caixa = useRef<HTMLDivElement>(null)
  const ir = useNavigate()

  const carregar = useCallback(async () => {
    const { data } = await supabase.from('notificacoes').select('*').order('criado_em', { ascending: false }).limit(40)
    const { data: l } = await supabase.from('notificacoes_lidas').select('notificacao_id')
    setLista((data as Notif[]) ?? [])
    setLidas(new Set((l ?? []).map((x) => x.notificacao_id)))
  }, [])

  useEffect(() => {
    carregar()
    const t = setInterval(carregar, 120_000)
    return () => clearInterval(t)
  }, [carregar])

  useEffect(() => {
    if (!aberto) return
    const fora = (e: MouseEvent) => !caixa.current?.contains(e.target as Node) && setAberto(false)
    document.addEventListener('mousedown', fora)
    return () => document.removeEventListener('mousedown', fora)
  }, [aberto])

  const naoLidas = lista.filter((n) => !lidas.has(n.id))
  const marcar = async (ids: string[]) => {
    if (!ids.length || !sessao) return
    setLidas((s) => new Set([...s, ...ids]))
    await supabase.from('notificacoes_lidas').upsert(ids.map((id) => ({ notificacao_id: id, usuario_id: sessao.user.id })))
  }

  return (
    <div ref={caixa} className="relative" data-tour="notificacoes">
      <button
        type="button"
        onClick={() => setAberto((a) => !a)}
        aria-label={`Notificações${naoLidas.length ? ` (${naoLidas.length} novas)` : ''}`}
        aria-expanded={aberto}
        className="relative flex size-11 items-center justify-center rounded-xl text-cinza hover:bg-white/5 hover:text-branco"
      >
        <Bell size={19} />
        {naoLidas.length > 0 && (
          <span className="absolute top-1.5 right-1.5 flex min-w-4 items-center justify-center rounded-full bg-ouro px-1 text-[10px] font-bold text-black">
            {naoLidas.length > 9 ? '9+' : naoLidas.length}
          </span>
        )}
      </button>
      {aberto && (
        <div className="fixed inset-x-3 top-[72px] z-50 sm:absolute sm:inset-x-auto sm:top-auto sm:right-0 sm:mt-2 sm:w-[380px] overflow-hidden rounded-2xl border border-borda-2 bg-painel shadow-2xl">
          <div className="flex items-center justify-between border-b border-borda px-4 py-3">
            <span className="font-titulo font-bold">Notificações</span>
            <button type="button" onClick={() => marcar(naoLidas.map((n) => n.id))} className="flex min-h-9 items-center gap-1 text-[13px] text-ouro hover:underline">
              <CheckCheck size={15} /> Marcar todas como lidas
            </button>
          </div>
          <ul className="max-h-[60vh] overflow-y-auto">
            {lista.length === 0 && <li className="px-4 py-8 text-center text-[14px] text-cinza-2">Nenhum alerta por enquanto.</li>}
            {lista.map((n) => (
              <li key={n.id}>
                <button
                  type="button"
                  onClick={() => {
                    marcar([n.id])
                    setAberto(false)
                    if (n.link) ir(n.link)
                  }}
                  className="flex w-full gap-3 border-b border-borda px-4 py-3 text-left hover:bg-white/[0.03]"
                >
                  <span className={`mt-1.5 size-2 shrink-0 rounded-full ${lidas.has(n.id) ? 'bg-transparent' : 'bg-ouro'}`} />
                  <span className="min-w-0">
                    <span className="block text-[14px] font-semibold">{n.titulo}</span>
                    <span className="block text-[13px] text-cinza">{n.mensagem}</span>
                    <span className="mt-0.5 block text-[11px] text-cinza-2">{dataHora(n.criado_em)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
