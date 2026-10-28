import { MotionConfig } from 'framer-motion'
import { useState } from 'react'
import { ComoFunciona } from './components/ComoFunciona'
import { Comparativo } from './components/Comparativo'
import { CtaFinal } from './components/CtaFinal'
import { Depoimentos } from './components/Depoimentos'
import { Faq } from './components/Faq'
import { Footer } from './components/Footer'
import { Frota } from './components/Frota'
import { Header } from './components/Header'
import { Hero } from './components/Hero'
import { Intro } from './components/Intro'
import { Localizacao } from './components/Localizacao'
import { Loja } from './components/Loja'
import { Marquee } from './components/Marquee'
import { Orcamento } from './components/Orcamento'
import { Planos } from './components/Planos'
import { Requisitos } from './components/Requisitos'
import { Simulador } from './components/Simulador'
import { Vantagens } from './components/Vantagens'
import { WhatsAppFloat } from './components/WhatsAppFloat'
import type { Plano } from './config'

export default function App() {
  // Plano escolhido nos cards de planos, já selecionado no formulário de orçamento.
  const [plano, setPlano] = useState<Plano['id'] | ''>('')

  return (
    // reducedMotion="user": desliga transformações quando o sistema pede menos movimento.
    <MotionConfig reducedMotion="user">
      <Intro />
      <Header />
      <main>
        <Hero />
        <Vantagens />
        <Frota />
        <Marquee />
        <Loja />
        <Comparativo />
        <Simulador />
        <Planos onEscolher={setPlano} />
        <ComoFunciona />
        <Requisitos />
        <Depoimentos />
        <Marquee reverse />
        <Orcamento plano={plano} onPlano={setPlano} />
        <Localizacao />
        <Faq />
        <CtaFinal />
      </main>
      <Footer />
      <WhatsAppFloat />
    </MotionConfig>
  )
}
