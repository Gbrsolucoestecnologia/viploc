import { MapPin, RefreshCw } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuth } from '../lib/auth'
import { mensagemErro } from '../lib/erros'
import { dataHora, placa } from '../lib/formato'
import { integracao } from '../lib/integracoes'
import { supabase } from '../lib/supabase'
import { STATUS_MOTO } from '../lib/tipos'
import { Modal, Selo, useAviso, Vazio } from '../ui/base'
import { Mapa, type Ponto } from '../ui/Mapa'

type Rastreio = { moto_id: string; latitude: number | null; longitude: number | null; velocidade_kmh: number | null; ignicao: boolean | null; online: boolean | null; posicao_em: string | null; ultimo_movimento_em: string | null }
const COR: Record<string, string> = { ok: '#22C55E', alerta: '#F59E0B', erro: '#EF4444', info: '#3B82F6', ouro: '#D4AF37', neutro: '#9CA3AF' }

async function sincronizar(avisar: ReturnType<typeof useAviso>) {
  try {
    const r = await integracao<{ atualizadas: number }>('traccar/sincronizar')
    avisar('ok', `${r.atualizadas} moto(s) atualizada(s) pelo rastreador.`)
    return true
  } catch (e) {
    avisar('erro', mensagemErro(e))
    return false
  }
}

// Última posição da moto (ficha da moto).
export function Localizacao({ moto }: { moto: { id: string; placa: string; rastreador_id: string } }) {
  const avisar = useAviso()
  const [r, setR] = useState<Rastreio | null | undefined>(undefined)
  const carregar = useCallback(async () => {
    const { data } = await supabase.from('moto_rastreio').select('*').eq('moto_id', moto.id).maybeSingle()
    setR(data as Rastreio | null)
  }, [moto.id])
  useEffect(() => {
    carregar()
  }, [carregar])
  const pontos = useMemo<Ponto[]>(() => (r?.latitude != null && r.longitude != null ? [{ id: moto.id, lat: Number(r.latitude), lon: Number(r.longitude), titulo: placa(moto.placa), sub: dataHora(r.posicao_em) }] : []), [r, moto])
  if (!moto.rastreador_id) return null
  return (
    <div className="cartao flex flex-col gap-3 p-4 lg:col-span-2">
      <div className="flex flex-wrap items-center gap-2">
        <MapPin size={17} className="text-ouro" />
        <p className="font-titulo font-bold">Localização</p>
        {r && <Selo tom={r.online ? 'ok' : 'neutro'}>{r.online ? 'Online' : 'Offline'}</Selo>}
        {r?.ignicao != null && <Selo tom={r.ignicao ? 'info' : 'neutro'}>Ignição {r.ignicao ? 'ligada' : 'desligada'}</Selo>}
        <button type="button" className="botao-sec ml-auto min-h-10 px-3 text-[13px]" onClick={async () => { if (await sincronizar(avisar)) carregar() }}><RefreshCw size={14} /> Atualizar</button>
      </div>
      {r === undefined ? null : !pontos.length ? (
        <p className="text-[14px] text-cinza-2">Rastreador {moto.rastreador_id} ainda sem posição. Confira em Configurações → Integrações → Traccar.</p>
      ) : (
        <>
          <Mapa pontos={pontos} altura="h-64" />
          <p className="text-[13px] text-cinza">
            Posição de {dataHora(r!.posicao_em)} · {Number(r!.velocidade_kmh ?? 0).toLocaleString('pt-BR')} km/h · em movimento pela última vez {dataHora(r!.ultimo_movimento_em)} ·{' '}
            <a className="text-ouro-claro underline" href={`https://www.google.com/maps?q=${r!.latitude},${r!.longitude}`} target="_blank" rel="noopener noreferrer">abrir no Google Maps</a>
          </p>
        </>
      )}
    </div>
  )
}

// Mapa com todas as motos rastreadas (página Frota).
export function MapaFrota({ onFechar }: { onFechar: () => void }) {
  const { pode } = useAuth()
  const avisar = useAviso()
  const [lista, setLista] = useState<(Rastreio & { moto: { id: string; placa: string; marca: string; modelo: string; status: string } })[] | null>(null)
  const [area, setArea] = useState<{ lat: number; lon: number; raio_km: number } | null>(null)
  const carregar = useCallback(async () => {
    const [{ data }, { data: c }] = await Promise.all([
      supabase.from('moto_rastreio').select('*, moto:motos(id,placa,marca,modelo,status)').not('latitude', 'is', null),
      supabase.from('configuracoes').select('integracoes').eq('id', 1).single(),
    ])
    setLista((data as never) ?? [])
    const t = (c?.integracoes as { traccar?: { area_lat?: number; area_lon?: number; area_raio_km?: number } })?.traccar
    setArea(t?.area_lat != null && t?.area_lon != null ? { lat: Number(t.area_lat), lon: Number(t.area_lon), raio_km: Number(t.area_raio_km ?? 30) } : null)
  }, [])
  useEffect(() => {
    carregar()
  }, [carregar])
  const pontos = useMemo<Ponto[]>(() => (lista ?? []).map((r) => ({
    id: r.moto_id, lat: Number(r.latitude), lon: Number(r.longitude), titulo: `${placa(r.moto.placa)} · ${r.moto.marca} ${r.moto.modelo}`,
    sub: `${STATUS_MOTO[r.moto.status]?.[0] ?? r.moto.status} · ${dataHora(r.posicao_em)}${r.online ? '' : ' · offline'}`, cor: COR[STATUS_MOTO[r.moto.status]?.[1] ?? 'neutro'],
    link: `/admin/frota/${r.moto_id}`,
  })), [lista])
  return (
    <Modal aberto onFechar={onFechar} titulo="Mapa da frota" largura="xl"
      rodape={pode('frota') && <button type="button" className="botao-sec" onClick={async () => { if (await sincronizar(avisar)) carregar() }}><RefreshCw size={16} /> Atualizar posições</button>}>
      {lista && !lista.length ? <Vazio titulo="Nenhuma moto com posição" texto="Informe o ID do rastreador (IMEI) na moto e configure o Traccar em Configurações → Integrações." /> : (
        <div className="flex flex-col gap-3">
          <Mapa pontos={pontos} altura="h-[60vh]" area={area} />
          <div className="flex flex-wrap gap-3 text-[12px] text-cinza">
            {Object.entries(STATUS_MOTO).filter(([k]) => (lista ?? []).some((r) => r.moto.status === k)).map(([k, [rot, tom]]) => (
              <span key={k} className="flex items-center gap-1.5"><span className="size-2.5 rounded-full" style={{ background: COR[tom] }} /> {rot}</span>
            ))}
            {area && <span className="text-cinza-2">· círculo tracejado = área permitida ({area.raio_km} km)</span>}
          </div>
        </div>
      )}
    </Modal>
  )
}
