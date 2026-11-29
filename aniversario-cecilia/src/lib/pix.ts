// BR Code / EMV do Pix (Manual do Banco Central)
const campo = (id: string, valor: string) => id + String(valor.length).padStart(2, '0') + valor

function limpar(s: string, max: number) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9 ]/g, '').trim().slice(0, max).toUpperCase()
}

export function crc16(payload: string) {
  let crc = 0xffff
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8
    for (let j = 0; j < 8; j++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff
  }
  return crc.toString(16).toUpperCase().padStart(4, '0')
}

export function gerarPix({ chave, nome, cidade, valor }: { chave: string; nome: string; cidade: string; valor?: number }) {
  const conta = campo('00', 'br.gov.bcb.pix') + campo('01', chave.trim())
  let p =
    campo('00', '01') +
    campo('26', conta) +
    campo('52', '0000') +
    campo('53', '986') +
    (valor && valor > 0 ? campo('54', valor.toFixed(2)) : '') +
    campo('58', 'BR') +
    campo('59', limpar(nome, 25) || 'RECEBEDOR') +
    campo('60', limpar(cidade, 15) || 'CIDADE') +
    campo('62', campo('05', '***')) +
    '6304'
  return p + crc16(p)
}
