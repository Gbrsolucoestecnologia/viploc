// Dados gerais da VIP Loc. Troque os valores entre colchetes pelos reais.

export const config = {
  // WhatsApp: só dígitos, com 55 + DDD. Ex.: 5585999998888
  whatsapp: '5585900000000',
  whatsappExibicao: '(85) 9XXXX-XXXX',
  mensagemPadrao: 'Olá! Quero alugar uma moto com a VIP Loc.',

  precoAPartirDe: 'R$ [VALOR]',
  caucao: 'R$ [VALOR]',
  idadeMinima: '[XX]',

  endereco: '[Rua, número — Bairro]',
  cidade: 'Fortaleza, CE',
  horario: ['Seg a Sex: [08h às 18h]', 'Sábado: [08h às 13h]'],
  // Texto usado para o mapa e para o botão "Como chegar".
  // Ideal: o endereço completo, ou o nome exato da loja no Google Maps.
  mapaBusca: 'VIP Loc Locação de Motos, Fortaleza, CE',

  instagram: '@[instagram]',
  instagramUrl: 'https://instagram.com/',
  cnpj: '[00.000.000/0000-00]',
}

export const whatsappLink = (mensagem: string = config.mensagemPadrao) =>
  `https://wa.me/${config.whatsapp}?text=${encodeURIComponent(mensagem)}`

export const comoChegarLink = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(config.mapaBusca)}`
export const mapaEmbedLink = `https://maps.google.com/maps?q=${encodeURIComponent(config.mapaBusca)}&z=16&output=embed`
