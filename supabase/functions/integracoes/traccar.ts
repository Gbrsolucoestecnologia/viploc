// Rastreadores pelo Traccar (https://www.traccar.org/api-reference/).
// O "ID do rastreador" da moto no painel deve ser o identificador único do
// dispositivo no Traccar (uniqueId, normalmente o IMEI).
import { config, db, env, ErroApi, externo, registrarLog, rpc } from './comum.ts'

function credenciais() {
  const url = env('TRACCAR_URL').replace(/\/$/, '')
  const tokenApi = env('TRACCAR_TOKEN')
  const usuario = env('TRACCAR_USUARIO')
  const senha = env('TRACCAR_SENHA')
  if (!url || (!tokenApi && !(usuario && senha))) throw new ErroApi('Traccar não configurado: defina TRACCAR_URL e TRACCAR_TOKEN (ou TRACCAR_USUARIO e TRACCAR_SENHA).', 412)
  return { url, auth: tokenApi ? `Bearer ${tokenApi}` : `Basic ${btoa(`${usuario}:${senha}`)}` }
}
const traccar = <T>(caminho: string) => {
  const { url, auth } = credenciais()
  return externo<T>(`${url}/api${caminho}`, { headers: { Authorization: auth, Accept: 'application/json' } }, 'Traccar')
}

type Dispositivo = { id: number; uniqueId: string; name: string; status: string; lastUpdate: string | null }
type Posicao = { deviceId: number; latitude: number; longitude: number; speed: number; fixTime: string; attributes: { totalDistance?: number; odometer?: number; ignition?: boolean; motion?: boolean } }

export async function sincronizar() {
  const cfg = await config()
  const origem = cfg.integracoes.traccar?.km_origem ?? 'odometro'
  const [dispositivos, posicoes, motos] = await Promise.all([
    traccar<Dispositivo[]>('/devices'),
    traccar<Posicao[]>('/positions'),
    db<{ id: string; rastreador_id: string }[]>('/rest/v1/motos?excluido_em=is.null&rastreador_id=neq.&select=id,rastreador_id'),
  ])
  const porUnico = new Map(dispositivos.map((d) => [d.uniqueId.trim(), d]))
  const posPorDispositivo = new Map(posicoes.map((p) => [p.deviceId, p]))
  const res = { atualizadas: 0, sem_dispositivo: [] as string[], sem_posicao: 0 }
  for (const m of motos) {
    const d = porUnico.get(m.rastreador_id.trim())
    if (!d) {
      res.sem_dispositivo.push(m.rastreador_id)
      continue
    }
    const p = posPorDispositivo.get(d.id)
    if (!p) {
      res.sem_posicao++
      continue
    }
    const metros = origem === 'odometro' && p.attributes.odometer != null ? p.attributes.odometer : p.attributes.totalDistance
    await rpc('rastreio_atualizar', {
      p_moto: m.id,
      p: {
        dispositivo_id: d.uniqueId, latitude: p.latitude, longitude: p.longitude, velocidade_kmh: Math.round(p.speed * 1.852 * 10) / 10,
        ignicao: p.attributes.ignition ?? null, em_movimento: p.attributes.motion ?? null, online: d.status === 'online', posicao_em: p.fixTime,
        km: metros != null ? Math.round(metros / 100) / 10 : null,
      },
    })
    res.atualizadas++
  }
  await registrarLog('traccar', 'sincronizar', true, `${res.atualizadas} moto(s) atualizada(s)${res.sem_dispositivo.length ? `; sem dispositivo: ${res.sem_dispositivo.join(', ')}` : ''}`)
  return res
}

export async function testar() {
  const d = await traccar<Dispositivo[]>('/devices')
  return { ok: true, detalhe: `Conectado ao Traccar: ${d.length} dispositivo(s).` }
}
