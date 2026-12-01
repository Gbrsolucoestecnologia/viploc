-- =====================================================================
--  13. Tutorial do painel no primeiro acesso (por usuário, vale em
--  qualquer aparelho). O próprio usuário marca como visto ou pede de novo.
-- =====================================================================
alter table public.profiles add column tutorial_visto_em timestamptz;

create or replace function public.tutorial_concluido(p_visto boolean default true)
returns void
language sql
security definer
set search_path = public
as $$
  update public.profiles set tutorial_visto_em = case when p_visto then now() else null end where id = auth.uid();
$$;
revoke execute on function public.tutorial_concluido(boolean) from public, anon;
grant execute on function public.tutorial_concluido(boolean) to authenticated;
