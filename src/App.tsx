import { MotionConfig } from 'framer-motion'
import { ComoFunciona } from './components/ComoFunciona'
import { CtaFinal } from './components/CtaFinal'
import { Faq } from './components/Faq'
import { Footer } from './components/Footer'
import { Frota } from './components/Frota'
import { Header } from './components/Header'
import { Hero } from './components/Hero'
import { Intro } from './components/Intro'
import { Localizacao } from './components/Localizacao'
import { Loja } from './components/Loja'
import { Marquee } from './components/Marquee'
import { Numeros } from './components/Numeros'
import { Orcamento } from './components/Orcamento'
import { Planos } from './components/Planos'
import { Vantagens } from './components/Vantagens'
import { WhatsAppFloat } from './components/WhatsAppFloat'

export default function App() {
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
        <Planos />
        <ComoFunciona />
        <Numeros />
        <Orcamento />
        <Marquee reverse />
        <Localizacao />
        <Faq />
        <CtaFinal />
      </main>
      <Footer />
      <WhatsAppFloat />
    </MotionConfig>
  )
}
