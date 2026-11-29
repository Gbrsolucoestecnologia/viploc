// ============================================================
//  DADOS DO CONVITE — edite tudo por aqui 🦋
//  Tudo entre [colchetes] ainda precisa ser preenchido.
//  Caminhos de imagem SEM barra inicial (funciona na Vercel e no GitHub Pages).
// ============================================================

export const config = {
  crianca: 'Cecília',
  nomeCompleto: 'Cecília Sousa',
  idade: '1 aninho',

  data: '09/01/2027', // DD/MM/AAAA
  horario: '09:30', // a partir das
  duracaoHoras: 4, // usado no arquivo da agenda (.ics)

  local: 'Espaço do Edinho',
  endereco: 'Espaço do Edinho, nº 56',
  googleMaps: '[link do Google Maps]',
  waze: '[link do Waze]',

  whatsapp: '5585994286018', // número que recebe as confirmações (DDI+DDD+número)

  pix: {
    chave: 'cdd2c8b5-b16b-4391-956b-1774a1b79204', // chave aleatória (lida do QR Code enviado)
    recebedor: 'Elderlandia Maria de Sousa', // até 25 letras
    cidade: 'Fortaleza', // até 15 letras
  },

  artePix: 'pix-convite.webp', // arte do Pix (o QR com valor é desenhado por cima)

  confirmarAte: '[DD/MM]',

  // Sugestões de tamanho exibidas no formulário
  tamanhoRoupa: 'a partir do nº 2',
  tamanhoCalcado: 'a partir do nº 20',

  fotoCabecalho: 'cecilia.webp',
  galeriaLocal: [
    { src: 'local/01.webp', alt: 'Área da piscina decorada' },
    // { src: 'local/02.webp', alt: 'Salão' },
  ],

  // Seção "Meu primeiro ano" — mude ativo para true e coloque as fotos em public/primeiro-ano/
  primeiroAno: {
    ativo: false,
    fotos: Array.from({ length: 12 }, (_, i) => ({
      mes: i + 1,
      src: `primeiro-ano/${String(i + 1).padStart(2, '0')}.webp`,
      legenda: '',
    })),
  },

  musica: true, // caixinha de música (gerada no navegador, sem arquivo)
}

// ---------- utilitários derivados (não precisa editar) ----------
export function dataDaFesta(): Date {
  const [d, m, a] = config.data.split('/').map(Number)
  const [h, min] = config.horario.split(':').map(Number)
  return new Date(a, m - 1, d, h || 0, min || 0)
}

export const preenchido = (v: string) => !!v && !v.startsWith('[')

// Link principal (wa.me) e alternativo (api.whatsapp.com) — cada celular se dá melhor com um
export const linkWhats = (texto: string) =>
  `https://wa.me/${config.whatsapp}?text=${encodeURIComponent(texto.normalize('NFC'))}`
export const linkWhatsAlt = (texto: string) =>
  `https://api.whatsapp.com/send?phone=${config.whatsapp}&text=${encodeURIComponent(texto.normalize('NFC'))}`

// Dentro de um iframe (claude.ai) precisa de nova aba; no arquivo/site próprio, mesma janela funciona em mais celulares
export const alvoLink = typeof window !== 'undefined' && window.self !== window.top ? '_blank' : '_self'
