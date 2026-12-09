import { MotionConfig } from 'framer-motion'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { AcoesContext, type Legal as QualLegal } from './components/acoes'
import { AvisoDemo } from './components/AvisoDemo'
import { ComoFunciona } from './components/ComoFunciona'
import { Clientes } from './components/Clientes'
import { Compramos } from './components/Compramos'
import { Contato } from './components/Contato'
import { Disponibilidade } from './components/Disponibilidade'
import { Estrutura } from './components/Estrutura'
import { Footer } from './components/Footer'
import { Frota } from './components/Frota'
import { Header } from './components/Header'
import { Hero } from './components/Hero'
import { Intro } from './components/Intro'
import { Legal } from './components/Legal'
import { MotoDetalhes } from './components/MotoDetalhes'
import { PonteChat } from './components/PonteChat'
import { Planos } from './components/Planos'
import { SemConsulta } from './components/SemConsulta'
import { Solicitacao } from './components/Solicitacao'
import { Venda } from './components/Venda'
import { Olx } from './components/Olx'
import { EspecialNatal, NATAL, Neve } from './components/Natal'
import { WhatsAppFloat } from './components/WhatsAppFloat'
import { carregarConteudo, conteudo } from './lib/conteudo'

export default function App() {
  const [solicitacao, setSolicitacao] = useState<{ aberta: boolean; vez: number; pre: { motoId?: string; planoId?: string } }>({ aberta: false, vez: 0, pre: {} })
  const [motoAberta, setMotoAberta] = useState<string | null>(null)
  const [legal, setLegal] = useState<QualLegal | null>(null)
  // Conteúdo do painel: quando chega, o App redesenha com os dados novos.
  const [, setVersao] = useState(0)
  useEffect(() => {
    carregarConteudo().then((mudou) => mudou && setVersao((v) => v + 1))
  }, [])

  const alugar = useCallback((pre: { motoId?: string; planoId?: string } = {}) => {
    setMotoAberta(null)
    setSolicitacao((s) => ({ aberta: true, vez: s.vez + 1, pre }))
  }, [])
  const acoes = useMemo(() => ({ alugar, verMoto: setMotoAberta, abrirLegal: setLegal }), [alugar])
  const fecharSolicitacao = useCallback(() => setSolicitacao((s) => ({ ...s, aberta: false })), [])
  const fecharMoto = useCallback(() => setMotoAberta(null), [])
  const fecharLegal = useCallback(() => setLegal(null), [])

  return (
    // reducedMotion="user": desliga movimentos quando o sistema pede menos animação.
    <MotionConfig reducedMotion="user">
      <AcoesContext.Provider value={acoes}>
        {conteudo.preview && (
          <div role="note" className="fixed inset-x-0 bottom-0 z-[60] bg-orange px-4 py-2 text-center text-[13px] font-bold text-ink">
            Pré-visualização do rascunho — ainda não publicado
          </div>
        )}
        <Intro />
        <Header />
        <main>
          <Hero />
          <AvisoDemo />
          {NATAL && <EspecialNatal />}
          <Frota />
          <Disponibilidade />
          <Planos />
          <Compramos />
          <SemConsulta />
          <Venda />
          <Olx />
          <ComoFunciona />
          <Clientes />
          <Estrutura />
          <Contato />
        </main>
        <Footer />
        <WhatsAppFloat />
        {NATAL && <Neve />}
        <MotoDetalhes motoId={motoAberta} onClose={fecharMoto} onAlugar={(id) => alugar({ motoId: id })} />
        <Solicitacao key={solicitacao.vez} open={solicitacao.aberta} onClose={fecharSolicitacao} inicial={solicitacao.pre} />
        <Legal qual={legal} onClose={fecharLegal} />
        <PonteChat />
      </AcoesContext.Provider>
    </MotionConfig>
  )
}
