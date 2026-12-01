import { motion } from 'framer-motion'
import { fadeUp, inView, stagger } from './motion'

// Faixa "Sem consulta ao SPC e Serasa", com as logos riscadas.
const selos = [
  { src: '/img/selos/serasa.png', alt: 'Serasa' },
  { src: '/img/selos/spc-brasil.png', alt: 'SPC Brasil' },
]
const tags = ['Aprovamos negativados', 'Opção de compra', 'Até 12x no cartão']

export function SemConsulta() {
  return (
    <section id="sem-consulta" aria-labelledby="semconsulta-titulo" className="vl-semconsulta-sec">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <motion.div {...inView} variants={stagger(0, 0.1)} className="vl-semconsulta">
          <motion.div variants={fadeUp} className="vl-semconsulta-texto">
            <p className="eyebrow">Aprovação facilitada</p>
            <h2 id="semconsulta-titulo" className="display vl-semconsulta-titulo">
              Sem consulta ao <span className="gold-text pr-1">SPC e Serasa</span>
            </h2>
            <p className="vl-semconsulta-desc">
              Não consultamos SPC nem Serasa e aprovamos negativados. Parcelamento em até 12x no cartão de crédito.
            </p>
            <ul className="vl-semconsulta-tags">
              {tags.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </motion.div>
          <motion.div variants={fadeUp} className="vl-semconsulta-logos">
            {selos.map((s) => (
              <figure key={s.src} className="vl-selo">
                <span className="vl-selo-logo">
                  <img src={s.src} alt={s.alt} loading="lazy" />
                </span>
                <figcaption>Não consultamos</figcaption>
              </figure>
            ))}
          </motion.div>
        </motion.div>
      </div>
    </section>
  )
}
