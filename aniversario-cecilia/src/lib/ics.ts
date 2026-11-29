import { config, dataDaFesta } from '../config'

const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
const esc = (s: string) => s.replace(/([,;\\])/g, '\\$1')

export function baixarAgenda() {
  const ini = dataDaFesta()
  const fim = new Date(ini.getTime() + config.duracaoHoras * 3600_000)
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Convite//PT-BR', 'BEGIN:VEVENT',
    `UID:${Date.now()}@convite`, `DTSTAMP:${fmt(new Date())}`, `DTSTART:${fmt(ini)}`, `DTEND:${fmt(fim)}`,
    `SUMMARY:${esc(`🦋 ${config.crianca} – ${config.idade}`)}`,
    `LOCATION:${esc(`${config.local} – ${config.endereco}`)}`,
    `DESCRIPTION:${esc('Jardim das Borboletas! Não esqueça roupa de banho 🏊')}`,
    'BEGIN:VALARM', 'TRIGGER:-PT3H', 'ACTION:DISPLAY', 'DESCRIPTION:Festa da Cecília hoje!', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n')
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `aniversario-${config.crianca.toLowerCase()}.ics`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
