// ============================================================
//  VIPLOC Motos — dados gerais do site.
//  A frota fica em src/data/motos.ts, os planos em src/data/planos.ts
//  e os termos/política em src/data/termos.ts.
//  O que está entre [colchetes] ainda precisa ser fornecido pela VIPLOC.
// ============================================================

export const config = {
  // Enquanto true, o site mostra a faixa "Conteúdo demonstrativo".
  // Mude para false quando motos, planos e valores forem os oficiais.
  modoDemonstracao: true,

  nome: 'VIPLOC Motos',
  whatsapp: '5585991167115', // 55 + DDD + número
  whatsappExibicao: '(85) 99116-7115',
  instagram: 'https://www.instagram.com/viploc2026/',
  instagramUsuario: '@viploc2026',

  endereco: '[Endereço da loja]',
  cidade: 'Fortaleza, CE',
  // Link do Google Maps da loja (opcional). Sem ele, a busca usa o endereço acima.
  mapaLink: '',
  horarios: ['[Segunda a sexta: horário]', '[Sábado: horário]'],

  intro: { frase: 'Sua liberdade começa aqui.' },
  hero: {
    titulo: 'Sua próxima moto está aqui.',
    subtitulo: 'Alugue sua moto por semana, tenha mais liberdade para trabalhar e conte com a praticidade que você precisa.',
    imagem: 'img/fachada-loja.webp',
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
    { titulo: 'Fachada', foto: 'img/fachada-loja.webp', alt: 'Fachada da loja VIPLOC Motos à noite, com a logomarca iluminada' },
    { titulo: 'Espaço de atendimento', foto: 'img/assinatura-contrato.webp', alt: 'Balcão de atendimento da VIPLOC com clientes assinando documentos' },
    { titulo: 'Entrega da moto', foto: 'img/entrega-chaves.webp', alt: 'Atendente da VIPLOC entregando a chave da moto a uma cliente' },
    { titulo: 'Área de retirada', alt: 'Área de retirada das motocicletas' },
  ] as { titulo: string; foto?: string; alt: string }[],

  aviso: 'Enviar a solicitação não confirma reserva nem locação. A equipe VIPLOC vai validar documentação, disponibilidade e condições.',
}

export const whatsappLink = (mensagem?: string) =>
  `https://wa.me/${config.whatsapp}${mensagem ? `?text=${encodeURIComponent(mensagem)}` : ''}`

const destino = encodeURIComponent(`${config.endereco}, ${config.cidade}`)
export const comoChegarLink = config.mapaLink || `https://www.google.com/maps/dir/?api=1&destination=${destino}`
export const mapaEmbedLink = `https://maps.google.com/maps?q=${destino}&z=16&output=embed`

export const brl = (v: number | null | undefined) =>
  v == null ? 'R$ [VALOR]' : v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
