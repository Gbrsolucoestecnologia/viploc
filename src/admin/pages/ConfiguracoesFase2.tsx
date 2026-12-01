import { Mail, Plus, Send } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../lib/auth'
import { mensagemErro } from '../lib/erros'
import { supabase } from '../lib/supabase'
import { Campo, Carregando, Modal, Selo, useAviso } from '../ui/base'

// ---------- Planos de manutenção ----------
type Plano = { id: string; item: string; modelo: string; intervalo_km: number | null; intervalo_dias: number | null; alerta_km: number; alerta_dias: number; ativo: boolean; observacao: string }
export function Planos() {
  const { pode, gerencia } = useAuth()
  const avisar = useAviso()
  const ed = pode('configuracoes', 'editar') || gerencia
  const [lista, setLista] = useState<Plano[] | null>(null)
  const [form, setForm] = useState<Partial<Plano> | null>(null)
  const carregar = useCallback(() => supabase.from('planos_manutencao').select('*').order('ativo', { ascending: false }).order('item').then(({ data: d }) => setLista((d as Plano[]) ?? [])), [])
  useEffect(() => {
    carregar()
  }, [carregar])
  if (!lista) return <Carregando />
  async function salvar() {
    if (!form) return
    if ((form.item ?? '').trim().length < 3) return avisar('erro', 'Informe o item.')
    if (!form.intervalo_km && !form.intervalo_dias) return avisar('erro', 'Informe o intervalo em km e/ou dias.')
    const linha = { item: form.item, modelo: form.modelo ?? '', intervalo_km: form.intervalo_km || null, intervalo_dias: form.intervalo_dias || null,
      alerta_km: form.alerta_km ?? 300, alerta_dias: form.alerta_dias ?? 7, ativo: form.ativo ?? true, observacao: form.observacao ?? '' }
    const { error } = form.id ? await supabase.from('planos_manutencao').update(linha).eq('id', form.id) : await supabase.from('planos_manutencao').insert(linha)
    if (error) return avisar('erro', mensagemErro(error))
    avisar('ok', 'Plano salvo.')
    setForm(null)
    carregar()
  }
  const num = (v: string) => (v ? Number(v.replace(/\D/g, '')) : null)
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-[14px] text-cinza">Cada item vale para todas as motos ou só para um modelo. A revisão vence pelo que chegar primeiro: km ou dias desde a última OS com o item. Os valores iniciais são exemplos — ajuste ao manual do fabricante.</p>
        {ed && <button type="button" className="botao-ouro" onClick={() => setForm({ alerta_km: 300, alerta_dias: 7, ativo: true })}><Plus size={16} /> Novo item</button>}
      </div>
      <ul className="cartao divide-y divide-borda">
        {lista.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className={`font-semibold ${p.ativo ? '' : 'text-cinza-2 line-through'}`}>{p.item}</p>
              <p className="text-[12px] text-cinza-2">
                {[p.intervalo_km && `a cada ${p.intervalo_km.toLocaleString('pt-BR')} km`, p.intervalo_dias && `a cada ${p.intervalo_dias} dias`].filter(Boolean).join(' ou ')}
                {` · aviso ${p.alerta_km} km / ${p.alerta_dias} dias antes`}{p.observacao ? ` · ${p.observacao}` : ''}
              </p>
            </div>
            <Selo tom={p.modelo ? 'info' : 'neutro'}>{p.modelo || 'Todos os modelos'}</Selo>
            {ed && <button type="button" className="botao-sec min-h-10 px-3 text-[13px]" onClick={() => setForm(p)}>Editar</button>}
          </li>
        ))}
      </ul>
      {form && (
        <Modal aberto onFechar={() => setForm(null)} titulo={form.id ? 'Editar item do plano' : 'Novo item do plano'}
          rodape={<><button type="button" className="botao-sec" onClick={() => setForm(null)}>Cancelar</button><button type="button" className="botao-ouro" onClick={salvar}>Salvar</button></>}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo rotulo="Item" obrigatorio className="sm:col-span-2">{(p) => <input {...p} className="campo" value={form.item ?? ''} onChange={(e) => setForm({ ...form, item: e.target.value })} placeholder="Ex.: Troca de óleo" />}</Campo>
            <Campo rotulo="Modelo (vazio = todos)" ajuda='Parte do nome, ex.: "CG 160" ou "Pop"' className="sm:col-span-2">{(p) => <input {...p} className="campo" value={form.modelo ?? ''} onChange={(e) => setForm({ ...form, modelo: e.target.value })} />}</Campo>
            <Campo rotulo="A cada (km)">{(p) => <input {...p} inputMode="numeric" className="campo" value={form.intervalo_km ?? ''} onChange={(e) => setForm({ ...form, intervalo_km: num(e.target.value) })} />}</Campo>
            <Campo rotulo="A cada (dias)">{(p) => <input {...p} inputMode="numeric" className="campo" value={form.intervalo_dias ?? ''} onChange={(e) => setForm({ ...form, intervalo_dias: num(e.target.value) })} />}</Campo>
            <Campo rotulo="Avisar quando faltar (km)">{(p) => <input {...p} inputMode="numeric" className="campo" value={form.alerta_km ?? ''} onChange={(e) => setForm({ ...form, alerta_km: num(e.target.value) ?? 0 })} />}</Campo>
            <Campo rotulo="Avisar quando faltar (dias)">{(p) => <input {...p} inputMode="numeric" className="campo" value={form.alerta_dias ?? ''} onChange={(e) => setForm({ ...form, alerta_dias: num(e.target.value) ?? 0 })} />}</Campo>
            <Campo rotulo="Observação" className="sm:col-span-2">{(p) => <input {...p} className="campo" value={form.observacao ?? ''} onChange={(e) => setForm({ ...form, observacao: e.target.value })} />}</Campo>
            <label className="flex min-h-11 items-center gap-3 text-[14px]"><input type="checkbox" className="size-4 accent-[#D4AF37]" checked={form.ativo ?? true} onChange={(e) => setForm({ ...form, ativo: e.target.checked })} /> Ativo</label>
          </div>
        </Modal>
      )}
    </div>
  )
}

// ---------- Categorias de patrimônio ----------
export function CategoriasPatrimonio() {
  const { pode } = useAuth()
  const avisar = useAviso()
  const ed = pode('configuracoes', 'editar')
  const [lista, setLista] = useState<{ id: string; nome: string; vida_util_meses: number; ativo: boolean }[] | null>(null)
  const [nova, setNova] = useState({ nome: '', vida_util_meses: '60' })
  const carregar = useCallback(() => supabase.from('categorias_patrimonio').select('*').order('nome').then(({ data: d }) => setLista(d ?? [])), [])
  useEffect(() => {
    carregar()
  }, [carregar])
  if (!lista) return <Carregando />
  async function criar() {
    if (nova.nome.trim().length < 2) return
    const { error } = await supabase.from('categorias_patrimonio').insert({ nome: nova.nome.trim(), vida_util_meses: Number(nova.vida_util_meses) || 60 })
    if (error) return avisar('erro', mensagemErro(error))
    setNova({ nome: '', vida_util_meses: '60' })
    carregar()
  }
  async function vida(id: string, v: string) {
    const n = Number(v.replace(/\D/g, ''))
    if (!n) return
    const { error } = await supabase.from('categorias_patrimonio').update({ vida_util_meses: n }).eq('id', id)
    if (error) avisar('erro', mensagemErro(error))
    else avisar('ok', 'Vida útil atualizada.')
  }
  return (
    <div className="flex flex-col gap-4">
      <p className="text-[14px] text-cinza">A vida útil define a depreciação linear: um item de R$ 1.000 com vida de 36 meses vale R$ 500 depois de 18 meses.</p>
      {ed && (
        <div className="cartao flex flex-col gap-3 p-4 sm:flex-row sm:items-end">
          <Campo rotulo="Nova categoria" className="flex-1">{(p) => <input {...p} className="campo" value={nova.nome} onChange={(e) => setNova({ ...nova, nome: e.target.value })} />}</Campo>
          <Campo rotulo="Vida útil (meses)">{(p) => <input {...p} inputMode="numeric" className="campo w-32" value={nova.vida_util_meses} onChange={(e) => setNova({ ...nova, vida_util_meses: e.target.value.replace(/\D/g, '') })} />}</Campo>
          <button type="button" className="botao-ouro" onClick={criar}><Plus size={16} /> Adicionar</button>
        </div>
      )}
      <ul className="cartao divide-y divide-borda">
        {lista.map((c) => (
          <li key={c.id} className="flex items-center gap-3 px-4 py-2.5 text-[14px]">
            <span className={`flex-1 ${c.ativo ? '' : 'text-cinza-2 line-through'}`}>{c.nome}</span>
            {ed ? <label className="flex items-center gap-2 text-[13px] text-cinza"><input aria-label={`Vida útil de ${c.nome} em meses`} inputMode="numeric" className="campo w-20 text-center" defaultValue={c.vida_util_meses} onBlur={(e) => Number(e.target.value) !== c.vida_util_meses && vida(c.id, e.target.value)} /> meses</label> : <span className="text-cinza">{c.vida_util_meses} meses</span>}
            {ed && <button type="button" className="min-h-9 text-[13px] text-cinza-2 hover:text-branco" onClick={async () => { await supabase.from('categorias_patrimonio').update({ ativo: !c.ativo }).eq('id', c.id); carregar() }}>{c.ativo ? 'Desativar' : 'Ativar'}</button>}
          </li>
        ))}
      </ul>
    </div>
  )
}

// ---------- Alertas e e-mail diário ----------
const CAMPOS_ALERTA: [string, string, string][] = [
  ['moto_parada_dias', 'Moto parada (dias)', 'Alerta quando a moto fica disponível, parada ou em manutenção por mais que isso.'],
  ['garantia_dias', 'Garantia vencendo (dias antes)', ''],
  ['cnh_dias', 'CNH de cliente vencendo (dias antes)', ''],
  ['documentos_dias', 'Documentos das motos (dias antes)', 'Licenciamento, IPVA, seguro…'],
  ['contrato_terminando_dias', 'Contrato terminando (dias antes)', ''],
]
export function Alertas() {
  const { pode, gerencia } = useAuth()
  const avisar = useAviso()
  const [a, setA] = useState<Record<string, number | boolean> | null>(null)
  const [testando, setTestando] = useState(false)
  useEffect(() => {
    supabase.from('configuracoes').select('alertas').eq('id', 1).single().then(({ data: d }) => setA((d?.alertas as Record<string, number | boolean>) ?? {}))
  }, [])
  if (!a) return <Carregando />
  const ed = pode('configuracoes', 'editar')
  async function salvar() {
    const { error } = await supabase.from('configuracoes').update({ alertas: a }).eq('id', 1)
    if (error) return avisar('erro', mensagemErro(error))
    avisar('ok', 'Alertas salvos. Valem a partir da próxima rotina (06h).')
  }
  async function testar() {
    setTestando(true)
    const { data: r, error } = await supabase.functions.invoke('resumo-diario', { body: {} })
    setTestando(false)
    if (error) return avisar('erro', 'Não foi possível chamar a função resumo-diario. Ela foi publicada no Supabase?')
    if (r?.enviado) avisar('ok', 'E-mail de teste enviado para você.')
    else {
      avisar('info', r?.motivo ?? 'E-mail montado, mas não enviado.')
      if (r?.html) {
        const w = window.open('', '_blank')
        w?.document.write(r.html)
      }
    }
  }
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <fieldset disabled={!ed} className="cartao flex flex-col gap-4 p-5">
        <p className="rotulo">Quando avisar</p>
        {CAMPOS_ALERTA.map(([k, r, aj]) => (
          <Campo key={k} rotulo={r} ajuda={aj || undefined}>{(p) => <input {...p} inputMode="numeric" className="campo max-w-40" value={String(a[k] ?? '')} onChange={(e) => setA({ ...a, [k]: Number(e.target.value.replace(/\D/g, '')) || 0 })} />}</Campo>
        ))}
        {ed && <div><button type="button" className="botao-ouro" onClick={salvar}>Salvar</button></div>}
      </fieldset>
      <section className="cartao flex flex-col gap-4 p-5">
        <p className="rotulo">E-mail diário de resumo</p>
        <p className="text-[14px] text-cinza">Todo dia às 06h30, gerentes e administradores recebem um resumo: vencimentos de hoje e amanhã, cobranças vencidas, revisões, motos paradas, contratos terminando, CNH, documentos e garantias.</p>
        <label className="flex min-h-11 items-center gap-3 text-[14px]">
          <input type="checkbox" disabled={!ed} className="size-4 accent-[#D4AF37]" checked={a.resumo_email !== false} onChange={(e) => setA({ ...a, resumo_email: e.target.checked })} />
          Enviar o e-mail diário {ed && <span className="text-cinza-2">(salve à esquerda)</span>}
        </label>
        <p className="text-[13px] text-cinza-2">Precisa da função <code>resumo-diario</code> publicada e da chave da Resend no servidor (passo a passo no README). Cada pessoa pode desligar o próprio e-mail em Minha conta.</p>
        {gerencia && <div><button type="button" className="botao-sec" disabled={testando} onClick={testar}><Send size={16} /> {testando ? 'Enviando…' : 'Enviar teste para mim'}</button></div>}
      </section>
    </div>
  )
}

// Preferência do usuário (em Minha conta).
export function PreferenciaResumo() {
  const { perfil, gerencia } = useAuth()
  const avisar = useAviso()
  const [ligado, setLigado] = useState<boolean | null>(null)
  useEffect(() => {
    if (!perfil) return
    supabase.from('profiles').select('receber_resumo').eq('id', perfil.id).single().then(({ data: d }) => setLigado(d?.receber_resumo ?? true))
  }, [perfil])
  if (!gerencia || ligado == null) return null
  async function mudar(v: boolean) {
    setLigado(v)
    const { error } = await supabase.rpc('minhas_preferencias', { p_receber_resumo: v })
    if (error) {
      setLigado(!v)
      return avisar('erro', mensagemErro(error))
    }
    avisar('ok', v ? 'Você vai receber o resumo diário.' : 'Resumo diário desligado para você.')
  }
  return (
    <section className="cartao flex flex-col gap-3 p-5 lg:col-span-2">
      <p className="rotulo flex items-center gap-2"><Mail size={14} /> E-mail diário</p>
      <label className="flex min-h-11 items-center gap-3 text-[14px]">
        <input type="checkbox" className="size-4 accent-[#D4AF37]" checked={ligado} onChange={(e) => mudar(e.target.checked)} />
        Quero receber o resumo diário por e-mail ({perfil?.email})
      </label>
    </section>
  )
}
