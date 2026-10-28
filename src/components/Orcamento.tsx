import { motion } from 'framer-motion'
import { AlertCircle, Send } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { config, planos, whatsappLink, type Plano } from '../config'
import { fadeUp, inView, stagger } from './motion'
import { WhatsAppIcon } from './WhatsAppIcon'

type Props = { plano: Plano['id'] | ''; onPlano: (id: Plano['id'] | '') => void }
type Erros = Partial<Record<'nome' | 'telefone' | 'plano' | 'data' | 'ear', string>>

const campo =
  'w-full min-h-13 rounded-xl border bg-night px-4 text-base text-text placeholder:text-[#8a837e] outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/30'
const rotulo = 'flex flex-col gap-2 text-sm font-bold text-text-2'

const hoje = () => {
  const d = new Date()
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

// Formata enquanto digita: (85) 9 1234-5678
function mascaraTelefone(v: string) {
  const d = v.replace(/\D/g, '').slice(0, 11)
  if (d.length <= 2) return d.length ? `(${d}` : ''
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return `(${d.slice(0, 2)}) ${d.slice(2, 3)} ${d.slice(3, 7)}-${d.slice(7)}`
}

function validar(d: FormData): Erros {
  const e: Erros = {}
  const nome = String(d.get('nome') ?? '').trim()
  if (nome.length < 3) e.nome = 'Digite seu nome completo.'
  const tel = String(d.get('telefone') ?? '').replace(/\D/g, '')
  if (tel.length < 10 || tel.length > 11) e.telefone = 'Digite um WhatsApp válido com DDD.'
  if (!d.get('plano')) e.plano = 'Escolha um plano.'
  const data = String(d.get('data') ?? '')
  if (!data) e.data = 'Escolha a data de retirada.'
  else if (data < hoje()) e.data = 'A data não pode ser no passado.'
  if (!d.get('ear')) e.ear = 'Responda se sua CNH tem EAR.'
  return e
}

function Erro({ id, msg }: { id: string; msg?: string }) {
  if (!msg) return null
  return (
    <span id={id} className="flex items-center gap-1.5 text-[13px] font-semibold text-[#fca5a5]">
      <AlertCircle size={14} /> {msg}
    </span>
  )
}

export function Orcamento({ plano, onPlano }: Props) {
  const [erros, setErros] = useState<Erros>({})
  const [telefone, setTelefone] = useState('')
  // Link pronto do WhatsApp, mostrado também como botão caso o navegador bloqueie a nova aba.
  const [linkPronto, setLinkPronto] = useState<string | null>(null)

  const borda = (k: keyof Erros) => (erros[k] ? 'border-[#f87171]' : 'border-line-2')
  const aria = (k: keyof Erros) => (erros[k] ? { 'aria-invalid': true, 'aria-describedby': `erro-${k}` } : {})

  function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const d = new FormData(form)
    const encontrados = validar(d)
    setErros(encontrados)
    if (Object.keys(encontrados).length) {
      const primeiro = Object.keys(encontrados)[0]
      const el = form.querySelector<HTMLElement>(`[name="${primeiro}"]`)
      el?.focus()
      return
    }
    const nomePlano = planos.find((p) => p.id === d.get('plano'))?.nome ?? ''
    const [a, m, dia] = String(d.get('data')).split('-')
    const linhas = [
      'Olá! Quero solicitar um orçamento na VIP Loc.',
      '',
      `*Nome:* ${String(d.get('nome')).trim()}`,
      `*WhatsApp:* ${d.get('telefone')}`,
      `*Plano:* ${nomePlano}`,
      `*Data de retirada:* ${dia}/${m}/${a}`,
      `*Tenho EAR na CNH:* ${d.get('ear')}`,
    ]
    const msg = String(d.get('mensagem') ?? '').trim()
    if (msg) linhas.push(`*Mensagem:* ${msg}`)
    const link = whatsappLink(linhas.join('\n'))
    window.open(link, '_blank', 'noopener')
    setLinkPronto(link)
  }

  return (
    <section id="orcamento" aria-labelledby="orcamento-titulo" className="relative overflow-hidden">
      <div className="pointer-events-none absolute -top-40 -right-40 size-[520px] rounded-full bg-gold/10 blur-3xl" aria-hidden="true" />
      <div className="relative mx-auto grid max-w-7xl gap-12 px-4 py-20 sm:px-6 lg:grid-cols-[1fr_1.2fr] lg:py-28">
        <motion.div {...inView} variants={stagger(0, 0.1)} className="flex flex-col gap-6">
          <motion.span variants={fadeUp} className="eyebrow">Orçamento</motion.span>
          <motion.h2 id="orcamento-titulo" variants={fadeUp} className="title-display text-[clamp(32px,4.4vw,52px)]">
            Solicite seu <span className="gold-text pr-1">orçamento</span>
          </motion.h2>
          <motion.p variants={fadeUp} className="max-w-md text-[17px] leading-relaxed text-muted">
            Preenche aí rapidinho. Ao enviar, abre o WhatsApp da VIP Loc com tudo pronto, é só apertar enviar.
          </motion.p>
          <motion.a
            variants={fadeUp}
            href={whatsappLink()}
            target="_blank"
            rel="noopener"
            className="inline-flex min-h-11 items-center gap-3 self-start text-[17px] font-bold text-text-2 transition hover:text-gold"
          >
            <span className="flex size-11 items-center justify-center rounded-full bg-[#25d366] text-white">
              <WhatsAppIcon size={22} />
            </span>
            Prefere falar direto? {config.whatsappExibicao}
          </motion.a>
        </motion.div>

        <motion.form
          {...inView}
          variants={fadeUp}
          noValidate
          onSubmit={enviar}
          className="flex flex-col gap-5 rounded-[28px] border border-line bg-card p-6 shadow-[0_40px_80px_-40px_rgba(0,0,0,0.8)] sm:p-9"
        >
          <div className="grid gap-5 sm:grid-cols-2">
            <label className={rotulo}>
              Nome
              <input name="nome" autoComplete="name" placeholder="Seu nome completo" className={`${campo} ${borda('nome')}`} {...aria('nome')} />
              <Erro id="erro-nome" msg={erros.nome} />
            </label>
            <label className={rotulo}>
              WhatsApp
              <input
                name="telefone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="(85) 9 0000-0000"
                value={telefone}
                onChange={(e) => setTelefone(mascaraTelefone(e.target.value))}
                className={`${campo} ${borda('telefone')}`}
                {...aria('telefone')}
              />
              <Erro id="erro-telefone" msg={erros.telefone} />
            </label>
            <label className={rotulo}>
              Plano desejado
              <select
                name="plano"
                value={plano}
                onChange={(e) => onPlano(e.target.value as Plano['id'] | '')}
                className={`${campo} ${borda('plano')}`}
                {...aria('plano')}
              >
                <option value="">Escolha o plano</option>
                {planos.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nome} — {p.valor}
                    {p.periodo}
                  </option>
                ))}
              </select>
              <Erro id="erro-plano" msg={erros.plano} />
            </label>
            <label className={rotulo}>
              Data de retirada
              <input name="data" type="date" min={hoje()} className={`${campo} ${borda('data')} [color-scheme:dark]`} {...aria('data')} />
              <Erro id="erro-data" msg={erros.data} />
            </label>
          </div>

          <fieldset className="flex flex-col gap-2" {...(erros.ear ? { 'aria-describedby': 'erro-ear' } : {})}>
            <legend className="mb-2 text-sm font-bold text-text-2">Sua CNH já tem EAR?</legend>
            <div className="flex gap-2.5">
              {['Sim', 'Não'].map((v) => (
                <label key={v} className="cursor-pointer">
                  <input type="radio" name="ear" value={v} className="peer sr-only" />
                  <span
                    className={`inline-flex min-h-11 min-w-20 items-center justify-center rounded-full border px-5 text-[15px] font-semibold text-text-2 transition peer-checked:border-gold peer-checked:bg-gold peer-checked:text-ink peer-focus-visible:ring-2 peer-focus-visible:ring-gold/50 ${borda('ear')}`}
                  >
                    {v}
                  </span>
                </label>
              ))}
            </div>
            <Erro id="erro-ear" msg={erros.ear} />
          </fieldset>

          <label className={rotulo}>
            Mensagem <span className="font-medium text-muted">(opcional)</span>
            <textarea name="mensagem" rows={3} placeholder="Alguma dúvida ou pedido?" className={`${campo} border-line-2 resize-none py-3`} />
          </label>

          <button type="submit" className="btn-gold w-full">
            <Send size={19} /> Enviar pelo WhatsApp
          </button>
          <div role="status" className="flex min-h-5 flex-col items-center gap-3 text-center text-sm text-muted">
            {linkPronto ? (
              <>
                <span>Mensagem pronta! Se o WhatsApp não abriu sozinho, toque aqui:</span>
                <a
                  href={linkPronto}
                  target="_blank"
                  rel="noopener"
                  className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-[#25d366] px-5 font-bold text-white transition hover:brightness-110"
                >
                  <WhatsAppIcon size={20} /> Abrir o WhatsApp
                </a>
              </>
            ) : (
              'Seus dados vão só pro WhatsApp da VIP Loc.'
            )}
          </div>
        </motion.form>
      </div>
    </section>
  )
}
