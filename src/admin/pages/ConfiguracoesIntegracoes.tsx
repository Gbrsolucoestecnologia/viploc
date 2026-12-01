import { Copy, PlugZap } from 'lucide-react'
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { useAuth } from '../lib/auth'
import { mensagemErro } from '../lib/erros'
import { dataHora } from '../lib/formato'
import { integracao, URL_FUNCOES } from '../lib/integracoes'
import { supabase } from '../lib/supabase'
import { Campo, Carregando, Selo, useAviso } from '../ui/base'

type Opcoes = Record<string, Record<string, unknown>>
type Status = { segredos: Record<string, Record<string, boolean>> } | null
type Log = { id: number; integracao: string; acao: string; ok: boolean; detalhe: string; criado_em: string }

const INFO: { chave: string; titulo: string; provedor: string; texto: string; webhook?: string; testar?: boolean }[] = [
  { chave: 'pagamentos', titulo: 'Pix e boleto com baixa automática', provedor: 'Asaas', testar: true, webhook: 'webhook/asaas',
    texto: 'Gera Pix (QR Code e copia e cola) e boleto para cada parcela. Quando o cliente paga, a parcela é baixada sozinha, com recibo e lançamento no caixa.' },
  { chave: 'whatsapp', titulo: 'WhatsApp API oficial', provedor: 'Meta (Cloud API)', testar: true, webhook: 'webhook/whatsapp',
    texto: 'Lembretes automáticos às 09h: antes do vencimento, no dia e depois. Os modelos precisam estar aprovados no WhatsApp Manager com 5 variáveis: nome, descrição, valor, vencimento e link/Pix.' },
  { chave: 'assinatura', titulo: 'Assinatura digital', provedor: 'ZapSign', testar: true, webhook: 'webhook/zapsign?token=SEU_ZAPSIGN_WEBHOOK_SECRET',
    texto: 'Envia o PDF do contrato ou aditivo para assinatura na tela do celular. O PDF assinado volta sozinho para o contrato.' },
  { chave: 'traccar', titulo: 'Rastreadores (GPS)', provedor: 'Traccar', testar: true,
    texto: 'A cada 10 minutos: posição no mapa, km automático (revisões por km) e alertas de moto alugada parada ou fora da área. Na moto, o "ID do rastreador" é o identificador do dispositivo no Traccar (IMEI).' },
  { chave: 'relatorio_mensal', titulo: 'Relatório mensal por e-mail', provedor: 'Resend',
    texto: 'Todo dia 1 gera o PDF do mês anterior e envia aos administradores. Também fica em Relatórios → Relatórios mensais.' },
]

export function Integracoes() {
  const { pode } = useAuth()
  const avisar = useAviso()
  const ed = pode('configuracoes', 'editar')
  const [op, setOp] = useState<Opcoes | null>(null)
  const [status, setStatus] = useState<Status>(null)
  const [erroStatus, setErroStatus] = useState('')
  const [logs, setLogs] = useState<Log[]>([])
  const [testando, setTestando] = useState('')
  const carregar = useCallback(async () => {
    const [{ data: c }, { data: l }] = await Promise.all([
      supabase.from('configuracoes').select('integracoes').eq('id', 1).single(),
      supabase.from('integracao_log').select('*').order('criado_em', { ascending: false }).limit(60),
    ])
    setOp((c?.integracoes as Opcoes) ?? {})
    setLogs((l as Log[]) ?? [])
    integracao<NonNullable<Status>>('status').then(setStatus).catch((e) => setErroStatus(mensagemErro(e)))
  }, [])
  useEffect(() => {
    carregar()
  }, [carregar])
  if (!op) return <Carregando />
  const set = (k: string, campo: string, v: unknown) => setOp({ ...op, [k]: { ...(op[k] ?? {}), [campo]: v } })
  async function salvar() {
    const { error } = await supabase.from('configuracoes').update({ integracoes: op }).eq('id', 1)
    if (error) return avisar('erro', mensagemErro(error))
    avisar('ok', 'Integrações salvas.')
  }
  async function testar(k: string) {
    setTestando(k)
    try {
      const r = await integracao<{ detalhe: string }>('testar', { integracao: k })
      avisar('ok', r.detalhe)
    } catch (e) {
      avisar('erro', mensagemErro(e))
    } finally {
      setTestando('')
      carregar()
    }
  }
  const num = (v: string) => (v === '' ? null : Number(v.replace(',', '.')))
  const campos: Record<string, ReactNode> = {
    pagamentos: (
      <>
        <Campo rotulo="Forma de pagamento">{(p) => (
          <select {...p} className="campo" value={String(op.pagamentos?.forma ?? 'UNDEFINED')} onChange={(e) => set('pagamentos', 'forma', e.target.value)}>
            <option value="UNDEFINED">Pix ou boleto (o cliente escolhe)</option><option value="PIX">Só Pix</option><option value="BOLETO">Boleto (com Pix no boleto)</option>
          </select>
        )}</Campo>
        <Campo rotulo="Gerar automaticamente (dias antes do vencimento)">{(p) => <input {...p} inputMode="numeric" className="campo" value={String(op.pagamentos?.gerar_dias_antes ?? 5)} onChange={(e) => set('pagamentos', 'gerar_dias_antes', num(e.target.value))} />}</Campo>
      </>
    ),
    whatsapp: (
      <>
        <Campo rotulo="Lembrete (dias antes)">{(p) => <input {...p} inputMode="numeric" className="campo" value={String(op.whatsapp?.dias_antes ?? 1)} onChange={(e) => set('whatsapp', 'dias_antes', num(e.target.value))} />}</Campo>
        <Campo rotulo="Cobrança (dias depois)" ajuda="Separados por vírgula, ex.: 1, 3, 7">{(p) => <input {...p} className="campo" value={((op.whatsapp?.dias_depois as number[]) ?? [1, 3, 7]).join(', ')} onChange={(e) => set('whatsapp', 'dias_depois', e.target.value.split(/[,;\s]+/).map(Number).filter((n) => n > 0))} />}</Campo>
        {(['lembrete', 'hoje', 'vencida'] as const).map((m) => (
          <Campo key={m} rotulo={`Modelo: ${m === 'lembrete' ? 'lembrete' : m === 'hoje' ? 'vence hoje' : 'vencida'}`}>{(p) => (
            <input {...p} className="campo" value={String((op.whatsapp?.modelos as Record<string, string>)?.[m] ?? '')} onChange={(e) => set('whatsapp', 'modelos', { ...((op.whatsapp?.modelos as object) ?? {}), [m]: e.target.value.trim() })} />
          )}</Campo>
        ))}
      </>
    ),
    assinatura: (
      <>
        <label className="flex min-h-11 items-center gap-3 text-[14px] sm:col-span-2"><input type="checkbox" className="size-4 accent-[#D4AF37]" checked={!!op.assinatura?.empresa_assina} onChange={(e) => set('assinatura', 'empresa_assina', e.target.checked)} /> A VIP LOC também assina digitalmente</label>
        <Campo rotulo="Quem assina pela VIP LOC">{(p) => <input {...p} className="campo" value={String(op.assinatura?.empresa_nome ?? '')} onChange={(e) => set('assinatura', 'empresa_nome', e.target.value)} />}</Campo>
        <Campo rotulo="E-mail de quem assina">{(p) => <input {...p} type="email" className="campo" value={String(op.assinatura?.empresa_email ?? '')} onChange={(e) => set('assinatura', 'empresa_email', e.target.value)} />}</Campo>
      </>
    ),
    traccar: (
      <>
        <Campo rotulo="Km vem de">{(p) => (
          <select {...p} className="campo" value={String(op.traccar?.km_origem ?? 'odometro')} onChange={(e) => set('traccar', 'km_origem', e.target.value)}>
            <option value="odometro">Odômetro do rastreador</option><option value="distancia">Distância total calculada pelo Traccar</option>
          </select>
        )}</Campo>
        <Campo rotulo="Alerta: alugada parada há (horas)">{(p) => <input {...p} inputMode="numeric" className="campo" value={String(op.traccar?.parada_horas ?? 48)} onChange={(e) => set('traccar', 'parada_horas', num(e.target.value))} />}</Campo>
        <Campo rotulo="Área permitida: latitude do centro">{(p) => <input {...p} inputMode="decimal" className="campo" placeholder="-3.7319" value={op.traccar?.area_lat == null ? '' : String(op.traccar.area_lat)} onChange={(e) => set('traccar', 'area_lat', num(e.target.value))} />}</Campo>
        <Campo rotulo="Longitude do centro">{(p) => <input {...p} inputMode="decimal" className="campo" placeholder="-38.5267" value={op.traccar?.area_lon == null ? '' : String(op.traccar.area_lon)} onChange={(e) => set('traccar', 'area_lon', num(e.target.value))} />}</Campo>
        <Campo rotulo="Raio da área (km)">{(p) => <input {...p} inputMode="decimal" className="campo" value={String(op.traccar?.area_raio_km ?? 30)} onChange={(e) => set('traccar', 'area_raio_km', num(e.target.value))} />}</Campo>
      </>
    ),
    relatorio_mensal: null,
  }
  return (
    <div className="flex flex-col gap-4">
      <p className="text-[14px] text-cinza">As chaves (tokens e senhas) ficam guardadas no servidor (segredos das Edge Functions do Supabase), nunca no navegador. Aqui você liga, desliga e ajusta cada integração. O passo a passo está no README.</p>
      {erroStatus && <p className="rounded-xl border border-alerta/40 bg-alerta/10 px-4 py-3 text-[14px] text-alerta">{erroStatus}</p>}
      {INFO.map((i) => {
        const seg = status?.segredos?.[i.chave] ?? {}
        const faltam = Object.entries(seg).filter(([, ok]) => !ok).map(([k]) => k.replace('|', ' ou ').replace('+', ' + '))
        const meusLogs = logs.filter((l) => l.integracao === i.chave).slice(0, 4)
        const ativo = op[i.chave]?.ativo !== false && (i.chave === 'relatorio_mensal' || !!op[i.chave]?.ativo)
        return (
          <fieldset key={i.chave} disabled={!ed} className="cartao flex min-w-0 flex-col gap-4 p-5">
            <div className="flex flex-wrap items-center gap-2">
              <PlugZap size={18} className="text-ouro" />
              <p className="font-titulo text-[16px] font-bold">{i.titulo}</p>
              <span className="text-[13px] text-cinza-2">· {i.provedor}</span>
              <span className="ml-auto flex flex-wrap gap-2">
                {status && <Selo tom={faltam.length ? 'alerta' : 'ok'}>{faltam.length ? 'Faltam chaves' : 'Chaves configuradas'}</Selo>}
                <Selo tom={ativo ? 'ok' : 'neutro'}>{ativo ? 'Ligada' : 'Desligada'}</Selo>
              </span>
            </div>
            <p className="text-[14px] text-cinza">{i.texto}</p>
            {faltam.length > 0 && <p className="text-[13px] text-alerta">Cadastre no Supabase (Edge Functions → Secrets): <code>{faltam.join(', ')}</code></p>}
            <label className="flex min-h-11 items-center gap-3 text-[14px]">
              <input type="checkbox" className="size-4 accent-[#D4AF37]" checked={ativo} onChange={(e) => set(i.chave, 'ativo', e.target.checked)} />
              {i.chave === 'relatorio_mensal' ? 'Gerar e enviar todo dia 1' : i.chave === 'assinatura' ? 'Mostrar "Assinar digitalmente" nos contratos' : 'Rotina automática ligada'}
            </label>
            {campos[i.chave] && <div className="grid gap-4 sm:grid-cols-2">{campos[i.chave]}</div>}
            {i.webhook && (
              <div className="flex flex-col gap-1.5">
                <p className="text-[13px] font-semibold text-cinza">URL do webhook (cole no painel do {i.provedor})</p>
                <div className="flex gap-2">
                  <code className="min-w-0 flex-1 truncate rounded-lg border border-borda-2 bg-fundo px-3 py-2.5 text-[12px] text-cinza">{URL_FUNCOES}/{i.webhook}</code>
                  <button type="button" className="botao-sec shrink-0" onClick={() => navigator.clipboard.writeText(`${URL_FUNCOES}/${i.webhook}`).then(() => avisar('ok', 'URL copiada.'))}><Copy size={15} /> Copiar</button>
                </div>
              </div>
            )}
            <div className="flex flex-wrap items-center gap-3">
              {i.testar && ed && <button type="button" className="botao-sec" disabled={testando === i.chave} onClick={() => testar(i.chave)}>{testando === i.chave ? 'Testando…' : 'Testar conexão'}</button>}
              {meusLogs.length > 0 && (
                <ul className="flex min-w-0 flex-1 flex-col gap-1 text-[12px] [overflow-wrap:anywhere]">
                  {meusLogs.map((l) => <li key={l.id} className={l.ok ? 'text-cinza-2' : 'text-erro'}>{dataHora(l.criado_em)} · {l.acao} · {l.detalhe}</li>)}
                </ul>
              )}
            </div>
          </fieldset>
        )
      })}
      {ed && <div><button type="button" className="botao-ouro" onClick={salvar}>Salvar integrações</button></div>}
    </div>
  )
}
