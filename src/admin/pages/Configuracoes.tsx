import { Download, KeyRound, Plus, ShieldCheck, UserPlus } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../lib/auth'
import { mensagemErro } from '../lib/erros'
import { exportarExcel } from '../lib/exportar'
import { dataHora, hojeISO, lerValor } from '../lib/formato'
import { supabase } from '../lib/supabase'
import { PERFIS } from '../lib/tipos'
import { senhaForte } from '../lib/validacao'
import { Abas, Cabecalho, Campo, Carregando, Modal, Selo, useAviso, useConfirmar, Vazio } from '../ui/base'
import { aplicarConsulta, Tabela, type Consulta } from '../ui/Tabela'
import { Alertas, CategoriasPatrimonio, Planos, PreferenciaResumo } from './ConfiguracoesFase2'

type Aba = 'empresa' | 'financeiro' | 'mensagens' | 'modelos' | 'categorias' | 'planos' | 'patrimonio' | 'alertas' | 'usuarios' | 'permissoes' | 'conta' | 'auditoria' | 'dados' | 'integracoes'

export default function Configuracoes() {
  const { pode } = useAuth()
  const admin = pode('usuarios', 'editar')
  const [aba, setAba] = useState<Aba>('empresa')
  const abas: [Aba, string][] = [
    ['empresa', 'Empresa'], ['financeiro', 'Regras financeiras'], ['mensagens', 'Mensagens'], ['modelos', 'Modelos de documento'], ['categorias', 'Categorias financeiras'], ['planos', 'Planos de manutenção'], ['patrimonio', 'Categorias de patrimônio'], ['alertas', 'Alertas e e-mail'],
    ...(admin ? ([['usuarios', 'Usuários'], ['permissoes', 'Permissões']] as [Aba, string][]) : []),
    ['conta', 'Minha conta'], ['auditoria', 'Auditoria'], ['dados', 'Exportar dados'], ['integracoes', 'Integrações'],
  ]
  return (
    <>
      <Cabecalho titulo="Configurações" sub={pode('configuracoes', 'editar') ? 'Dados da empresa, regras, modelos, usuários e segurança.' : 'Seu perfil pode consultar, mas não alterar, as configurações.'} />
      <Abas abas={abas} ativa={aba} onChange={setAba} />
      <div className="mt-5">
        {aba === 'empresa' && <Bloco chave="empresa" campos={[['razao_social', 'Razão social'], ['nome_fantasia', 'Nome fantasia'], ['cnpj', 'CNPJ'], ['endereco', 'Endereço'], ['telefones', 'Telefones'], ['email', 'E-mail']]} />}
        {aba === 'financeiro' && (
          <Bloco
            chave="financeiro"
            numerico
            campos={[
              ['multa_percentual', 'Multa por atraso (%)', 'Aplicada sobre o valor em aberto após a tolerância.'],
              ['juros_dia_percentual', 'Juros ao dia (%)', 'Ex.: 0,033 = 1% ao mês.'],
              ['tolerancia_dias', 'Dias de tolerância', 'Dias após o vencimento sem multa e sem marcar como vencida.'],
              ['dias_para_inadimplencia', 'Dias para inadimplência', 'Cliente vira inadimplente com parcela vencida há mais dias que isso.'],
              ['caucao_padrao', 'Caução padrão (R$)', 'Sugerida em novos contratos.'],
              ['chave_pix', 'Chave Pix', 'Vai nas mensagens de cobrança e na 2ª via.'],
            ]}
          />
        )}
        {aba === 'mensagens' && <Mensagens />}
        {aba === 'modelos' && <Modelos />}
        {aba === 'categorias' && <Categorias />}
        {aba === 'planos' && <Planos />}
        {aba === 'patrimonio' && <CategoriasPatrimonio />}
        {aba === 'alertas' && <Alertas />}
        {aba === 'usuarios' && admin && <Usuarios />}
        {aba === 'permissoes' && admin && <Permissoes />}
        {aba === 'conta' && <MinhaConta />}
        {aba === 'auditoria' && <Auditoria />}
        {aba === 'dados' && <ExportarDados />}
        {aba === 'integracoes' && <Integracoes />}
      </div>
    </>
  )
}

// Edita um grupo de chaves da tabela configuracoes (empresa ou financeiro).
function Bloco({ chave, campos, numerico }: { chave: 'empresa' | 'financeiro'; campos: [string, string, string?][]; numerico?: boolean }) {
  const { pode } = useAuth()
  const avisar = useAviso()
  const [v, setV] = useState<Record<string, string> | null>(null)
  useEffect(() => {
    supabase.from('configuracoes').select(chave).eq('id', 1).single().then(({ data: d }) => {
      const o = ((d as Record<string, Record<string, unknown>>)?.[chave] ?? {}) as Record<string, unknown>
      setV(Object.fromEntries(Object.entries(o).map(([k, x]) => [k, typeof x === 'number' ? String(x).replace('.', ',') : String(x ?? '')])))
    })
  }, [chave])
  if (!v) return <Carregando />
  async function salvar() {
    const dados = Object.fromEntries(Object.entries(v!).map(([k, x]) => [k, numerico && k !== 'chave_pix' ? lerValor(x) ?? 0 : x]))
    const { error } = await supabase.from('configuracoes').update({ [chave]: dados }).eq('id', 1)
    if (error) return avisar('erro', mensagemErro(error))
    avisar('ok', 'Configurações salvas.')
  }
  return (
    <fieldset disabled={!pode('configuracoes', 'editar')} className="cartao grid gap-4 p-5 sm:grid-cols-2">
      {campos.map(([k, rot, ajuda]) => (
        <Campo key={k} rotulo={rot} ajuda={ajuda}>{(p) => <input {...p} inputMode={numerico && k !== 'chave_pix' ? 'decimal' : undefined} className="campo" value={v[k] ?? ''} onChange={(e) => setV({ ...v, [k]: e.target.value })} />}</Campo>
      ))}
      {pode('configuracoes', 'editar') && <div className="sm:col-span-2"><button type="button" className="botao-ouro" onClick={salvar}>Salvar</button></div>}
    </fieldset>
  )
}

const VARS_MSG = '{{cliente.nome}} {{cliente.primeiro_nome}} {{cobranca.descricao}} {{cobranca.valor}} {{cobranca.vencimento}} {{contrato.numero}} {{moto.placa}} {{empresa.chave_pix}} {{pagamento.valor}} {{revisao.item}} {{revisao.data}}'
function Mensagens() {
  const { pode } = useAuth()
  const avisar = useAviso()
  const [m, setM] = useState<Record<string, string> | null>(null)
  useEffect(() => {
    supabase.from('configuracoes').select('mensagens').eq('id', 1).single().then(({ data: d }) => setM((d?.mensagens as Record<string, string>) ?? {}))
  }, [])
  if (!m) return <Carregando />
  const nomes: Record<string, string> = { cobranca: 'Cobrança (vencida)', lembrete: 'Lembrete de vencimento', recibo: 'Recibo', boas_vindas: 'Boas-vindas', revisao: 'Revisão' }
  async function salvar() {
    const { error } = await supabase.from('configuracoes').update({ mensagens: m }).eq('id', 1)
    if (error) return avisar('erro', mensagemErro(error))
    avisar('ok', 'Mensagens salvas.')
  }
  return (
    <fieldset disabled={!pode('configuracoes', 'editar')} className="cartao flex flex-col gap-4 p-5">
      <p className="text-[13px] text-cinza-2">Variáveis disponíveis: <code className="text-ouro-claro">{VARS_MSG}</code></p>
      {Object.keys(nomes).map((k) => (
        <Campo key={k} rotulo={nomes[k]}>{(p) => <textarea {...p} rows={3} className="campo resize-y" value={m[k] ?? ''} onChange={(e) => setM({ ...m, [k]: e.target.value })} />}</Campo>
      ))}
      {pode('configuracoes', 'editar') && <div><button type="button" className="botao-ouro" onClick={salvar}>Salvar</button></div>}
    </fieldset>
  )
}

function Modelos() {
  const { pode } = useAuth()
  const avisar = useAviso()
  const [lista, setLista] = useState<{ tipo: string; titulo: string; conteudo: string; atualizado_em: string }[] | null>(null)
  const [sel, setSel] = useState('')
  const [texto, setTexto] = useState('')
  useEffect(() => {
    supabase.from('modelos_documento').select('*').order('tipo').then(({ data: d }) => {
      setLista(d ?? [])
      if (d?.[0]) {
        setSel(d[0].tipo)
        setTexto(d[0].conteudo)
      }
    })
  }, [])
  if (!lista) return <Carregando />
  const atual = lista.find((x) => x.tipo === sel)
  async function salvar() {
    const { error } = await supabase.from('modelos_documento').update({ conteudo: texto }).eq('tipo', sel)
    if (error) return avisar('erro', mensagemErro(error))
    setLista((l) => l!.map((x) => (x.tipo === sel ? { ...x, conteudo: texto, atualizado_em: new Date().toISOString() } : x)))
    avisar('ok', 'Modelo salvo. Os próximos documentos já usam o texto novo.')
  }
  return (
    <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
      <ul className="cartao h-fit divide-y divide-borda">
        {lista.map((x) => (
          <li key={x.tipo}>
            <button type="button" onClick={() => { setSel(x.tipo); setTexto(x.conteudo) }} className={`w-full px-4 py-3 text-left text-[14px] ${sel === x.tipo ? 'bg-ouro/10 text-ouro-claro' : 'hover:bg-white/[0.03]'}`}>{x.titulo}</button>
          </li>
        ))}
      </ul>
      <fieldset disabled={!pode('configuracoes', 'editar')} className="cartao flex flex-col gap-3 p-5">
        <p className="text-[13px] text-cinza-2">Linhas com <code>## </code> viram títulos. Variáveis: <code className="text-ouro-claro">{'{{cliente.nome}} {{cliente.cpf}} {{moto.placa}} {{moto.chassi}} {{contrato.numero}} {{contrato.valor_periodo}} {{contrato.caucao}} {{contrato.valor_residual}} {{empresa.razao_social}} {{empresa.cnpj}} {{data.hoje}}'}</code> e outras.</p>
        <textarea aria-label={`Texto do modelo ${atual?.titulo}`} className="campo min-h-[420px] font-mono text-[13px] leading-relaxed" value={texto} onChange={(e) => setTexto(e.target.value)} />
        <div className="flex items-center justify-between gap-3">
          <span className="text-[12px] text-cinza-2">Atualizado em {dataHora(atual?.atualizado_em)}</span>
          {pode('configuracoes', 'editar') && <button type="button" className="botao-ouro" onClick={salvar}>Salvar modelo</button>}
        </div>
      </fieldset>
    </div>
  )
}

function Categorias() {
  const { pode } = useAuth()
  const avisar = useAviso()
  const [cats, setCats] = useState<{ id: string; nome: string; tipo: string; ativo: boolean }[] | null>(null)
  const [nova, setNova] = useState({ nome: '', tipo: 'despesa' })
  const carregar = useCallback(() => supabase.from('categorias_financeiras').select('*').order('tipo').order('nome').then(({ data: d }) => setCats(d ?? [])), [])
  useEffect(() => {
    carregar()
  }, [carregar])
  if (!cats) return <Carregando />
  const ed = pode('configuracoes', 'editar')
  async function criar() {
    if (nova.nome.trim().length < 2) return
    const { error } = await supabase.from('categorias_financeiras').insert(nova)
    if (error) return avisar('erro', mensagemErro(error))
    setNova({ nome: '', tipo: nova.tipo })
    carregar()
  }
  return (
    <div className="flex flex-col gap-4">
      {ed && (
        <div className="cartao flex flex-col gap-3 p-4 sm:flex-row sm:items-end">
          <Campo rotulo="Nova categoria" className="flex-1">{(p) => <input {...p} className="campo" value={nova.nome} onChange={(e) => setNova({ ...nova, nome: e.target.value })} />}</Campo>
          <Campo rotulo="Tipo">{(p) => <select {...p} className="campo" value={nova.tipo} onChange={(e) => setNova({ ...nova, tipo: e.target.value })}><option value="receita">Receita</option><option value="despesa">Despesa</option></select>}</Campo>
          <button type="button" className="botao-ouro" onClick={criar}><Plus size={16} /> Adicionar</button>
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        {(['receita', 'despesa'] as const).map((t) => (
          <ul key={t} className="cartao divide-y divide-borda">
            <li className="px-4 py-3 font-titulo font-bold">{t === 'receita' ? 'Receitas' : 'Despesas'}</li>
            {cats.filter((c) => c.tipo === t).map((c) => (
              <li key={c.id} className="flex items-center justify-between px-4 py-2.5 text-[14px]">
                <span className={c.ativo ? '' : 'text-cinza-2 line-through'}>{c.nome}</span>
                {ed && <button type="button" className="min-h-9 text-[13px] text-cinza-2 hover:text-branco" onClick={async () => { await supabase.from('categorias_financeiras').update({ ativo: !c.ativo }).eq('id', c.id); carregar() }}>{c.ativo ? 'Desativar' : 'Ativar'}</button>}
              </li>
            ))}
          </ul>
        ))}
      </div>
    </div>
  )
}

type Usuario = { id: string; nome: string; email: string; perfil: string; ativo: boolean; telefone: string; ultimo_acesso: string | null; tem_2fa: boolean }
async function funcaoUsuarios(corpo: Record<string, unknown>) {
  const { data: d, error } = await supabase.functions.invoke('admin-usuarios', { body: corpo })
  if (error) {
    const ctx = (error as { context?: Response }).context
    const msg = ctx ? (await ctx.json().catch(() => null))?.erro : null
    throw new Error(msg ?? error.message)
  }
  return d
}

function Usuarios() {
  const { perfil } = useAuth()
  const avisar = useAviso()
  const confirmar = useConfirmar()
  const [lista, setLista] = useState<Usuario[] | null>(null)
  const [novo, setNovo] = useState(false)
  const [f, setF] = useState({ nome: '', email: '', perfil: 'atendimento', senha: '' })
  const [senha, setSenha] = useState<{ u: Usuario; s: string } | null>(null)
  const carregar = useCallback(async () => {
    try {
      setLista((await funcaoUsuarios({ acao: 'listar' })).usuarios)
    } catch (e) {
      avisar('erro', mensagemErro(e))
      setLista([])
    }
  }, [avisar])
  useEffect(() => {
    carregar()
  }, [carregar])
  async function criar() {
    if (!senhaForte(f.senha)) return avisar('erro', 'A senha provisória precisa de 8 caracteres, com letras e números.')
    try {
      await funcaoUsuarios({ acao: 'criar', ...f })
      avisar('ok', `Usuário criado. Passe a senha provisória para ${f.nome.split(' ')[0]} e peça para trocar em “Minha conta”.`)
      setNovo(false)
      setF({ nome: '', email: '', perfil: 'atendimento', senha: '' })
      carregar()
    } catch (e) {
      avisar('erro', mensagemErro(e))
    }
  }
  async function atualizar(u: Usuario, patch: Record<string, unknown>, ok: string) {
    if (patch.ativo === false) {
      const r = await confirmar({ titulo: 'Desativar usuário', texto: `${u.nome} perde o acesso ao painel na hora.`, botao: 'Desativar', perigo: true })
      if (!r.ok) return
    }
    try {
      await funcaoUsuarios({ acao: 'atualizar', id: u.id, ...patch })
      avisar('ok', ok)
      carregar()
    } catch (e) {
      avisar('erro', mensagemErro(e))
    }
  }
  if (!lista) return <Carregando />
  return (
    <div className="flex flex-col gap-4">
      <div><button type="button" className="botao-ouro" onClick={() => setNovo(true)}><UserPlus size={16} /> Novo usuário</button></div>
      <p className="text-[13px] text-cinza-2">Não existe cadastro público: só administradores criam usuários.</p>
      <ul className="cartao divide-y divide-borda">
        {lista.map((u) => (
          <li key={u.id} className="flex flex-col gap-3 px-4 py-3 lg:flex-row lg:items-center">
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{u.nome} {u.id === perfil?.id && <span className="text-[12px] font-normal text-cinza-2">(você)</span>}</p>
              <p className="text-[13px] text-cinza-2">{u.email} · último acesso {u.ultimo_acesso ? dataHora(u.ultimo_acesso) : 'nunca'}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {u.tem_2fa && <Selo tom="ok">2FA</Selo>}
              <Selo tom={u.ativo ? 'ok' : 'neutro'}>{u.ativo ? 'Ativo' : 'Desativado'}</Selo>
              <select aria-label={`Perfil de ${u.nome}`} className="campo min-h-10 w-auto py-1 text-[13px]" value={u.perfil} disabled={u.id === perfil?.id} onChange={(e) => atualizar(u, { perfil: e.target.value }, 'Perfil alterado.')}>
                {Object.entries(PERFIS).map(([k, r]) => <option key={k} value={k}>{r}</option>)}
              </select>
              <button type="button" className="botao-sec min-h-10 px-3 text-[13px]" onClick={() => setSenha({ u, s: '' })}><KeyRound size={14} /> Redefinir senha</button>
              {u.id !== perfil?.id && (
                <button type="button" className={u.ativo ? 'botao-perigo min-h-10 px-3 text-[13px]' : 'botao-sec min-h-10 px-3 text-[13px]'} onClick={() => atualizar(u, { ativo: !u.ativo }, u.ativo ? 'Usuário desativado.' : 'Usuário reativado.')}>{u.ativo ? 'Desativar' : 'Reativar'}</button>
              )}
            </div>
          </li>
        ))}
      </ul>
      <Modal aberto={novo} onFechar={() => setNovo(false)} titulo="Novo usuário" largura="sm" rodape={<><button type="button" className="botao-sec" onClick={() => setNovo(false)}>Cancelar</button><button type="button" className="botao-ouro" onClick={criar}>Criar usuário</button></>}>
        <div className="grid gap-4">
          <Campo rotulo="Nome completo">{(p) => <input {...p} className="campo" value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} />}</Campo>
          <Campo rotulo="E-mail">{(p) => <input {...p} type="email" className="campo" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />}</Campo>
          <Campo rotulo="Perfil">{(p) => <select {...p} className="campo" value={f.perfil} onChange={(e) => setF({ ...f, perfil: e.target.value })}>{Object.entries(PERFIS).map(([k, r]) => <option key={k} value={k}>{r}</option>)}</select>}</Campo>
          <Campo rotulo="Senha provisória" ajuda="8+ caracteres, com letras e números.">{(p) => <input {...p} className="campo" value={f.senha} onChange={(e) => setF({ ...f, senha: e.target.value })} />}</Campo>
        </div>
      </Modal>
      <Modal aberto={!!senha} onFechar={() => setSenha(null)} titulo={`Redefinir senha de ${senha?.u.nome ?? ''}`} largura="sm"
        rodape={<button type="button" className="botao-ouro" onClick={async () => { try { await funcaoUsuarios({ acao: 'redefinir_senha', id: senha!.u.id, senha: senha!.s }); avisar('ok', 'Senha redefinida. O bloqueio por tentativas também foi liberado.'); setSenha(null) } catch (e) { avisar('erro', mensagemErro(e)) } }}>Salvar nova senha</button>}>
        <Campo rotulo="Nova senha provisória" ajuda="8+ caracteres, com letras e números.">{(p) => <input {...p} className="campo" value={senha?.s ?? ''} onChange={(e) => setSenha(senha && { ...senha, s: e.target.value })} />}</Campo>
      </Modal>
    </div>
  )
}

const MODULOS: [string, string][] = [
  ['dashboard', 'Dashboard'], ['clientes', 'Clientes'], ['frota', 'Frota'], ['contratos', 'Contratos'], ['financeiro', 'Financeiro'], ['manutencao', 'Revisões & Manutenção'],
  ['garantias', 'Garantias'], ['patrimonio', 'Patrimônio'], ['relatorios', 'Relatórios'], ['site', 'Site'], ['configuracoes', 'Configurações'], ['usuarios', 'Usuários'],
]
function Permissoes() {
  const avisar = useAviso()
  const [perfilSel, setPerfilSel] = useState('gerente')
  const [perms, setPerms] = useState<Record<string, Record<string, boolean>>>({})
  useEffect(() => {
    supabase.from('permissoes').select('*').eq('perfil', perfilSel).then(({ data: d }) => setPerms(Object.fromEntries((d ?? []).map((r) => [r.modulo, r]))))
  }, [perfilSel])
  async function alternar(modulo: string, acao: string) {
    const novo = !perms[modulo]?.[acao]
    setPerms((p) => ({ ...p, [modulo]: { ...p[modulo], [acao]: novo } }))
    const { error } = await supabase.from('permissoes').update({ [acao]: novo }).eq('perfil', perfilSel).eq('modulo', modulo)
    if (error) avisar('erro', mensagemErro(error))
  }
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        {Object.entries(PERFIS).filter(([k]) => k !== 'administrador').map(([k, r]) => (
          <button key={k} type="button" aria-pressed={perfilSel === k} onClick={() => setPerfilSel(k)} className={`min-h-10 rounded-full border px-4 text-[13px] font-semibold ${perfilSel === k ? 'border-ouro bg-ouro/15 text-ouro-claro' : 'border-borda-2 text-cinza'}`}>{r}</button>
        ))}
      </div>
      <p className="text-[13px] text-cinza-2">O Administrador sempre tem acesso total. As mudanças valem no próximo acesso do usuário.</p>
      <div className="cartao overflow-x-auto">
        <table className="w-full text-[14px]">
          <thead><tr className="border-b border-borda text-[11px] tracking-wider text-cinza-2 uppercase"><th className="px-4 py-3 text-left">Módulo</th>{['ver', 'criar', 'editar', 'excluir'].map((a) => <th key={a} className="px-4 py-3 text-center">{a}</th>)}</tr></thead>
          <tbody>
            {MODULOS.map(([m, r]) => (
              <tr key={m} className="border-b border-borda last:border-0">
                <td className="px-4 py-2.5">{r}</td>
                {['ver', 'criar', 'editar', 'excluir'].map((a) => (
                  <td key={a} className="px-4 py-2.5 text-center">
                    <input type="checkbox" aria-label={`${r}: ${a}`} className="size-5 accent-[#d4af37]" checked={!!perms[m]?.[a]} onChange={() => alternar(m, a)} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

// Minha conta: troca de senha e 2FA (TOTP) com app autenticador.
function MinhaConta() {
  const { perfil } = useAuth()
  const avisar = useAviso()
  const [senha, setSenha] = useState({ nova: '', conf: '' })
  const [fatores, setFatores] = useState<{ id: string; status: string; friendly_name?: string }[]>([])
  const [cadastro, setCadastro] = useState<{ id: string; qr: string; segredo: string } | null>(null)
  const [codigo, setCodigo] = useState('')
  const carregar = useCallback(async () => {
    const { data: d } = await supabase.auth.mfa.listFactors()
    setFatores(d?.totp ?? [])
  }, [])
  useEffect(() => {
    carregar()
  }, [carregar])

  async function trocarSenha() {
    if (!senhaForte(senha.nova)) return avisar('erro', 'Use 8+ caracteres, com letras e números.')
    if (senha.nova !== senha.conf) return avisar('erro', 'As senhas não conferem.')
    const { error } = await supabase.auth.updateUser({ password: senha.nova })
    if (error) return avisar('erro', mensagemErro(error))
    setSenha({ nova: '', conf: '' })
    avisar('ok', 'Senha alterada.')
  }
  async function ativar2fa() {
    for (const f of fatores.filter((x) => x.status !== 'verified')) await supabase.auth.mfa.unenroll({ factorId: f.id })
    const { data: d, error } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: `VIP LOC ${Date.now()}` })
    if (error) return avisar('erro', mensagemErro(error))
    setCadastro({ id: d.id, qr: d.totp.qr_code, segredo: d.totp.secret })
  }
  async function confirmar2fa() {
    if (!cadastro) return
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: cadastro.id, code: codigo.replace(/\D/g, '') })
    if (error) return avisar('erro', 'Código inválido. Confira o app autenticador.')
    setCadastro(null)
    setCodigo('')
    avisar('ok', '2FA ativado. A partir de agora o login pede o código.')
    carregar()
  }
  async function desativar2fa(id: string) {
    const { error } = await supabase.auth.mfa.unenroll({ factorId: id })
    if (error) return avisar('erro', mensagemErro(error))
    avisar('ok', '2FA desativado.')
    carregar()
  }
  const verificado = fatores.find((f) => f.status === 'verified')

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="cartao flex flex-col gap-4 p-5">
        <p className="rotulo">Trocar senha</p>
        <p className="text-[14px] text-cinza">{perfil?.nome} · {perfil?.email} · {PERFIS[perfil?.perfil ?? '']}</p>
        <Campo rotulo="Nova senha">{(p) => <input {...p} type="password" autoComplete="new-password" className="campo" value={senha.nova} onChange={(e) => setSenha({ ...senha, nova: e.target.value })} />}</Campo>
        <Campo rotulo="Repita a nova senha">{(p) => <input {...p} type="password" autoComplete="new-password" className="campo" value={senha.conf} onChange={(e) => setSenha({ ...senha, conf: e.target.value })} />}</Campo>
        <div><button type="button" className="botao-ouro" onClick={trocarSenha}>Alterar senha</button></div>
      </section>
      <section className="cartao flex flex-col gap-4 p-5">
        <p className="rotulo">Verificação em duas etapas (2FA)</p>
        {verificado ? (
          <>
            <p className="flex items-center gap-2 text-[14px] text-ok"><ShieldCheck size={18} /> Ativada. O login pede o código do app autenticador.</p>
            <div><button type="button" className="botao-perigo" onClick={() => desativar2fa(verificado.id)}>Desativar 2FA</button></div>
          </>
        ) : cadastro ? (
          <>
            <p className="text-[14px] text-cinza">Escaneie com o Google Authenticator, Microsoft Authenticator ou similar e digite o código.</p>
            <img src={cadastro.qr} alt="QR Code para o app autenticador" className="size-44 rounded-xl bg-white p-2" />
            <p className="text-[12px] break-all text-cinza-2">Chave manual: {cadastro.segredo}</p>
            <Campo rotulo="Código de 6 dígitos">{(p) => <input {...p} inputMode="numeric" className="campo max-w-40 text-center tracking-[0.3em]" value={codigo} onChange={(e) => setCodigo(e.target.value)} />}</Campo>
            <div><button type="button" className="botao-ouro" onClick={confirmar2fa}>Confirmar</button></div>
          </>
        ) : (
          <>
            <p className="text-[14px] text-cinza">Recomendado para administradores: além da senha, o login pede um código do celular.</p>
            <div><button type="button" className="botao-ouro" onClick={ativar2fa}><ShieldCheck size={16} /> Ativar 2FA</button></div>
          </>
        )}
      </section>
      <PreferenciaResumo />
    </div>
  )
}

type Log = { id: number; tabela: string; entidade: string; acao: string; descricao: string; usuario_nome: string; criado_em: string; registro_id: string }
function Auditoria() {
  const [entidade, setEntidade] = useState('')
  async function buscar(c: Consulta) {
    let q = supabase.from('audit_log').select('id,tabela,entidade,acao,descricao,usuario_nome,criado_em,registro_id', { count: 'exact' })
    if (entidade) q = q.eq('entidade', entidade)
    if (c.busca) {
      const b = c.busca.replace(/[,()%*]/g, ' ').trim()
      q = q.or(`usuario_nome.ilike.%${b}%,descricao.ilike.%${b}%,tabela.ilike.%${b}%`)
    }
    const { data: d, count, error } = await aplicarConsulta(q, c, { coluna: 'criado_em', asc: false })
    if (error) throw error
    return { linhas: d as Log[], total: count ?? 0 }
  }
  return (
    <Tabela<Log>
      buscar={buscar}
      dependencias={[entidade]}
      chaveLinha={(l) => String(l.id)}
      porPagina={50}
      placeholderBusca="Usuário ou descrição"
      filtros={
        <select aria-label="Área" className="campo w-auto" value={entidade} onChange={(e) => setEntidade(e.target.value)}>
          <option value="">Todas as áreas</option>
          {['clientes', 'leads', 'motos', 'contratos', 'financeiro', 'site', 'configuracoes', 'usuarios'].map((x) => <option key={x} value={x}>{x}</option>)}
        </select>
      }
      colunas={[
        { chave: 'quando', titulo: 'Quando', ordenar: 'criado_em', mobile: 'meta', render: (l) => <span className="whitespace-nowrap text-cinza">{dataHora(l.criado_em)}</span> },
        { chave: 'quem', titulo: 'Quem', mobile: 'titulo', render: (l) => l.usuario_nome },
        { chave: 'o_que', titulo: 'O quê', mobile: 'sub', render: (l) => l.descricao || `${l.acao} em ${l.tabela}` },
        { chave: 'area', titulo: 'Área', render: (l) => <span className="text-cinza">{l.entidade}</span> },
      ]}
      exportar={{ nome: 'auditoria', colunas: [['Quando', (l) => dataHora(l.criado_em)], ['Quem', (l) => l.usuario_nome], ['Ação', (l) => l.acao], ['Descrição', (l) => l.descricao], ['Tabela', (l) => l.tabela], ['Registro', (l) => l.registro_id]] }}
      vazio={{ titulo: 'Nada no log' }}
    />
  )
}

const TABELAS_EXPORT: [string, string][] = [
  ['clientes', 'Clientes'], ['leads', 'Leads'], ['motos', 'Frota'], ['contratos', 'Contratos'], ['cobrancas', 'Cobranças'], ['pagamentos', 'Pagamentos'],
  ['contas_pagar', 'Contas a pagar'], ['caixa_movimentos', 'Movimentos de caixa'], ['vistorias', 'Vistorias'],
]
function ExportarDados() {
  const avisar = useAviso()
  const [ocupado, setOcupado] = useState('')
  async function exportar(t: string, nome: string) {
    setOcupado(t)
    try {
      const linhas: Record<string, unknown>[] = []
      for (let de = 0; ; de += 1000) {
        const { data: d, error } = await supabase.from(t).select('*').range(de, de + 999)
        if (error) throw error
        linhas.push(...(d ?? []))
        if (!d || d.length < 1000) break
      }
      if (!linhas.length) return avisar('info', `${nome}: nada para exportar.`)
      const cols = Object.keys(linhas[0])
      await exportarExcel(`viploc-${t}-${hojeISO()}`, cols.map((c) => [c, (l: Record<string, unknown>) => {
        const v = l[c]
        return v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : (v as string | number)
      }]), linhas)
      avisar('ok', `${nome}: ${linhas.length} registro(s).`)
    } catch (e) {
      avisar('erro', mensagemErro(e))
    } finally {
      setOcupado('')
    }
  }
  return (
    <div className="flex flex-col gap-4">
      <p className="text-[14px] text-cinza">Baixe cópias completas em Excel. Você só exporta o que seu perfil pode ver. Para backup do banco inteiro, use também o backup automático do Supabase.</p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {TABELAS_EXPORT.map(([t, n]) => (
          <button key={t} type="button" disabled={!!ocupado} onClick={() => exportar(t, n)} className="cartao flex min-h-16 items-center justify-between gap-3 px-5 text-left hover:border-ouro/50">
            <span className="font-semibold">{n}</span>
            <span className="flex items-center gap-1 text-[13px] text-ouro">{ocupado === t ? 'Exportando…' : <><Download size={15} /> Excel</>}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

function Integracoes() {
  const itens = [
    ['Traccar (GPS)', 'Última localização no mapa, km automático e alerta de moto parada ou fora da área.'],
    ['Gateway de pagamento (Asaas, Mercado Pago ou Efí)', 'Pix com QR Code e boleto por parcela, com baixa automática pelo webhook.'],
    ['WhatsApp API oficial', 'Lembrete automático 1 dia antes, no dia e após o vencimento.'],
    ['Assinatura digital (ZapSign, Clicksign ou Autentique)', 'Envio do contrato por link e retorno do documento assinado.'],
    ['Relatório mensal por e-mail', 'No dia 1, o PDF do mês anterior enviado ao administrador. (O resumo diário por e-mail já funciona: veja Alertas e e-mail.)'],
  ]
  return (
    <div className="grid gap-3 lg:grid-cols-2">
      {itens.map(([t, d]) => (
        <div key={t} className="cartao flex flex-col gap-2 p-5">
          <div className="flex items-center justify-between gap-3"><p className="font-titulo font-bold">{t}</p><Selo>Fase 3</Selo></div>
          <p className="text-[14px] text-cinza">{d}</p>
        </div>
      ))}
      <div className="lg:col-span-2"><Vazio titulo="As credenciais dessas integrações ficarão aqui" texto="Elas serão guardadas no servidor (Supabase Secrets), nunca no navegador." /></div>
    </div>
  )
}
