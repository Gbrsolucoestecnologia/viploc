import { motion } from 'framer-motion'
import { whatsappLink } from '../config'
import { fadeUp, inView, stagger } from './motion'

// Chamada para a venda financiada de motos.
export function Venda() {
  const link = whatsappLink('Olá! Vim pelo site da VIPLOC e quero saber mais sobre a venda financiada de motos.')
  return (
    <section id="venda" aria-labelledby="venda-titulo" className="vl-venda-sec">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <motion.div {...inView} variants={stagger(0, 0.1)} className="vl-venda">
          <motion.div variants={fadeUp} className="vl-venda-texto">
            <p className="vl-venda-eyebrow">Quer a moto pra você?</p>
            <h2 id="venda-titulo" className="display vl-venda-titulo">
              Também financiamos a venda
            </h2>
            <p className="vl-venda-desc">
              Além da locação, a VIPLOC vende motos com financiamento facilitado. Fale com a equipe e conheça as condições.
            </p>
          </motion.div>
          <motion.div variants={fadeUp} className="vl-venda-acao">
            <a href={link} target="_blank" rel="noopener" className="vl-venda-btn">
              Saiba mais
            </a>
          </motion.div>
        </motion.div>
      </div>
    </section>
  )
}
