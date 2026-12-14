import { useState } from 'react'
import { mensagemErro } from '../lib/erros'
import { mascaraCep, mascaraCpf, mascaraTelefone, soDigitos } from '../lib/formato'
import { supabase } from '../lib/supabase'
import { APLICATIVOS } from '../lib/tipos'
import { cpfValido, emailValido, telefoneValido } from '../lib/validacao'
import { Campo, Modal, useAviso } from '../ui/base'

export type Cliente = {
  id: string; nome: string; cpf: string; cpf_mascarado: string; rg: string; data_nascimento: string | null; telefone: string; email: string
  cep: string; endereco: string; numero: string; complemento: string; bairro: string; cidade: string; uf: string
  profissao: string; aplicativos: string[]; cnh_numero: string; cnh_categoria: string; cnh_validade: string | null
  referencia_nome: string; referencia_telefone: string; status: string; motivo_bloqueio: string; consentimento_lgpd_em: string | null
  observacoes: string; criado_em: string; cadastro_pendente: boolean; origem: string
}

const VAZIO = {
  nome: '', cpf: '', rg: '', data_nascimento: '', telefone: '', email: '', cep: '', endereco: '', numero: '', complemento: '', bairro: '',
  cidade: 'Fortaleza', uf: 'CE', profissao: '', aplicativos: [] as string[], cnh_numero: '', cnh_categoria: '', cnh_validade: '',
  referencia_nome: '', referencia_telefone: '', observacoes: '', consentimento: false,
}

export function ClienteForm({ aberto, cliente, onFechar, onSalvo }: { aberto: boolean; cliente?: Cliente | null; onFechar: () => void; onSalvo: (id: string) => void }) {
  const avisar = useAviso()
  const [f, setF] = useState(() =>
    cliente
      ? {
          ...VAZIO, ...cliente, cpf: mascaraCpf(cliente.cpf), telefone: mascaraTelefone(cliente.telefone), referencia_telefone: mascaraTelefone(cliente.referencia_telefone),
          data_nascimento: cliente.data_nascimento ?? '', cnh_validade: cliente.cnh_validade ?? '', consentimento: !!cliente.consentimento_lgpd_em,
        }
      : VAZIO,
  )
  const [erros, setErros] = useState<Record<string, string>>({})
  const [salvando, setSalvando] = useState(false)
  const set = (k: string, v: unknown) => setF((x) => ({ ...x, [k]: v }))

  async function buscarCep(v: string) {
    const cep = soDigitos(v)
    if (cep.length !== 8) return
    try {
      const r = await fetch(`https://viacep.com.br/ws/${cep}/json/`)
      const d = await r.json()
      if (!d.erro) setF((x) => ({ ...x, endereco: d.logradouro || x.endereco, bairro: d.bairro || x.bairro, cidade: d.localidade || x.cidade, uf: d.uf || x.uf }))
    } catch {
      /* sem internet ou serviço fora: o usuário digita */
    }
  }

  async function salvar() {
    const e: Record<string, string> = {}
    if (f.nome.trim().split(/\s+/).length < 2) e.nome = 'Informe nome e sobrenome.'
    if (!cpfValido(f.cpf)) e.cpf = 'CPF inválido.'
    if (!telefoneValido(f.telefone)) e.telefone = 'Telefone com DDD.'
    if (f.email && !emailValido(f.email)) e.email = 'E-mail inválido.'
    if (f.cnh_categoria && !/A/i.test(f.cnh_categoria)) e.cnh_categoria = 'Precisa ter categoria A.'
    if (f.referencia_telefone && !telefoneValido(f.referencia_telefone)) e.referencia_telefone = 'Telefone com DDD.'
    if (!cliente && !f.consentimento) e.consentimento = 'Registre o consentimento do cliente.'
    setErros(e)
    if (Object.keys(e).length) return avisar('erro', 'Confira os campos destacados.')
    setSalvando(true)
    const dados = {
      nome: f.nome.trim(), cpf: soDigitos(f.cpf), rg: f.rg, data_nascimento: f.data_nascimento || null, telefone: soDigitos(f.telefone),
      email: f.email.trim(), cep: soDigitos(f.cep), endereco: f.endereco, numero: f.numero, complemento: f.complemento, bairro: f.bairro,
      cidade: f.cidade, uf: f.uf.toUpperCase().slice(0, 2), profissao: f.profissao, aplicativos: f.aplicativos, cnh_numero: f.cnh_numero,
      cnh_categoria: f.cnh_categoria.toUpperCase(), cnh_validade: f.cnh_validade || null, referencia_nome: f.referencia_nome,
      referencia_telefone: soDigitos(f.referencia_telefone), observacoes: f.observacoes,
      ...(f.consentimento && !cliente?.consentimento_lgpd_em ? { consentimento_lgpd_em: new Date().toISOString() } : {}),
      // Pré-cadastro do chat: some do alerta quando CNH e endereço forem preenchidos.
      ...(cliente?.cadastro_pendente && f.cnh_numero && f.cnh_categoria && f.cnh_validade && f.endereco ? { cadastro_pendente: false } : {}),
    }
    const r = cliente
      ? await supabase.from('clientes').update(dados).eq('id', cliente.id).select('id').single()
      : await supabase.from('clientes').insert(dados).select('id').single()
    setSalvando(false)
    if (r.error) return avisar('erro', mensagemErro(r.error))
    avisar('ok', cliente ? 'Cliente atualizado.' : 'Cliente cadastrado.')
    onSalvo(r.data.id)
  }

  const input = (k: keyof typeof VAZIO, rotulo: string, extra: { mascara?: (v: string) => string; tipo?: string; classe?: string; obrigatorio?: boolean; ajuda?: string; onBlur?: (v: string) => void } = {}) => (
    <Campo rotulo={rotulo} erro={erros[k]} className={extra.classe} obrigatorio={extra.obrigatorio} ajuda={extra.ajuda}>
      {(p) => (
        <input
          {...p}
          type={extra.tipo ?? 'text'}
          className="campo"
          value={String(f[k] ?? '')}
          onChange={(e) => set(k, extra.mascara ? extra.mascara(e.target.value) : e.target.value)}
          onBlur={extra.onBlur ? (e) => extra.onBlur!(e.target.value) : undefined}
        />
      )}
    </Campo>
  )

  return (
    <Modal
      aberto={aberto}
      onFechar={onFechar}
      titulo={cliente ? 'Editar cliente' : 'Novo cliente'}
      largura="lg"
      rodape={<><button type="button" className="botao-sec" onClick={onFechar}>Cancelar</button><button type="button" className="botao-ouro" disabled={salvando} onClick={salvar}>{salvando ? 'Salvando…' : 'Salvar'}</button></>}
    >
      <div className="flex flex-col gap-6">
        <section className="grid gap-4 sm:grid-cols-2">
          <p className="rotulo sm:col-span-2">Dados pessoais</p>
          {input('nome', 'Nome completo', { classe: 'sm:col-span-2', obrigatorio: true })}
          {input('cpf', 'CPF', { mascara: mascaraCpf, obrigatorio: true })}
          {input('rg', 'RG')}
          {input('data_nascimento', 'Data de nascimento', { tipo: 'date' })}
          {input('telefone', 'Telefone / WhatsApp', { mascara: mascaraTelefone, obrigatorio: true })}
          {input('email', 'E-mail', { tipo: 'email', classe: 'sm:col-span-2' })}
        </section>
        <section className="grid gap-4 sm:grid-cols-6">
          <p className="rotulo sm:col-span-6">Endereço</p>
          {input('cep', 'CEP', { mascara: mascaraCep, classe: 'sm:col-span-2', onBlur: buscarCep, ajuda: 'Preenche o endereço sozinho.' })}
          {input('endereco', 'Rua', { classe: 'sm:col-span-4' })}
          {input('numero', 'Número', { classe: 'sm:col-span-1' })}
          {input('complemento', 'Complemento', { classe: 'sm:col-span-2' })}
          {input('bairro', 'Bairro', { classe: 'sm:col-span-3' })}
          {input('cidade', 'Cidade', { classe: 'sm:col-span-4' })}
          {input('uf', 'UF', { classe: 'sm:col-span-2' })}
        </section>
        <section className="grid gap-4 sm:grid-cols-3">
          <p className="rotulo sm:col-span-3">Trabalho e CNH</p>
          {input('profissao', 'Profissão', { classe: 'sm:col-span-3' })}
          <fieldset className="sm:col-span-3">
            <legend className="mb-2 text-[13px] font-semibold text-cinza">Aplicativos em que trabalha</legend>
            <div className="flex flex-wrap gap-2">
              {APLICATIVOS.map((a) => {
                const on = f.aplicativos.includes(a)
                return (
                  <button key={a} type="button" aria-pressed={on} onClick={() => set('aplicativos', on ? f.aplicativos.filter((x) => x !== a) : [...f.aplicativos, a])} className={`min-h-10 rounded-full border px-4 text-[13px] font-semibold ${on ? 'border-ouro bg-ouro/15 text-ouro-claro' : 'border-borda-2 text-cinza'}`}>
                    {a}
                  </button>
                )
              })}
            </div>
          </fieldset>
          {input('cnh_numero', 'Nº da CNH')}
          {input('cnh_categoria', 'Categoria', { mascara: (v) => v.toUpperCase().replace(/[^A-E]/g, '').slice(0, 3), ajuda: 'Precisa incluir A.' })}
          {input('cnh_validade', 'Validade da CNH', { tipo: 'date' })}
        </section>
        <section className="grid gap-4 sm:grid-cols-2">
          <p className="rotulo sm:col-span-2">Contato de referência</p>
          {input('referencia_nome', 'Nome')}
          {input('referencia_telefone', 'Telefone', { mascara: mascaraTelefone })}
          <Campo rotulo="Observações" className="sm:col-span-2">{(p) => <textarea {...p} rows={3} className="campo resize-none" value={f.observacoes} onChange={(e) => set('observacoes', e.target.value)} />}</Campo>
        </section>
        {!cliente?.consentimento_lgpd_em && (
          <label className={`flex min-h-11 items-start gap-3 rounded-xl border p-3 text-[14px] ${erros.consentimento ? 'border-erro' : 'border-borda-2'}`}>
            <input type="checkbox" className="mt-0.5 size-5 accent-[#d4af37]" checked={f.consentimento} onChange={(e) => set('consentimento', e.target.checked)} />
            <span>O cliente autorizou o uso dos dados pessoais para análise e gestão da locação (LGPD). A data e a hora ficam registradas.</span>
          </label>
        )}
      </div>
    </Modal>
  )
}
