import { useCallback, useState } from 'react'
import { Fundo } from './components/Fundo'
import { Intro } from './components/Intro'
import { Rsvp } from './components/Rsvp'
import { BotoesFlutuantes, Cabecalho, Contagem, Galeria, Informacoes, Piscina, PrimeiroAno, Rodape } from './components/Secoes'
import { config } from './config'
import { pararMusica, tocarMusica } from './lib/musica'

export default function App() {
  const [intro, setIntro] = useState(true)
  const [som, setSom] = useState(false)

  const abrir = useCallback(() => setIntro(false), [])
  const iniciarSom = useCallback(() => {
    if (config.musica) { tocarMusica(); setSom(true) }
  }, [])

  const alternarSom = () => {
    if (som) pararMusica(); else tocarMusica()
    setSom(!som)
  }

  return (
    <>
      <Fundo />
      {intro && <Intro onAbrir={abrir} aoClicar={iniciarSom} />}
      <main aria-hidden={intro}>
        <Cabecalho />
        <Contagem />
        <Informacoes />
        <Piscina />
        <Galeria />
        <PrimeiroAno />
        <Rsvp />
        <Rodape />
      </main>
      {!intro && <BotoesFlutuantes som={som} alternarSom={alternarSom} />}
    </>
  )
}
