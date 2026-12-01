// Relatório mensal automático: no dia 1, gera o PDF do mês anterior, guarda no
// Storage (relatorios/AAAA-MM.pdf) e envia por e-mail aos administradores.
import { base64, brl, config, db, enviarArquivo, env, ErroApi, externo, PAINEL, registrarLog, rpc } from './comum.ts'
import { BRANCO, CINZA, OURO, Pdf, PRETO, VERDE, VERMELHO } from './pdf.ts'

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']

export function mesAnterior(hoje = new Date(Date.now() - 3 * 3600_000)) {
  const d = new Date(Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth() - 1, 1))
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
}

type Dre = { meses: string[]; linhas: { grupo: string; categoria: string; mes: string; valor: number }[] }
type Fat = { meses: { previsto: number; recebido: number }[]; categorias: { categoria: string; valor: number }[]; caucoes_recebidas: number }
type Inad = { nome: string; contratos: string; total_vencido: number; d30: number | null; mais_antigo: string | null }[]
type Ocup = { meses: { ocupacao: number; dias_alugados: number; dias_frota: number }[]; agora: Record<string, number> }
type Man = { total: number; quantidade: number; tempo_medio_parada: number | null; por_moto: { placa: string; modelo: string; custo: number; quantidade: number }[] }
type Cts = { ativos: number; suspensos: number; novos: number; encerrados: number; rescindidos: number; quitados: number }
type Cli = { novos: number; por_status: Record<string, number>; leads_novos: number; leads_fechados: number }

export async function gerarPdf(mes: string) {
  if (!/^\d{4}-\d{2}$/.test(mes)) throw new ErroApi('Mês inválido (use AAAA-MM).')
  const [a, m] = mes.split('-').map(Number)
  const ini = `${mes}-01`
  const fim = new Date(Date.UTC(a, m, 0)).toISOString().slice(0, 10)
  const p = { p_ini: ini, p_fim: fim }
  const [cfg, fat, dre, inad, ocup, man, cts, cli] = await Promise.all([
    config(), rpc<Fat>('rel_faturamento', p), rpc<Dre>('rel_dre', p), rpc<Inad>('rel_inadimplencia', {}), rpc<Ocup>('rel_ocupacao', p),
    rpc<Man>('rel_manutencao', p), rpc<Cts>('rel_contratos', p), rpc<Cli>('rel_clientes', p),
  ])
  const empresa = cfg.empresa?.razao_social || 'VIPLOC LOCAÇÃO E VENDAS DE MOTOS LTDA'
  const titulo = `Relatório mensal — ${MESES[m - 1]} de ${a}`
  const pdf = new Pdf()
  const X = 40
  const R = pdf.W - 40
  let y = 0

  const cabecalho = () => {
    pdf.retangulo(0, 0, pdf.W, 70, PRETO)
    pdf.retangulo(0, 70, pdf.W, 2, OURO)
    pdf.texto(X, 42, 'VIP', { tam: 22, negrito: true, cor: OURO })
    pdf.texto(X + pdf.largura('VIP ', 22, true), 42, 'LOC', { tam: 22, negrito: true, cor: BRANCO })
    pdf.texto(X, 58, 'LOCAÇÃO DE MOTOS', { tam: 7, negrito: true, cor: OURO })
    pdf.texto(R, 38, titulo, { tam: 12, negrito: true, cor: BRANCO, alinhar: 'dir' })
    pdf.texto(R, 54, `${ini.split('-').reverse().join('/')} a ${fim.split('-').reverse().join('/')}`, { tam: 9, cor: [0.74, 0.74, 0.74], alinhar: 'dir' })
    y = 100
  }
  const espaco = (h: number) => {
    if (y + h > pdf.H - 50) {
      pdf.novaPagina()
      cabecalho()
    }
  }
  const secao = (t: string) => {
    espaco(60)
    y += 8
    pdf.texto(X, y, t.toUpperCase(), { tam: 10, negrito: true, cor: OURO })
    pdf.linha(X, y + 5, R, y + 5, OURO, 0.8)
    y += 22
  }
  const linhaValor = (rotulo: string, valor: string, o: { negrito?: boolean; cor?: [number, number, number]; recuo?: number } = {}) => {
    espaco(16)
    pdf.texto(X + (o.recuo ?? 0), y, rotulo, { tam: 10, negrito: o.negrito })
    pdf.texto(R, y, valor, { tam: 10, negrito: o.negrito, cor: o.cor, alinhar: 'dir' })
    pdf.linha(X, y + 5, R, y + 5)
    y += 17
  }
  const kpis = (itens: [string, string, ([number, number, number])?][]) => {
    espaco(60)
    const w = (R - X - 10 * (itens.length - 1)) / itens.length
    itens.forEach(([rot, val, cor], i) => {
      const x = X + i * (w + 10)
      pdf.retangulo(x, y, w, 46, [0.96, 0.96, 0.96])
      pdf.retangulo(x, y, 3, 46, OURO)
      pdf.texto(x + 10, y + 16, rot.toUpperCase(), { tam: 7, negrito: true, cor: CINZA })
      pdf.texto(x + 10, y + 35, val, { tam: 13, negrito: true, cor })
    })
    y += 60
  }

  cabecalho()
  const recebido = fat.meses.reduce((s, x) => s + Number(x.recebido), 0)
  const previsto = fat.meses.reduce((s, x) => s + Number(x.previsto), 0)
  const soma = (g: string) => dre.linhas.filter((l) => l.grupo === g).reduce((s, l) => s + Number(l.valor), 0)
  const receitas = soma('receita')
  const custos = soma('despesa')
  const vencido = inad.reduce((s, l) => s + Number(l.total_vencido), 0)
  const oc = ocup.meses[0]
  kpis([['Recebido no mês', brl(recebido), VERDE], ['Previsto', brl(previsto)], ['Resultado (DRE)', brl(receitas - custos), receitas - custos < 0 ? VERMELHO : VERDE]])
  kpis([['Ocupação da frota', `${String(oc?.ocupacao ?? 0).replace('.', ',')}%`], ['Inadimplência hoje', brl(vencido), vencido ? VERMELHO : undefined], ['Contratos ativos', String(cts.ativos)]])

  secao('DRE simplificada (regime de caixa)')
  const grupo = (g: string) => {
    const mapa = new Map<string, number>()
    for (const l of dre.linhas.filter((x) => x.grupo === g)) mapa.set(l.categoria, (mapa.get(l.categoria) ?? 0) + Number(l.valor))
    return [...mapa.entries()].sort((x, y2) => y2[1] - x[1])
  }
  pdf.texto(X, y, 'Receitas', { tam: 10, negrito: true })
  y += 16
  for (const [c, v] of grupo('receita')) linhaValor(c, brl(v), { recuo: 10 })
  linhaValor('Total de receitas', brl(receitas), { negrito: true, cor: VERDE })
  y += 4
  pdf.texto(X, y, 'Custos e despesas', { tam: 10, negrito: true })
  y += 16
  for (const [c, v] of grupo('despesa')) linhaValor(c, `- ${brl(v)}`, { recuo: 10 })
  linhaValor('Total de custos', `- ${brl(custos)}`, { negrito: true })
  linhaValor('Resultado do mês', brl(receitas - custos), { negrito: true, cor: receitas - custos < 0 ? VERMELHO : VERDE })
  if (fat.caucoes_recebidas) linhaValor('Cauções recebidas (fora do resultado)', brl(fat.caucoes_recebidas), { cor: CINZA })

  secao('Faturamento por categoria')
  if (!fat.categorias.length) linhaValor('Nenhum recebimento no mês', '—')
  for (const c of fat.categorias) linhaValor(c.categoria, brl(c.valor))

  secao('Contratos e clientes')
  linhaValor('Novos contratos (moto liberada)', String(cts.novos))
  linhaValor('Encerrados / quitados (compra) / rescindidos', `${cts.encerrados} / ${cts.quitados} / ${cts.rescindidos}`)
  linhaValor('Contratos ativos / suspensos agora', `${cts.ativos} / ${cts.suspensos}`)
  linhaValor('Clientes novos no mês', String(cli.novos))
  linhaValor('Clientes inadimplentes / bloqueados agora', `${cli.por_status.inadimplente ?? 0} / ${cli.por_status.bloqueado ?? 0}`)
  linhaValor('Leads do site no mês (fechados)', `${cli.leads_novos} (${cli.leads_fechados})`)

  secao('Frota e manutenção')
  linhaValor('Ocupação no mês (dias alugados / dias de frota)', `${String(oc?.ocupacao ?? 0).replace('.', ',')}% (${oc?.dias_alugados ?? 0}/${oc?.dias_frota ?? 0})`)
  linhaValor('Motos alugadas / disponíveis / em manutenção agora', `${ocup.agora.alugada ?? 0} / ${ocup.agora.disponivel ?? 0} / ${ocup.agora.manutencao ?? 0}`)
  linhaValor('Custo de manutenção no mês', `${brl(man.total)} em ${man.quantidade} OS`)
  if (man.tempo_medio_parada != null) linhaValor('Tempo médio parada na oficina', `${String(man.tempo_medio_parada).replace('.', ',')} dia(s)`)
  for (const x of man.por_moto.slice(0, 8)) linhaValor(`${x.placa} — ${x.modelo} (${x.quantidade} OS)`, brl(x.custo), { recuo: 10 })

  secao('Inadimplência (posição de hoje)')
  const devedores = inad.filter((l) => Number(l.total_vencido) > 0).slice(0, 20)
  if (!devedores.length) linhaValor('Nenhum cliente com valor vencido', '—', { cor: VERDE })
  for (const l of devedores) linhaValor(`${l.nome}${l.contratos ? ` (${l.contratos})` : ''}${l.mais_antigo ? ` — desde ${l.mais_antigo.split('-').reverse().join('/')}` : ''}`, brl(l.total_vencido), { cor: VERMELHO })

  for (let i = 0; i < pdf.numPaginas; i++) {
    pdf.irPara(i)
    pdf.texto(X, pdf.H - 24, `${empresa} · gerado automaticamente pelo painel`, { tam: 7, cor: CINZA })
    pdf.texto(R, pdf.H - 24, `Página ${i + 1} de ${pdf.numPaginas}`, { tam: 7, cor: CINZA, alinhar: 'dir' })
  }
  return { bytes: pdf.gerar(), titulo, resumo: { recebido, previsto, resultado: receitas - custos, vencido } }
}

export async function gerarESalvar(mes: string, enviar: boolean) {
  const { bytes, titulo, resumo } = await gerarPdf(mes)
  const caminho = await enviarArquivo(`relatorios/${mes}.pdf`, bytes)
  let destinatarios: string[] = []
  let envio = 'não enviado'
  if (enviar) {
    const chave = env('RESEND_API_KEY')
    destinatarios = (await db<{ email: string }[]>('/rest/v1/profiles?select=email&ativo=eq.true&perfil=eq.administrador')).map((x) => x.email).filter(Boolean)
    if (!chave) envio = 'RESEND_API_KEY não configurada'
    else if (!destinatarios.length) envio = 'nenhum administrador ativo'
    else {
      await externo(`${env('RESEND_URL', 'https://api.resend.com').replace(/\/$/, '')}/emails`, {
        method: 'POST', headers: { Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: env('RESUMO_REMETENTE', 'VIP LOC <onboarding@resend.dev>'), to: destinatarios, subject: `VIP LOC · ${titulo}`,
          html: `<div style="font-family:Arial,sans-serif;background:#080808;color:#fff;padding:24px;border-radius:12px">
            <p style="color:#D4AF37;font-weight:800;font-size:20px;margin:0 0 6px">VIP <span style="color:#fff">LOC</span></p>
            <p style="margin:0 0 16px;color:#BDBDBD">${titulo}</p>
            <p>Recebido: <strong>${brl(resumo.recebido)}</strong> de ${brl(resumo.previsto)} previstos<br>
            Resultado (DRE): <strong>${brl(resumo.resultado)}</strong><br>Inadimplência hoje: <strong>${brl(resumo.vencido)}</strong></p>
            <p>O relatório completo está em anexo (PDF) e em <a style="color:#F5D97A" href="${PAINEL}/relatorios">Relatórios</a>.</p></div>`,
          attachments: [{ filename: `relatorio-viploc-${mes}.pdf`, content: base64(bytes) }],
        }),
      }, 'Resend')
      envio = 'enviado'
    }
  }
  await db('/rest/v1/relatorios_mensais?on_conflict=mes', {
    method: 'POST', headers: { Prefer: 'return=representation,resolution=merge-duplicates' },
    body: JSON.stringify({ mes, arquivo_path: caminho, gerado_em: new Date().toISOString(), ...(envio === 'enviado' ? { enviado_para: destinatarios } : {}) }),
  })
  await registrarLog('relatorio_mensal', 'gerar', true, `${mes}: ${envio}`)
  return { mes, caminho, envio, destinatarios: envio === 'enviado' ? destinatarios.length : 0 }
}

export async function rotina() {
  const cfg = await config()
  if (cfg.integracoes.relatorio_mensal?.ativo === false) return { ignorado: 'desligado' }
  return await gerarESalvar(mesAnterior(), true)
}
