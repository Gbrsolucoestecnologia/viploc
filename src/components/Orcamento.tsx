import { motion } from 'framer-motion'
import { Send } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { config, whatsappLink } from '../config'
import { frota } from '../data/frota'
import { planos } from '../data/planos'
import { fadeUp, inView, stagger } from './motion'
import { WhatsAppIcon } from './WhatsAppIcon'

const campo =
  'w-full min-h-13 rounded-xl border border-line-2 bg-night px-4 text-base text-text placeholder:text-[#78716c] outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/30'
const rotulo = 'flex flex-col gap-2 text-sm font-bold text-text-2'

// Formulário de orçamento: monta a mensagem e abre o WhatsApp da loja.
export function Orcamento() {
  const [enviado, setEnviado] = useState(false)

  function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const d = new FormData(e.currentTarget)
    const linhas = [
      'Olá! Quero um orçamento de locação na VIP Loc.',
      '',
      `*Nome:* ${d.get('nome')}`,
      `*WhatsApp:* ${d.get('telefone')}`,
      `*Plano:* ${d.get('plano')}`,
      `*Moto de interesse:* ${d.get('moto')}`,
      `*Vou usar pra:* ${d.get('uso')}`,
    ]
    const obs = String(d.get('mensagem') ?? '').trim()
    if (obs) linhas.push(`*Observações:* ${obs}`)
    window.open(whatsappLink(linhas.join('\n')), '_blank', 'noopener')
    setEnviado(true)
  }

  return (
    <section id="orcamento" aria-labelledby="orcamento-titulo" className="relative overflow-hidden border-t border-line">
      <div className="pointer-events-none absolute -top-40 -right-40 size-[520px] rounded-full bg-gold/10 blur-3xl" aria-hidden="true" />
      <div className="relative mx-auto grid max-w-7xl gap-12 px-4 py-20 sm:px-6 lg:grid-cols-[1fr_1.15fr] lg:py-28">
        <motion.div {...inView} variants={stagger(0, 0.1)} className="flex flex-col gap-6">
          <motion.span variants={fadeUp} className="eyebrow">Orçamento</motion.span>
          <motion.h2 id="orcamento-titulo" variants={fadeUp} className="title-display text-[clamp(32px,4.4vw,52px)]">
            Solicite seu <span className="gold-text pr-1">orçamento</span> em 1 minuto
          </motion.h2>
          <motion.p variants={fadeUp} className="max-w-md text-[17px] leading-relaxed text-muted">
            Preencha rapidinho e a mensagem já vai pronta pro nosso WhatsApp. A gente responde com valores e disponibilidade.
          </motion.p>
          <motion.a
            variants={fadeUp}
            href={whatsappLink()}
            target="_blank"
            rel="noopener"
            className="inline-flex items-center gap-3 self-start text-[17px] font-bold text-text-2 transition hover:text-gold"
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
          onSubmit={enviar}
          className="flex flex-col gap-5 rounded-[28px] border border-line bg-card p-6 shadow-[0_40px_80px_-40px_rgba(0,0,0,0.8)] sm:p-9"
        >
          <div className="grid gap-5 sm:grid-cols-2">
            <label className={rotulo}>
              Seu nome
              <input name="nome" required autoComplete="name" placeholder="Como você se chama?" className={campo} />
            </label>
            <label className={rotulo}>
              WhatsApp
              <input name="telefone" required type="tel" inputMode="tel" autoComplete="tel" placeholder="(85) 9 0000-0000" className={campo} />
            </label>
            <label className={rotulo}>
              Plano
              <select name="plano" className={campo} defaultValue={planos.find((p) => p.destaque)?.nome}>
                {planos.map((p) => (
                  <option key={p.nome}>{p.nome}</option>
                ))}
                <option>Ainda não sei</option>
              </select>
            </label>
            <label className={rotulo}>
              Moto de interesse
              <select name="moto" className={campo} defaultValue="Qualquer uma disponível">
                <option>Qualquer uma disponível</option>
                {frota.map((m) => (
                  <option key={m.modelo}>{m.modelo}</option>
                ))}
              </select>
            </label>
          </div>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-bold text-text-2">Vai usar a moto pra quê?</legend>
            <div className="flex flex-wrap gap-2.5">
              {['Entregas', 'Corridas', 'Os dois', 'Uso pessoal'].map((u, i) => (
                <label key={u} className="cursor-pointer">
                  <input type="radio" name="uso" value={u} defaultChecked={i === 0} className="peer sr-only" />
                  <span className="inline-flex min-h-11 items-center rounded-full border border-line-2 px-4 text-[15px] font-semibold text-text-2 transition peer-checked:border-gold peer-checked:bg-gold peer-checked:text-ink peer-focus-visible:ring-2 peer-focus-visible:ring-gold/50">
                    {u}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <label className={rotulo}>
            Alguma observação? <span className="font-medium text-muted">(opcional)</span>
            <textarea name="mensagem" rows={3} placeholder="Ex.: quero retirar ainda esta semana" className={`${campo} resize-none py-3`} />
          </label>
          <button type="submit" className="btn-gold w-full">
            <Send size={19} /> Enviar pelo WhatsApp
          </button>
          <p role="status" className="min-h-5 text-center text-sm text-muted">
            {enviado ? 'Pronto! Se o WhatsApp não abriu, toque no botão de novo.' : 'Seus dados vão só pro WhatsApp da VIP Loc.'}
          </p>
        </motion.form>
      </div>
    </section>
  )
}
