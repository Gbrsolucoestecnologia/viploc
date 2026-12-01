import { AnimatePresence, motion } from 'framer-motion'
import { AlertCircle, ArrowLeft, ArrowRight, Check, Pencil } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { brl, config, whatsappLink } from '../config'
import { disponivel, motos, nomeMoto } from '../data/motos'
import { planos, planosDaMoto } from '../data/planos'
import { termos } from '../data/termos'
import { cpfParcial, cpfValido, emailValido, gerarProtocolo, mascaraCpf, mascaraTelefone, telefoneValido } from '../lib/validacao'
import { diasEntre, formatarData, type DataISO } from '../lib/datas'
import { MiniCalendario } from './MiniCalendario'
import { registrarLead } from '../lib/leads'
import { Modal } from './Modal'
import { MotoFoto } from './MotoFoto'
import { WhatsAppIcon } from './WhatsAppIcon'

const ETAPAS = ['Seus dados', 'Moto', 'Plano', 'Datas', 'Termos', 'Revisão']

type Dados = { nome: string; cpf: string; email: string; telefone: string }
type Erros = Partial<Record<keyof Dados | 'moto' | 'plano' | 'datas' | 'aceite', string>>

type Props = { open: boolean; onClose: () => void; inicial: { motoId?: string; planoId?: string } }

const campo =
  'w-full min-h-13 rounded-xl border bg-night px-4 text-base text-text outline-none transition placeholder:text-[#7c7975] focus:border-gold focus:ring-2 focus:ring-gold/25'

// Solicitação de locação em 5 etapas. Valida tudo no navegador e abre o
// WhatsApp da VIPLOC com a mensagem pronta (sem o CPF completo).
export function Solicitacao({ open, onClose, inicial }: Props) {
  const [etapa, setEtapa] = useState(0)
  const [dir, setDir] = useState(1)
  const [dados, setDados] = useState<Dados>({ nome: '', cpf: '', email: '', telefone: '' })
  // A moto/plano escolhidos no site já chegam selecionados (o componente é recriado a cada abertura).
  const [motoId, setMotoId] = useState<string>(() => motos.find((x) => x.id === inicial.motoId && disponivel(x))?.id ?? '')
  const [planoId, setPlanoId] = useState<string>(inicial.planoId ?? '')
  const [retirada, setRetirada] = useState<DataISO | null>(null)
  const [devolucao, setDevolucao] = useState<DataISO | null>(null)
  const [aceite, setAceite] = useState(false)
  const [erros, setErros] = useState<Erros>({})
  const [enviado, setEnviado] = useState<{ protocolo: string; link: string } | null>(null)

  const moto = motos.find((m) => m.id === motoId)
  const compativeis = motoId ? planosDaMoto(motoId) : planos
  const plano = compativeis.find((p) => p.id === planoId)

  function validar(e: number): Erros {
    const r: Erros = {}
    if (e === 0) {
      const nome = dados.nome.trim().replace(/\s+/g, ' ')
      if (nome.length < 5 || !nome.includes(' ')) r.nome = 'Informe nome e sobrenome.'
      if (!cpfValido(dados.cpf)) r.cpf = 'CPF inválido. Confira os números.'
      if (!emailValido(dados.email)) r.email = 'Digite um e-mail válido, como nome@email.com.'
      if (!telefoneValido(dados.telefone)) r.telefone = 'Digite o WhatsApp com DDD, como (85) 99999-9999.'
    }
    if (e === 1 && !(moto && disponivel(moto))) r.moto = 'Escolha uma moto disponível.'
    if (e === 2 && !plano) r.plano = 'Escolha um plano.'
    if (e === 3) {
      if (!retirada) r.datas = 'Toque no dia da retirada da moto.'
      else if (!devolucao) r.datas = 'Agora toque no dia da devolução.'
    }
    if (e === 4 && !aceite) r.aceite = 'Marque que leu e aceita os termos pra continuar.'
    return r
  }

  function avancar() {
    const r = validar(etapa)
    setErros(r)
    if (Object.keys(r).length) {
      setTimeout(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(), 0)
      return
    }
    setDir(1)
    setEtapa((v) => Math.min(ETAPAS.length - 1, v + 1))
  }
  const voltar = (para?: number) => {
    setErros({})
    setDir(-1)
    setEtapa((v) => (para ?? v - 1))
  }

  function enviar() {
    // Revalida tudo antes de abrir o WhatsApp.
    for (let e = 0; e < 5; e++) {
      const r = validar(e)
      if (Object.keys(r).length) {
        setErros(r)
        setDir(-1)
        setEtapa(e)
        return
      }
    }
    if (!moto || !plano || !retirada || !devolucao) return
    const protocolo = gerarProtocolo()
    const msg = [
      'Olá! Tenho interesse em alugar uma motocicleta da VIPLOC Motos.',
      '',
      'DADOS DO CLIENTE:',
      `Nome: ${dados.nome.trim().replace(/\s+/g, ' ')}`,
      `Telefone: ${dados.telefone}`,
      `E-mail: ${dados.email.trim().toLowerCase()}`,
      `CPF (parcial): ${cpfParcial(dados.cpf)}`,
      '',
      'DADOS DA LOCAÇÃO:',
      `Motocicleta: ${nomeMoto(moto)}`,
      `Plano escolhido: ${plano.nome}`,
      `Valor semanal: a partir de ${brl(plano.precoSemanal)}`,
      `Retirada: ${formatarData(retirada)}`,
      `Devolução: ${formatarData(devolucao)} (${diasEntre(retirada, devolucao)} dias)`,
      `Número da solicitação: ${protocolo}`,
      `Termos aceitos: versão ${termos.versao}`,
      '',
      'Gostaria de dar continuidade ao processo de locação. Aguardo o contato da equipe VIPLOC.',
    ].join('\n')
    const link = whatsappLink(msg)
    window.open(link, '_blank', 'noopener')
    // Lead no painel, sem o CPF.
    registrarLead({
      nome: dados.nome.trim(), telefone: dados.telefone, email: dados.email.trim(), interesse: 'alugar', origem: 'formulario_locacao',
      mensagem: `Solicitação ${protocolo}: ${nomeMoto(moto)} · plano ${plano.nome} · retirada ${formatarData(retirada)} · devolução ${formatarData(devolucao)}`,
    })
    setEnviado({ protocolo, link })
  }

  const set = (k: keyof Dados, v: string) => setDados((d) => ({ ...d, [k]: v }))
  const inv = (k: keyof Erros) => (erros[k] ? { 'aria-invalid': true as const, 'aria-describedby': `erro-${k}` } : {})
  const borda = (k: keyof Erros) => (erros[k] ? 'border-bad' : 'border-line-2')

  return (
    <Modal open={open} onClose={onClose} label="Solicitar locação" size="lg">
      <div className="flex flex-col">
        <header className="border-b border-line p-6 pr-16 sm:p-8 sm:pr-16">
          <p className="eyebrow">Solicitar locação</p>
          <h2 className="display mt-2 text-[26px] sm:text-[30px]">{enviado ? 'Solicitação pronta' : ETAPAS[etapa]}</h2>
          {!enviado && (
            <ol className="mt-5 grid grid-cols-6 gap-1.5" aria-label={`Etapa ${etapa + 1} de ${ETAPAS.length}`}>
              {ETAPAS.map((n, i) => (
                <li key={n} className="flex flex-col gap-2">
                  <span className={`h-1.5 rounded-full transition-colors duration-500 ${i <= etapa ? 'bg-gold' : 'bg-line-2'}`} />
                  <span className={`hidden text-[12px] font-bold sm:block ${i === etapa ? 'text-text' : 'text-muted'}`}>
                    {i + 1}. {n}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </header>

        <div className="relative min-h-[360px] overflow-hidden p-6 sm:p-8">
          <AnimatePresence mode="wait" custom={dir} initial={false}>
            <motion.div
              key={enviado ? 'fim' : etapa}
              custom={dir}
              initial={{ opacity: 0, x: dir * 40 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: dir * -40 }}
              transition={{ duration: 0.28, ease: [0.2, 0.7, 0.2, 1] }}
            >
              {enviado ? (
                <div className="flex flex-col items-start gap-5">
                  <span className="flex size-14 items-center justify-center rounded-full bg-ok/15 text-ok">
                    <Check size={28} strokeWidth={3} />
                  </span>
                  <p className="text-lg leading-relaxed text-text-2">
                    Abrimos o WhatsApp com a sua mensagem. <strong className="text-text">Toque em enviar lá no WhatsApp</strong> pra
                    equipe receber.
                  </p>
                  <p className="rounded-xl border border-line bg-panel px-4 py-3 text-[15px]">
                    Número da solicitação: <strong className="font-mono text-gold">{enviado.protocolo}</strong>
                  </p>
                  <a href={enviado.link} target="_blank" rel="noopener" className="btn bg-[#25d366] text-white hover:brightness-110">
                    <WhatsAppIcon size={20} /> Abrir o WhatsApp de novo
                  </a>
                  <p className="text-[14px] text-muted">{config.aviso}</p>
                </div>
              ) : etapa === 0 ? (
                <div className="grid gap-5 sm:grid-cols-2">
                  <Campo id="nome" label="Nome completo" erro={erros.nome} className="sm:col-span-2">
                    <input id="nome" autoComplete="name" value={dados.nome} onChange={(e) => set('nome', e.target.value)} className={`${campo} ${borda('nome')}`} {...inv('nome')} />
                  </Campo>
                  <Campo id="cpf" label="CPF" erro={erros.cpf}>
                    <input
                      id="cpf"
                      inputMode="numeric"
                      placeholder="000.000.000-00"
                      value={dados.cpf}
                      onChange={(e) => set('cpf', mascaraCpf(e.target.value))}
                      className={`${campo} ${borda('cpf')}`}
                      {...inv('cpf')}
                    />
                  </Campo>
                  <Campo id="telefone" label="Telefone / WhatsApp" erro={erros.telefone}>
                    <input
                      id="telefone"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      placeholder="(85) 99999-9999"
                      value={dados.telefone}
                      onChange={(e) => set('telefone', mascaraTelefone(e.target.value))}
                      className={`${campo} ${borda('telefone')}`}
                      {...inv('telefone')}
                    />
                  </Campo>
                  <Campo id="email" label="E-mail" erro={erros.email} className="sm:col-span-2">
                    <input
                      id="email"
                      type="email"
                      autoComplete="email"
                      placeholder="nome@email.com"
                      value={dados.email}
                      onChange={(e) => set('email', e.target.value)}
                      className={`${campo} ${borda('email')}`}
                      {...inv('email')}
                    />
                  </Campo>
                  <p className="text-[13px] text-muted sm:col-span-2">
                    Seus dados não ficam guardados no site. O CPF completo não vai na mensagem do WhatsApp.
                  </p>
                </div>
              ) : etapa === 1 ? (
                <fieldset>
                  <legend className="sr-only">Escolha a motocicleta</legend>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {motos.filter(disponivel).map((m) => (
                      <label key={m.id} className="cursor-pointer">
                        <input
                          type="radio"
                          name="moto"
                          value={m.id}
                          checked={motoId === m.id}
                          onChange={() => {
                            setMotoId(m.id)
                            if (planoId && !planosDaMoto(m.id).some((p) => p.id === planoId)) setPlanoId('')
                          }}
                          className="peer sr-only"
                          {...(erros.moto ? { 'aria-invalid': true } : {})}
                        />
                        <span className="flex gap-4 rounded-2xl border border-line-2 bg-panel p-3 transition peer-checked:border-gold peer-checked:bg-gold/[0.07] peer-checked:shadow-[0_0_0_1px_var(--color-gold)] peer-focus-visible:ring-2 peer-focus-visible:ring-gold/60">
                          <MotoFoto moto={m} controles={false} className="aspect-square w-24 shrink-0 rounded-xl" />
                          <span className="flex min-w-0 flex-col justify-center gap-1">
                            <span className="text-[12px] font-bold uppercase tracking-wider text-muted">{m.marca}</span>
                            <span className="truncate font-display text-lg font-extrabold">{m.modelo}</span>
                            <span className="text-[14px] font-bold text-gold">{brl(m.precoSemanal)}/semana</span>
                            <span className="text-[13px] font-semibold text-ok">
                              {m.unidades.disponiveis} {m.unidades.disponiveis === 1 ? 'disponível' : 'disponíveis'}
                            </span>
                          </span>
                        </span>
                      </label>
                    ))}
                  </div>
                  {motos.some((m) => !disponivel(m)) && (
                    <p className="mt-4 text-[13px] text-muted">Motos sem unidade livre não aparecem aqui.</p>
                  )}
                  <Erro id="moto" msg={erros.moto} />
                </fieldset>
              ) : etapa === 2 ? (
                <fieldset>
                  <legend className="sr-only">Escolha o plano</legend>
                  <div className="grid gap-3 sm:grid-cols-3">
                    {compativeis.map((p) => (
                      <label key={p.id} className="cursor-pointer">
                        <input
                          type="radio"
                          name="plano"
                          value={p.id}
                          checked={planoId === p.id}
                          onChange={() => setPlanoId(p.id)}
                          className="peer sr-only"
                          {...(erros.plano ? { 'aria-invalid': true } : {})}
                        />
                        <span className="flex h-full flex-col gap-2 rounded-2xl border border-line-2 bg-panel p-4 transition peer-checked:border-gold peer-checked:bg-gold/[0.07] peer-checked:shadow-[0_0_0_1px_var(--color-gold)] peer-focus-visible:ring-2 peer-focus-visible:ring-gold/60">
                          <span className="font-display text-lg font-extrabold">{p.nome}</span>
                          <span className="font-display text-2xl font-black text-gold">{brl(p.precoSemanal)}</span>
                          <span className="text-[13px] text-muted">por semana · {p.duracao}</span>
                          <span className="mt-1 text-[13px] text-text-2">{p.condicoes.join(' · ')}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                  <Erro id="plano" msg={erros.plano} />
                  {moto && plano && (
                    <p className="mt-5 rounded-xl border border-line bg-panel px-4 py-3 text-[15px]">
                      <strong>Resumo:</strong> {nomeMoto(moto)} no plano {plano.nome} — {brl(plano.precoSemanal)}/semana.
                    </p>
                  )}
                </fieldset>
              ) : etapa === 3 ? (
                <div className="grid gap-6 sm:grid-cols-[auto_1fr] sm:items-start">
                  <MiniCalendario
                    inicio={retirada}
                    fim={devolucao}
                    invalido={!!erros.datas}
                    onChange={(i, f) => {
                      setRetirada(i)
                      setDevolucao(f)
                      if (i && f) setErros((r) => ({ ...r, datas: undefined }))
                    }}
                  />
                  <div className="flex flex-col gap-3">
                    <DataEscolhida rotulo="Retirada" valor={retirada} ativo={!retirada || !!devolucao} />
                    <DataEscolhida rotulo="Devolução" valor={devolucao} ativo={!!retirada && !devolucao} />
                    {retirada && devolucao && (
                      <p className="rounded-xl border border-gold/30 bg-gold/[0.07] px-4 py-3 text-[15px] font-semibold">
                        {diasEntre(retirada, devolucao)} dias de locação
                      </p>
                    )}
                    <p className="text-[13px] leading-relaxed text-muted">
                      Toque no dia da retirada e depois no dia da devolução. As datas ainda serão confirmadas pela equipe VIPLOC.
                    </p>
                    <Erro id="datas" msg={erros.datas} />
                  </div>
                </div>
              ) : etapa === 4 ? (
                <div className="flex flex-col gap-4">
                  <div tabIndex={0} aria-label="Texto dos termos" className="max-h-64 overflow-y-auto rounded-2xl border border-line bg-night p-5 text-[15px] leading-relaxed text-text-2">
                    <p className="font-display font-extrabold text-text">
                      {termos.titulo} — versão {termos.versao} ({termos.data})
                    </p>
                    {termos.paragrafos.map((t, k) => (
                      <p key={k} className="mt-3">
                        {t}
                      </p>
                    ))}
                  </div>
                  <label className="flex min-h-11 cursor-pointer items-start gap-3 text-[15px]">
                    <input
                      type="checkbox"
                      checked={aceite}
                      onChange={(e) => setAceite(e.target.checked)}
                      className="mt-0.5 size-5 shrink-0 accent-gold"
                      {...inv('aceite')}
                    />
                    <span>Li e aceito os termos e condições de locação (versão {termos.versao}).</span>
                  </label>
                  <Erro id="aceite" msg={erros.aceite} />
                </div>
              ) : (
                <div className="flex flex-col gap-4">
                  <Resumo titulo="Seus dados" onEditar={() => voltar(0)}>
                    <Linha k="Nome" v={dados.nome.trim()} />
                    <Linha k="CPF" v={cpfParcial(dados.cpf)} />
                    <Linha k="Telefone" v={dados.telefone} />
                    <Linha k="E-mail" v={dados.email.trim()} />
                  </Resumo>
                  <Resumo titulo="Locação" onEditar={() => voltar(1)}>
                    <Linha k="Moto" v={moto ? nomeMoto(moto) : ''} />
                    <Linha k="Plano" v={plano?.nome ?? ''} />
                    <Linha k="Valor semanal" v={brl(plano?.precoSemanal)} />
                    <Linha k="Termos" v={`Aceitos — versão ${termos.versao}`} />
                  </Resumo>
                  <Resumo titulo="Datas" onEditar={() => voltar(3)}>
                    <Linha k="Retirada" v={retirada ? formatarData(retirada) : ''} />
                    <Linha k="Devolução" v={devolucao ? formatarData(devolucao) : ''} />
                    <Linha k="Período" v={retirada && devolucao ? `${diasEntre(retirada, devolucao)} dias` : ''} />
                  </Resumo>
                  <p className="flex gap-2 rounded-xl border border-gold/30 bg-gold/[0.06] p-4 text-[14px] leading-relaxed text-text-2">
                    <AlertCircle size={18} className="mt-0.5 shrink-0 text-gold" /> {config.aviso}
                  </p>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {!enviado && (
          <footer className="flex items-center justify-between gap-3 border-t border-line p-4 sm:px-8">
            <button
              type="button"
              onClick={() => voltar()}
              disabled={etapa === 0}
              className="btn-ghost min-h-12 px-5 text-[13px] disabled:invisible"
            >
              <ArrowLeft size={17} /> Voltar
            </button>
            {etapa < ETAPAS.length - 1 ? (
              <button type="button" onClick={avancar} className="btn-gold min-h-12 px-6 text-[13px]">
                Continuar <ArrowRight size={17} />
              </button>
            ) : (
              <button type="button" onClick={enviar} className="btn min-h-12 bg-[#25d366] px-5 text-[12px] text-white hover:brightness-110 sm:text-[13px]">
                <WhatsAppIcon size={19} /> Enviar solicitação pelo WhatsApp
              </button>
            )}
          </footer>
        )}
      </div>
    </Modal>
  )
}

function Campo({ id, label, erro, children, className = '' }: { id: string; label: string; erro?: string; children: ReactNode; className?: string }) {
  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      <label htmlFor={id} className="text-sm font-bold text-text-2">
        {label}
      </label>
      {children}
      <Erro id={id} msg={erro} />
    </div>
  )
}

function Erro({ id, msg }: { id: string; msg?: string }) {
  if (!msg) return null
  return (
    <p id={`erro-${id}`} role="alert" className="mt-2 flex items-center gap-1.5 text-[13px] font-semibold text-bad">
      <AlertCircle size={14} /> {msg}
    </p>
  )
}

function Resumo({ titulo, onEditar, children }: { titulo: string; onEditar: () => void; children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-line bg-panel p-5">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="font-display font-extrabold">{titulo}</h3>
        <button type="button" onClick={onEditar} className="inline-flex min-h-11 items-center gap-1.5 text-[14px] font-bold text-gold hover:underline">
          <Pencil size={14} /> Corrigir
        </button>
      </div>
      <dl className="grid gap-2">{children}</dl>
    </div>
  )
}

function Linha({ k, v }: { k: string; v: string }) {
  return (
    <div className="grid grid-cols-[110px_minmax(0,1fr)] gap-3 text-[15px]">
      <dt className="text-muted">{k}</dt>
      <dd className="m-0 break-words font-semibold">{v}</dd>
    </div>
  )
}

function DataEscolhida({ rotulo, valor, ativo }: { rotulo: string; valor: DataISO | null; ativo: boolean }) {
  return (
    <div className={`rounded-xl border px-4 py-3 transition ${ativo ? 'border-gold/60' : 'border-line'} bg-panel`}>
      <p className="text-[12px] font-bold uppercase tracking-wider text-muted">{rotulo}</p>
      <p className={`mt-0.5 font-display text-lg font-extrabold ${valor ? 'text-text' : 'text-muted'}`}>{valor ? formatarData(valor) : 'Escolha no calendário'}</p>
    </div>
  )
}
