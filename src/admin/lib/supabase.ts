import { createClient } from '@supabase/supabase-js'

// Configure em .env (veja .env.example). A chave anônima/publicável é pública
// por definição; a segurança vem das regras de acesso (RLS) do banco.
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const chave = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const supabaseConfigurado = Boolean(url && chave)

export const supabase = createClient(url || 'http://localhost', chave || 'chave-ausente', {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: 'viploc-admin' },
})
