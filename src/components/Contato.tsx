import { motion } from 'framer-motion'
import { AlertCircle, AtSign, Send } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { config, whatsappLink } from '../config'
import { cliqueWhatsApp, registrarLead } from '../lib/leads'
import { emailValido, mascaraTelefone, telefoneValido } from '../lib/validacao'
import { fadeUp, inView, stagger } from './motion'
import { WhatsAppIcon } from './WhatsAppIcon'

type Erros = Partial<Record<'nome' | 'telefone' | 'email' | 'mensagem', string>>

const campo =
  'w-full min-h-13 rounded-xl border bg-night px-4 text-base text-text outline-none transition placeholder:text-[#7c7975] focus:border-gold focus:ring-2 focus:ring-gold/25'

// Formulário de contato: valida e abre o WhatsApp com a mensagem.
export function Contato() {
  const [telefone, setTelefone] = useState('')
  const [erros, setErros] = useState<Erros>({})
  const [link, setLink] = useState<string | null>(null)

  function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const d = new FormData(e.currentTarget)
    const nome = String(d.get('nome') ?? '').trim()
    const email = String(d.get('email') ?? '').trim()
    const mensagem = String(d.get('mensagem') ?? '').trim()
    const r: Erros = {}
    if (nome.length < 2) r.nome = 'Informe seu nome.'
    if (!telefoneValido(telefone)) r.telefone = 'Digite o telefone com DDD.'
    if (email && !emailValido(email)) r.email = 'E-mail inválido.'
    if (mensagem.length < 5) r.mensagem = 'Escreva sua mensagem.'
    setErros(r)
    if (Object.keys(r).length) {
      e.currentTarget.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
      return
    }
    const linhas = [`Olá, VIPLOC! Meu nome é ${nome}.`, '', mensagem, '', `Telefone: ${telefone}`]
    if (email) linhas.push(`E-mail: ${email}`)
    const texto = linhas.join('\n')
    const l = whatsappLink(texto)
    window.open(l, '_blank', 'noopener')
    registrarLead({ nome, telefone, email, interesse: 'outro', origem: 'contato', mensagem })
    setLink(l)
  }

  const inv = (k: keyof Erros) => (erros[k] ? { 'aria-invalid': true as const, 'aria-describedby': `contato-erro-${k}` } : {})
  const borda = (k: keyof Erros) => (erros[k] ? 'border-bad' : 'border-line-2')

  return (
    <section id="contato" aria-labelledby="contato-titulo" className="relative overflow-hidden py-20 lg:py-28">
      <div aria-hidden="true" className="pointer-events-none absolute -top-40 -left-40 size-[520px] rounded-full bg-orange/10 blur-[120px]" />
      <div className="relative mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-[1fr_1.15fr] lg:gap-16">
        <motion.div {...inView} variants={stagger(0, 0.1)} className="flex flex-col gap-6">
          <motion.span variants={fadeUp} className="eyebrow flex items-center gap-3">
            <span className="h-px w-8 bg-gold" aria-hidden="true" /> Contato
          </motion.span>
          <motion.h2 id="contato-titulo" variants={fadeUp} className="display text-[clamp(30px,4.6vw,56px)]">
            Fale com a <span className="gold-text pr-1">VIPLOC</span>
          </motion.h2>
          <motion.p variants={fadeUp} className="max-w-md text-lg leading-relaxed text-muted">
            Tirou a dúvida, já pode solicitar. Ainda não? Manda sua mensagem que a equipe responde pelo WhatsApp.
          </motion.p>
          <motion.div variants={fadeUp} className="flex flex-col gap-3">
            <a href={whatsappLink()} onClick={() => cliqueWhatsApp('contato')} target="_blank" rel="noopener" className="card glint flex min-h-16 items-center gap-4 p-4 transition hover:border-gold/50">
              <span className="flex size-12 items-center justify-center rounded-2xl bg-[#25d366] text-white">
                <WhatsAppIcon size={24} />
              </span>
              <span>
                <span className="block text-[13px] font-bold uppercase tracking-wider text-muted">WhatsApp</span>
                <span className="font-display text-lg font-extrabold">{config.whatsappExibicao}</span>
              </span>
            </a>
            <a href={config.instagram} target="_blank" rel="noopener" className="card glint flex min-h-16 items-center gap-4 p-4 transition hover:border-gold/50">
              <span className="flex size-12 items-center justify-center rounded-2xl bg-gradient-to-br from-orange to-gold text-ink">
                <AtSign size={24} />
              </span>
              <span>
                <span className="block text-[13px] font-bold uppercase tracking-wider text-muted">Instagram</span>
                <span className="font-display text-lg font-extrabold">{config.instagramUsuario}</span>
              </span>
            </a>
          </motion.div>
        </motion.div>

        <motion.form {...inView} variants={fadeUp} noValidate onSubmit={enviar} className="card flex flex-col gap-5 p-6 sm:p-8">
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <label htmlFor="contato-nome" className="text-sm font-bold text-text-2">Nome</label>
              <input id="contato-nome" name="nome" autoComplete="name" className={`${campo} ${borda('nome')}`} {...inv('nome')} />
              <Erro id="nome" msg={erros.nome} />
            </div>
            <div className="flex flex-col gap-2">
              <label htmlFor="contato-telefone" className="text-sm font-bold text-text-2">Telefone</label>
              <input
                id="contato-telefone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="(85) 99999-9999"
                value={telefone}
                onChange={(e) => setTelefone(mascaraTelefone(e.target.value))}
                className={`${campo} ${borda('telefone')}`}
                {...inv('telefone')}
              />
              <Erro id="telefone" msg={erros.telefone} />
            </div>
          </div>
          <div className="flex flex-col gap-2">
            <label htmlFor="contato-email" className="text-sm font-bold text-text-2">
              E-mail <span className="font-medium text-muted">(opcional)</span>
            </label>
            <input id="contato-email" name="email" type="email" autoComplete="email" className={`${campo} ${borda('email')}`} {...inv('email')} />
            <Erro id="email" msg={erros.email} />
          </div>
          <div className="flex flex-col gap-2">
            <label htmlFor="contato-mensagem" className="text-sm font-bold text-text-2">Mensagem</label>
            <textarea id="contato-mensagem" name="mensagem" rows={4} className={`${campo} resize-none py-3 ${borda('mensagem')}`} {...inv('mensagem')} />
            <Erro id="mensagem" msg={erros.mensagem} />
          </div>
          <button type="submit" className="btn-gold w-full">
            <Send size={18} /> Enviar pelo WhatsApp
          </button>
          <div role="status" className="text-center text-[14px] text-muted">
            {link ? (
              <span>
                Mensagem pronta no WhatsApp. Não abriu?{' '}
                <a href={link} target="_blank" rel="noopener" className="font-bold text-gold underline">
                  Abrir de novo
                </a>
              </span>
            ) : (
              'Seus dados não ficam guardados no site.'
            )}
          </div>
        </motion.form>
      </div>
    </section>
  )
}

function Erro({ id, msg }: { id: string; msg?: string }) {
  if (!msg) return null
  return (
    <span id={`contato-erro-${id}`} className="flex items-center gap-1.5 text-[13px] font-semibold text-bad">
      <AlertCircle size={14} /> {msg}
    </span>
  )
}
