import { AnimatePresence, motion } from 'framer-motion'
import { useState, type ReactNode } from 'react'
import { config, linkWhats, linkWhatsAlt } from '../config'
import { montarMensagem, PRESENTES, reais, validar, type Rsvp as Dados } from '../lib/mensagens'
import { confete } from '../lib/particulas'
import { Borboleta } from './Borboleta'
import { PixBox } from './Pix'
import { Secao } from './Secoes'

const INICIAL: Dados = {
  nome: '', adultos: 1, criancas: 0, piscina: false, presente: null, tamanhoRoupa: '', tamanhoCalcado: '',
  outro: '', recado: '', valorCentavos: 0, pixAgora: true,
}

const campo = 'w-full rounded-2xl border-2 border-rosa-claro bg-white/90 px-4 py-3 text-base outline-none transition focus:border-lilas-escuro'

function Rotulo({ children }: { children: ReactNode }) {
  return <p className="mb-2 text-sm font-bold uppercase tracking-wider text-lilas-escuro">{children}</p>
}

function Contador({ rotulo, valor, min, mudar }: { rotulo: string; valor: number; min: number; mudar: (v: number) => void }) {
  return (
    <div className="flex items-center justify-between rounded-2xl bg-white/80 px-4 py-2">
      <span className="font-bold">{rotulo}</span>
      <div className="flex items-center gap-3">
        <button type="button" aria-label={`Menos ${rotulo}`} disabled={valor <= min} onClick={() => mudar(valor - 1)}
          className="grid h-10 w-10 place-items-center rounded-full bg-rosa-claro text-xl font-bold disabled:opacity-40">−</button>
        <span className="w-6 text-center text-xl font-bold tabular-nums">{valor}</span>
        <button type="button" aria-label={`Mais ${rotulo}`} onClick={() => mudar(Math.min(30, valor + 1))}
          className="grid h-10 w-10 place-items-center rounded-full bg-lilas text-xl font-bold text-white">+</button>
      </div>
    </div>
  )
}

function Opcao({ ativo, onClick, children }: { ativo: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={ativo}
      className={`rounded-2xl border-2 px-3 py-3 font-bold transition ${ativo ? 'border-lilas-escuro bg-gradient-to-br from-rosa-claro to-lilas/50 shadow-md' : 'border-rosa-claro bg-white/80'}`}>
      {children}
    </button>
  )
}

export function Rsvp() {
  const [d, setD] = useState<Dados>(INICIAL)
  const [erros, setErros] = useState<ReturnType<typeof validar>>({})
  const [previa, setPrevia] = useState(false)
  const set = <K extends keyof Dados>(k: K, v: Dados[K]) => { setD((x) => ({ ...x, [k]: v })); setErros((e) => ({ ...e, [k === 'valorCentavos' ? 'valor' : k]: undefined })) }

  const confirmar = () => {
    const e = validar(d)
    setErros(e)
    if (Object.keys(e).length) {
      document.getElementById(`campo-${Object.keys(e)[0]}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }
    confete()
    setPrevia(true)
  }

  const mensagem = montarMensagem(d)
  const [copiada, setCopiada] = useState(false)
  const copiarMensagem = async () => {
    try { await navigator.clipboard.writeText(mensagem) } catch {
      const t = document.createElement('textarea'); t.value = mensagem; t.style.position = 'fixed'; t.style.opacity = '0'
      document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove()
    }
    setCopiada(true); setTimeout(() => setCopiada(false), 3000)
  }
  const numeroVisivel = `(${config.whatsapp.slice(2, 4)}) ${config.whatsapp.slice(4, 9)}-${config.whatsapp.slice(9)}`

  return (
    <Secao id="confirmar" titulo="Confirme sua presença">
      <div className="vidro space-y-5 rounded-[2rem] p-5">
        <div id="campo-nome">
          <Rotulo>Seu nome ou da família *</Rotulo>
          <input className={campo} value={d.nome} onChange={(e) => set('nome', e.target.value)} placeholder="Ex.: Família Souza" autoComplete="name" maxLength={80} />
          {erros.nome && <p className="mt-1 text-sm font-semibold text-rosa-forte">{erros.nome}</p>}
        </div>

        <div id="campo-adultos" className="space-y-2">
          <Rotulo>Quantas pessoas?</Rotulo>
          <Contador rotulo="Adultos" valor={d.adultos} min={1} mudar={(v) => set('adultos', v)} />
          <Contador rotulo="Crianças" valor={d.criancas} min={0} mudar={(v) => set('criancas', v)} />
          {erros.adultos && <p className="text-sm font-semibold text-rosa-forte">{erros.adultos}</p>}
        </div>

        <div>
          <Rotulo>Vai usar a piscina? 🏊</Rotulo>
          <div className="grid grid-cols-2 gap-2">
            <Opcao ativo={d.piscina} onClick={() => set('piscina', true)}>Sim! 💦</Opcao>
            <Opcao ativo={!d.piscina} onClick={() => set('piscina', false)}>Não</Opcao>
          </div>
        </div>

        <div>
          <Rotulo>Escolha do presente 🎁</Rotulo>
          <p className="-mt-1 mb-2 text-sm text-uva/70">Fica a seu critério, é só um carinho 💜</p>
          <div className="grid grid-cols-3 gap-2">
            {PRESENTES.map((p) => (
              <button key={p.id} type="button" aria-pressed={d.presente === p.id} onClick={() => set('presente', d.presente === p.id ? null : p.id)}
                className={`flex flex-col items-center gap-1 rounded-2xl border-2 px-1 py-3 text-xs font-bold transition ${d.presente === p.id ? 'scale-[1.03] border-lilas-escuro bg-gradient-to-br from-rosa-claro to-lilas/50 shadow-md' : 'border-rosa-claro bg-white/80'}`}>
                <span className="text-3xl">{p.icone}</span>{p.nome}
              </button>
            ))}
          </div>

          <AnimatePresence mode="wait">
            {d.presente === 'roupinha' && (
              <motion.div key="r" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                <p className="mt-3 text-sm font-semibold text-rosa-forte">💡 Roupas {config.tamanhoRoupa}</p>
                <input className={`${campo} mt-2`} value={d.tamanhoRoupa} onChange={(e) => set('tamanhoRoupa', e.target.value)} placeholder="Tamanho (opcional)" maxLength={20} />
              </motion.div>
            )}
            {d.presente === 'calcados' && (
              <motion.div key="f" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                <p className="mt-3 text-sm font-semibold text-rosa-forte">💡 Calçados {config.tamanhoCalcado}</p>
                <input className={`${campo} mt-2`} value={d.tamanhoCalcado} onChange={(e) => set('tamanhoCalcado', e.target.value)} placeholder="Número (opcional)" maxLength={20} />
              </motion.div>
            )}
            {d.presente === 'surpresa' && (
              <motion.div key="s" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                <input className={`${campo} mt-3`} value={d.outro} onChange={(e) => set('outro', e.target.value)} placeholder="Conte o que vai levar (opcional)" maxLength={120} />
              </motion.div>
            )}
            {d.presente === 'pix' && (
              <motion.div key="p" id="campo-valor" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="space-y-3 overflow-hidden pt-3">
                <div>
                  <Rotulo>Valor do presente (R$) *</Rotulo>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 font-bold text-lilas-escuro">R$</span>
                    <input className={`${campo} pl-12 text-lg font-bold`} inputMode="numeric" placeholder="0,00"
                      value={d.valorCentavos ? reais(d.valorCentavos) : ''}
                      onChange={(e) => set('valorCentavos', Math.min(99999999, Number(e.target.value.replace(/\D/g, '')) || 0))} />
                  </div>
                  {erros.valor && <p className="mt-1 text-sm font-semibold text-rosa-forte">{erros.valor}</p>}
                </div>
                <PixBox centavos={d.valorCentavos} />
                <div className="grid gap-2">
                  <Opcao ativo={d.pixAgora} onClick={() => set('pixAgora', true)}>Vou fazer o Pix agora ✅</Opcao>
                  <Opcao ativo={!d.pixAgora} onClick={() => set('pixAgora', false)}>Vou fazer em outro momento ⏳</Opcao>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div>
          <Rotulo>Recadinho para a {config.crianca} 💌</Rotulo>
          <textarea className={`${campo} min-h-24 resize-none`} value={d.recado} onChange={(e) => set('recado', e.target.value)} placeholder="Escreva algo carinhoso (opcional)" maxLength={500} />
        </div>

        <button type="button" onClick={confirmar} className="botao w-full py-4 text-lg">Confirmar presença 🦋</button>
      </div>

      <AnimatePresence>
        {previa && (
          <motion.div className="fixed inset-0 z-[70] flex items-end justify-center bg-uva/50 p-3 backdrop-blur-sm sm:items-center"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setPrevia(false)}>
            <motion.div role="dialog" aria-modal aria-label="Prévia da mensagem"
              className="relative max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-[2rem] bg-perola p-5 shadow-2xl"
              initial={{ y: 60, scale: .96 }} animate={{ y: 0, scale: 1 }} exit={{ y: 60 }} onClick={(e) => e.stopPropagation()}>
              <div className="absolute -top-1 left-4"><Borboleta tamanho={40} /></div>
              <div className="absolute right-4 top-2"><Borboleta tamanho={30} velocidade={0.36} /></div>
              <h3 className="mt-4 text-center font-script text-4xl text-lilas-escuro">Sua mensagem vai ficar assim 🦋</h3>
              <div className="mt-3 whitespace-pre-wrap rounded-2xl rounded-tl-sm bg-[#DCF8C6] p-4 text-[15px] leading-relaxed text-[#1f2c34] shadow-inner">
                {mensagem.split(/(\*[^*\n]+\*)/g).map((t, i) => t.startsWith('*') && t.endsWith('*') ? <strong key={i}>{t.slice(1, -1)}</strong> : t)}
              </div>
              <div className="mt-4 grid gap-2">
                <a href={`https://wa.me/${config.whatsapp}`} target="_blank" rel="noreferrer" onClick={copiarMensagem} className="botao py-4 text-lg" style={{ background: "#25D366" }}>Enviar no WhatsApp 💬</a>
                <p className="-mt-1 text-center text-sm font-semibold text-rosa-forte">{copiada ? 'Mensagem copiada! ✅ No WhatsApp, é só colar e enviar 💜' : 'Ao tocar, a mensagem é copiada: no WhatsApp, é só colar e enviar 💜'}</p>
                <div className="rounded-2xl bg-rosa-claro/60 p-3 text-center text-sm">
                  <p className="font-semibold">O WhatsApp não abriu?</p>
                  <a href={linkWhats(mensagem)} target="_blank" rel="noreferrer" className="botao-claro mt-2 w-full">💬 Abrir com a mensagem já escrita</a>
                  <a href={linkWhatsAlt(mensagem)} target="_blank" rel="noreferrer" className="botao-claro mt-2 w-full">💬 Tentar de outro jeito</a>
                  <p className="mt-2 text-uva/80">Ou copie e envie você mesmo:</p>
                  <p className="mt-1 text-uva/80">Envie para <strong className="select-all whitespace-nowrap">{numeroVisivel}</strong></p>
                  <button type="button" onClick={copiarMensagem} className="botao-claro mt-2 w-full">{copiada ? 'Mensagem copiada! ✅' : '📋 Copiar mensagem'}</button>
                </div>
                <button type="button" onClick={() => setPrevia(false)} className="botao-claro">✏️ Editar</button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </Secao>
  )
}
