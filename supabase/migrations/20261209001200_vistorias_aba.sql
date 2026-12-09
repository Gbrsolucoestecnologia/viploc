-- =====================================================================
--  Aba "Vistorias" no painel: pneus dianteiro/traseiro, nome de quem
--  assinou o termo e anexos da vistoria (fotos extras e termo presencial
--  assinado em papel), que podem ser enviados mesmo depois de concluída.
-- =====================================================================

alter table public.vistorias
  add column if not exists pneu_dianteiro text not null default ''
    check (pneu_dianteiro in ('', 'bom', 'regular', 'ruim', 'trocar')),
  add column if not exists pneu_traseiro text not null default ''
    check (pneu_traseiro in ('', 'bom', 'regular', 'ruim', 'trocar')),
  add column if not exists cliente_termo text not null default '' check (length(cliente_termo) <= 120);

create table if not exists public.vistoria_anexos (
  id uuid primary key default gen_random_uuid(),
  vistoria_id uuid not null references public.vistorias (id) on delete restrict,
  tipo text not null default 'foto' check (tipo in ('foto', 'termo_presencial', 'orcamento', 'outro')),
  titulo text not null check (length(trim(titulo)) between 1 and 160),
  arquivo_path text not null check (arquivo_path like 'vistorias/%'),
  criado_por uuid references public.profiles (id) default auth.uid(),
  criado_em timestamptz not null default now(),
  excluido_em timestamptz
);
create index if not exists vistoria_anexos_vistoria on public.vistoria_anexos (vistoria_id) where excluido_em is null;

-- Só o "excluir" (excluido_em) pode mudar depois de enviado.
create or replace function public.vistoria_anexos_proteger()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.vistoria_id is distinct from old.vistoria_id or new.arquivo_path is distinct from old.arquivo_path
     or new.criado_por is distinct from old.criado_por or new.criado_em is distinct from old.criado_em then
    raise exception 'O anexo não pode ser alterado; envie um novo.' using errcode = '42501';
  end if;
  return new;
end;
$$;
drop trigger if exists vistoria_anexos_proteger on public.vistoria_anexos;
create trigger vistoria_anexos_proteger before update on public.vistoria_anexos
  for each row execute function public.vistoria_anexos_proteger();
drop trigger if exists vistoria_anexos_auditoria on public.vistoria_anexos;
create trigger vistoria_anexos_auditoria after insert or update on public.vistoria_anexos
  for each row execute function public.trg_auditoria('contratos', 'vistoria_id');

alter table public.vistoria_anexos enable row level security;
create policy "vistoria anexos ver" on public.vistoria_anexos for select
  using (public.pode('contratos', 'ver') or public.pode('frota', 'ver'));
create policy "vistoria anexos criar" on public.vistoria_anexos for insert
  with check (public.pode('contratos', 'editar') and criado_por = auth.uid());
create policy "vistoria anexos excluir" on public.vistoria_anexos for update
  using (public.pode('contratos', 'editar')) with check (public.pode('contratos', 'editar'));
