// ============================================================
//  DADOS DO CONVITE — edite tudo por aqui 🦋
//  Tudo entre [colchetes] ainda precisa ser preenchido.
//  Caminhos de imagem SEM barra inicial (funciona na Vercel e no GitHub Pages).
// ============================================================

export const config = {
  crianca: 'Cecília',
  idade: '1 aninho',

  // EXEMPLO — troque pela data e horário reais (formato DD/MM/AAAA e HH:MM)
  data: '20/12/2026',
  horario: '16:00',
  duracaoHoras: 4, // usado no arquivo da agenda (.ics)

  local: '[Nome do espaço]',
  endereco: '[Endereço completo]',
  googleMaps: '[link do Google Maps]',
  waze: '[link do Waze]',

  whatsapp: '5585994286018', // número que recebe as confirmações (DDI+DDD+número)

  pix: {
    chave: '[chave]', // CPF, telefone (+5585...), e-mail ou chave aleatória
    recebedor: '[nome]', // até 25 letras
    cidade: '[cidade]', // até 15 letras
  },

  confirmarAte: '[DD/MM]',

  // Sugestões de tamanho exibidas no formulário
  tamanhoRoupa: '1 / 2',
  tamanhoFralda: 'G / XG',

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

export const linkWhats = (texto: string) =>
  `https://wa.me/${config.whatsapp}?text=${encodeURIComponent(texto)}`
