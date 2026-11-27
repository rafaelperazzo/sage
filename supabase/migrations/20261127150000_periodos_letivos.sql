-- Cadastro de períodos letivos.
--
-- Até aqui o seletor de período do menu principal listava só os períodos que
-- já tinham alocações (valores distintos de alocacao_2026.1.periodo). Com esta
-- tabela, o admin com permissão total cria o período seguinte antes de haver
-- qualquer alocação nele, e o SAGE Map e o SAGE Rural já podem recebê-las.

create table if not exists periodos_letivos (
  periodo    text primary key
             check (periodo ~ '^\d{4}\.[12]$'),
  created_at timestamptz not null default now()
);

-- Períodos que já existem nas alocações (Map e Rural).
insert into periodos_letivos (periodo)
select distinct periodo from "alocacao_2026.1" where periodo ~ '^\d{4}\.[12]$'
union
select distinct periodo from externas where periodo ~ '^\d{4}\.[12]$'
on conflict do nothing;

alter table periodos_letivos enable row level security;

grant select on periodos_letivos to anon, authenticated;
grant insert on periodos_letivos to authenticated;

create policy "Leitura pública" on periodos_letivos for select
  to anon, authenticated using (true);

-- has_module_role('all') sem horário = papel 'all' sem janela de turno.
create policy "Inserção admin total" on periodos_letivos for insert
  to authenticated with check (has_module_role('all'));
