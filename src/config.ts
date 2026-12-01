// ============================================================
//  VIPLOC Motos — dados gerais do site.
//  A frota fica em src/data/motos.ts, os planos em src/data/planos.ts
//  e os termos/política em src/data/termos.ts.
//  O que está entre [colchetes] ainda precisa ser fornecido pela VIPLOC.
// ============================================================

export const config = {
  // Enquanto true, o site mostra a faixa "Conteúdo demonstrativo".
  // Mude para false quando motos, planos e valores forem os oficiais.
  modoDemonstracao: false,

  nome: 'VIPLOC Motos',
  whatsapp: '5585992718458', // 55 + DDD + número
  whatsappExibicao: '(85) 99271-8458',
  instagram: 'https://www.instagram.com/viplocoficial/',
  instagramUsuario: '@viplocoficial',
  // Página da loja na OLX (anúncios de motos à venda). Vazio = botão mostra "em breve".
  olx: 'https://www.olx.com.br/perfil/viploc-cd864df2' as string,

  endereco: 'Rua Oscar França, 3877',
  cidade: 'Fortaleza, CE',
  // Link do Google Maps da loja (opcional). Sem ele, a busca usa o endereço acima.
  mapaLink: '',
  horarios: ['Segunda a sexta, das 8h às 18h', 'Sábado, das 8h às 13h'],

  intro: { frase: 'Sua liberdade começa aqui.' },
  hero: {
    titulo: 'Sua próxima moto está aqui.',
    subtitulo: 'Alugue sua moto por semana, tenha mais liberdade para trabalhar e conte com a praticidade que você precisa.',
    imagem: '/img/fachada-loja.webp',
    // No celular (tela em pé), a foto inteira da fachada; some se o painel trocar o banner.
    imagemCelular: '/img/fachada-loja-vertical.webp' as string,
    video: '',
  },
  sobre: {
    texto:
      'A VIPLOC Motos nasceu para oferecer mais praticidade, mobilidade e oportunidades para quem precisa de uma motocicleta. Nosso objetivo é facilitar o acesso à locação, proporcionando uma experiência simples, rápida e transparente.',
    diferenciais: [
      { titulo: 'Locação semanal', texto: 'Planos por semana, pensados pra quem precisa da moto pra trabalhar.' },
      { titulo: 'Atendimento direto', texto: 'Fale com a equipe pelo WhatsApp do começo ao fim.' },
      { titulo: 'Loja física', texto: 'Estrutura própria em Fortaleza pra atender e entregar a moto.' },
    ],
  },
  // Fotos da estrutura. Sem `foto`, aparece o espaço reservado.
  estrutura: [
    { titulo: 'Fachada', foto: '/img/fachada-loja-galeria.webp', alt: 'Fachada da loja VIP LOC Locação de Motos, com a placa "Alugo, financio, troco, vendo" e motos estacionadas na calçada' },
    { titulo: 'Interior da loja', alt: 'Interior da loja VIPLOC Motos' },
    { titulo: 'Espaço de atendimento', alt: 'Espaço de atendimento da VIPLOC Motos' },
    { titulo: 'Área de retirada', alt: 'Área de retirada das motocicletas' },
  ] as { titulo: string; foto?: string; alt: string }[],

  aviso: 'Enviar a solicitação não confirma reserva nem locação. A equipe VIPLOC vai validar documentação, disponibilidade e condições.',
}

export const whatsappLink = (mensagem?: string) =>
  `https://wa.me/${config.whatsapp}${mensagem ? `?text=${encodeURIComponent(mensagem)}` : ''}`

// Links do mapa. São recalculados quando o painel muda o endereço (atualizarLinks).
export let comoChegarLink = ''
export let mapaEmbedLink = ''
export let mapaAbrirLink = ''
export function atualizarLinks() {
  const destino = encodeURIComponent(`${config.endereco}, ${config.cidade}`)
  comoChegarLink = config.mapaLink || `https://www.google.com/maps/dir/?api=1&destination=${destino}`
  mapaEmbedLink = `https://www.google.com/maps?q=${destino}&z=16&hl=pt-BR&output=embed`
  mapaAbrirLink = config.mapaLink || `https://www.google.com/maps/search/?api=1&query=${destino}`
}
atualizarLinks()

export const brl = (v: number | null | undefined) =>
  v == null ? 'R$ [VALOR]' : v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
