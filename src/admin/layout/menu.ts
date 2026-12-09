import {
  BarChart3, Bike, Boxes, ClipboardCheck, FileText, Globe, LayoutDashboard, Settings, ShieldCheck, Users, Wallet, Wrench,
} from 'lucide-react'
import type { Modulo } from '../lib/auth'

export const MENU: { rota: string; rotulo: string; curto: string; modulo: Modulo; icone: typeof Bike }[] = [
  { rota: '/admin', rotulo: 'Dashboard', curto: 'Início', modulo: 'dashboard', icone: LayoutDashboard },
  { rota: '/admin/clientes', rotulo: 'Clientes', curto: 'Clientes', modulo: 'clientes', icone: Users },
  { rota: '/admin/frota', rotulo: 'Frota', curto: 'Frota', modulo: 'frota', icone: Bike },
  { rota: '/admin/contratos', rotulo: 'Contratos', curto: 'Contratos', modulo: 'contratos', icone: FileText },
  { rota: '/admin/vistorias', rotulo: 'Vistorias', curto: 'Vistorias', modulo: 'contratos', icone: ClipboardCheck },
  { rota: '/admin/financeiro', rotulo: 'Financeiro', curto: 'Financeiro', modulo: 'financeiro', icone: Wallet },
  { rota: '/admin/manutencao', rotulo: 'Revisões & Manutenção', curto: 'Oficina', modulo: 'manutencao', icone: Wrench },
  { rota: '/admin/garantias', rotulo: 'Garantias', curto: 'Garantias', modulo: 'garantias', icone: ShieldCheck },
  { rota: '/admin/patrimonio', rotulo: 'Patrimônio', curto: 'Patrimônio', modulo: 'patrimonio', icone: Boxes },
  { rota: '/admin/relatorios', rotulo: 'Relatórios', curto: 'Relatórios', modulo: 'relatorios', icone: BarChart3 },
  { rota: '/admin/site', rotulo: 'Site', curto: 'Site', modulo: 'site', icone: Globe },
  { rota: '/admin/configuracoes', rotulo: 'Configurações', curto: 'Ajustes', modulo: 'configuracoes', icone: Settings },
]
