import { motion } from 'framer-motion'
import type { MouseEvent } from 'react'
import { whatsappLink } from '../config'
import { fadeUp, inView, stagger } from './motion'

// "Compramos sua moto": a VIPLOC compra a moto do cliente, com avaliação na loja e pagamento no PIX.
const mensagem = 'Olá! Vim pelo site da VIPLOC e quero vender minha moto. Gostaria de agendar uma visita para avaliação.\n\nModelo:\nAno:\nQuilometragem:'

const vantagens = ['Avaliação feita na loja', 'Pagamento no PIX', 'Agendamento rápido pelo WhatsApp']

const passos = [
  { n: '1', titulo: 'Agende a visita', texto: 'Chame a gente no WhatsApp e marque o melhor horário.' },
  { n: '2', titulo: 'Avaliação na loja', texto: 'Traga a moto e o documento para a avaliação.' },
  { n: '3', titulo: 'Receba no PIX', texto: 'Negócio fechado, o pagamento é no PIX.' },
]

export function Compramos() {
  return (
    <section id="compramos" aria-labelledby="compramos-titulo" className="vl-cp-sec">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <motion.div {...inView} variants={stagger(0, 0.1)} className="vl-cp">
          <div className="vl-cp-topo">
            <motion.div variants={fadeUp} className="vl-cp-texto">
              <span className="vl-cp-selo">Quer vender sua moto?</span>
              <h2 id="compramos-titulo" className="display vl-cp-titulo">
                Compramos <span className="vl-cp-ouro">sua moto</span>
              </h2>
              <p className="vl-cp-desc">
                Traga sua moto para uma avaliação na loja. Fechou negócio, você recebe no <strong>PIX</strong>.
              </p>
              <ul className="vl-cp-check">
                {vantagens.map((v) => (
                  <li key={v}>{v}</li>
                ))}
              </ul>
              <a href={whatsappLink(mensagem)} target="_blank" rel="noopener" className="vl-cp-btn">
                Agendar visita para avaliação
              </a>
            </motion.div>
            <motion.div variants={fadeUp} className="vl-cp-visual">
              <img src="/img/motos/cg160-start-vermelha.webp" alt="Moto na loja VIPLOC" loading="lazy" decoding="async" />
              <span className="vl-cp-tag">Avaliação na loja</span>
              <div className="vl-cp-pix">
                <span className="vl-cp-pix-sigla" aria-hidden="true">
                  PIX
                </span>
                <span className="vl-cp-pix-txt">
                  <strong>Pagamento no PIX</strong>
                  <span>Fechou negócio, recebeu</span>
                </span>
              </div>
            </motion.div>
          </div>
          <ol className="vl-cp-passos">
            {passos.map((p) => (
              <motion.li key={p.n} variants={fadeUp} className={`vl-cp-passo${p.n === '3' ? ' vl-cp-passo-pix' : ''}`}>
                <span className="vl-cp-num" aria-hidden="true">
                  {p.n}
                </span>
                <div>
                  <h3>{p.titulo}</h3>
                  <p>{p.texto}</p>
                </div>
              </motion.li>
            ))}
          </ol>
        </motion.div>
      </div>
    </section>
  )
}

// Faixa que aparece no fim da seção de planos e leva até "Compramos sua moto".
export function CompramosFaixa() {
  const irPara = (e: MouseEvent<HTMLAnchorElement>) => {
    const alvo = document.getElementById('compramos')
    if (!alvo) return
    e.preventDefault()
    window.scrollTo({ top: alvo.getBoundingClientRect().top + window.scrollY - 80, behavior: 'smooth' })
  }
  return (
    <motion.a {...inView} variants={fadeUp} href="#compramos" onClick={irPara} className="vl-cp-faixa">
      <span className="vl-cp-faixa-icone" aria-hidden="true">
        PIX
      </span>
      <span className="vl-cp-faixa-texto">
        <strong>Tem moto? Compramos sua moto!</strong>
        <span>Avaliação na loja e pagamento no PIX.</span>
      </span>
      <span className="vl-cp-faixa-btn">Agendar avaliação</span>
    </motion.a>
  )
}
