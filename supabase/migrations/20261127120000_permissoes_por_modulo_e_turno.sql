-- Permissões de escrita por módulo (e, opcionalmente, por turno) aplicadas no banco.
--
-- Até aqui as políticas RLS liberavam escrita para qualquer usuário autenticado
-- e a separação por módulo existia só na interface. A partir desta migration,
-- toda escrita passa por has_module_role(), que consulta admin_roles.
--
-- admin_roles: uma linha por (usuário, módulo). hora_inicio/hora_fim nulos =
-- sem restrição de turno. Com janela, o usuário só grava linhas cujo intervalo
-- inicio–fim caiba inteiro nela; tabelas sem horário ficam bloqueadas para ele.

-- ── 1. Janela de turno em admin_roles ────────────────────────────────────────

alter table admin_roles
  add column if not exists hora_inicio time,
  add column if not exists hora_fim    time;

alter table admin_roles
  add constraint admin_roles_janela_completa
    check ((hora_inicio is null) = (hora_fim is null)),
  add constraint admin_roles_janela_ordenada
    check (hora_inicio is null or hora_inicio < hora_fim);

-- ── 2. Formato dos horários (a função converte para time) ────────────────────

alter table "alocacao_2026.1"
  add constraint alocacao_horario_formato
    check (inicio ~ '^\d{2}:\d{2}$' and fim ~ '^\d{2}:\d{2}$');

alter table reservas_pontuais
  add constraint reservas_pontuais_horario_formato
    check (inicio ~ '^\d{2}:\d{2}$' and fim ~ '^\d{2}:\d{2}$');

-- ── 3. Função central de permissão ───────────────────────────────────────────

create or replace function public.has_module_role(
  p_module text,
  p_inicio text default null,
  p_fim    text default null
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from admin_roles r
    where r.user_id = auth.uid()
      and r.module in (p_module, 'all')
      and (
        r.hora_inicio is null
        or (
          p_inicio is not null and p_fim is not null
          and p_inicio::time >= r.hora_inicio
          and p_fim::time    <= r.hora_fim
        )
      )
  );
$$;

revoke execute on function public.has_module_role(text, text, text) from anon;

-- ── 4. Políticas ─────────────────────────────────────────────────────────────

-- alocacao_2026.1 → SAGE Map (com turno)
drop policy if exists "Enable insert for authenticated users" on "alocacao_2026.1";
drop policy if exists "Enable update for authenticated users" on "alocacao_2026.1";
drop policy if exists "Enable delete for authenticated users" on "alocacao_2026.1";

create policy "Inserção admin do Map" on "alocacao_2026.1" for insert to authenticated
  with check (has_module_role('map', inicio, fim));
create policy "Edição admin do Map" on "alocacao_2026.1" for update to authenticated
  using      (has_module_role('map', inicio, fim))
  with check (has_module_role('map', inicio, fim));
create policy "Remoção admin do Map" on "alocacao_2026.1" for delete to authenticated
  using (has_module_role('map', inicio, fim));

-- reservas_pontuais → módulo da própria linha (map ou rural), com turno
drop policy if exists "Enable insert for authenticated users" on reservas_pontuais;
drop policy if exists "Enable update for authenticated users" on reservas_pontuais;
drop policy if exists "Enable delete for authenticated users" on reservas_pontuais;

create policy "Inserção admin do módulo" on reservas_pontuais for insert to authenticated
  with check (has_module_role(modulo, inicio, fim));
create policy "Edição admin do módulo" on reservas_pontuais for update to authenticated
  using      (has_module_role(modulo, inicio, fim))
  with check (has_module_role(modulo, inicio, fim));
create policy "Remoção admin do módulo" on reservas_pontuais for delete to authenticated
  using (has_module_role(modulo, inicio, fim));

-- externas → SAGE Rural
drop policy if exists "Enable insert for authenticated users" on externas;
drop policy if exists "Enable update for authenticated users" on externas;
drop policy if exists "Enable delete for authenticated users" on externas;

create policy "Inserção admin do Rural" on externas for insert to authenticated
  with check (has_module_role('rural', inicio, fim));
create policy "Edição admin do Rural" on externas for update to authenticated
  using      (has_module_role('rural', inicio, fim))
  with check (has_module_role('rural', inicio, fim));
create policy "Remoção admin do Rural" on externas for delete to authenticated
  using (has_module_role('rural', inicio, fim));

-- salas_externas → SAGE Rural (sem horário)
drop policy if exists "Inserção apenas admin do Rural" on salas_externas;
drop policy if exists "Edição apenas admin do Rural" on salas_externas;
drop policy if exists "Remoção apenas admin do Rural" on salas_externas;

create policy "Inserção admin do Rural" on salas_externas for insert to authenticated
  with check (has_module_role('rural'));
create policy "Edição admin do Rural" on salas_externas for update to authenticated
  using (has_module_role('rural')) with check (has_module_role('rural'));
create policy "Remoção admin do Rural" on salas_externas for delete to authenticated
  using (has_module_role('rural'));

-- infra_salas → Map ou Rural (sem horário: admins com janela de turno não editam)
drop policy if exists "Escrita apenas autenticados - insert" on infra_salas;
drop policy if exists "Escrita apenas autenticados - update" on infra_salas;
drop policy if exists "Escrita apenas autenticados - delete" on infra_salas;

create policy "Inserção admin Map/Rural" on infra_salas for insert to authenticated
  with check (has_module_role('map') or has_module_role('rural'));
create policy "Edição admin Map/Rural" on infra_salas for update to authenticated
  using      (has_module_role('map') or has_module_role('rural'))
  with check (has_module_role('map') or has_module_role('rural'));
create policy "Remoção admin Map/Rural" on infra_salas for delete to authenticated
  using (has_module_role('map') or has_module_role('rural'));

-- auditorio → SAGE Auditório
drop policy if exists "authenticated_insert" on auditorio;
drop policy if exists "authenticated_update" on auditorio;
drop policy if exists "authenticated_delete" on auditorio;

create policy "Inserção admin do Auditório" on auditorio for insert to authenticated
  with check (has_module_role('auditorio'));
create policy "Edição admin do Auditório" on auditorio for update to authenticated
  using (has_module_role('auditorio')) with check (has_module_role('auditorio'));
create policy "Remoção admin do Auditório" on auditorio for delete to authenticated
  using (has_module_role('auditorio'));

-- manutencao → SAGE Manutenção
drop policy if exists "Enable insert for authenticated users" on manutencao;
drop policy if exists "Enable update for authenticated users" on manutencao;
drop policy if exists "Enable delete for authenticated users" on manutencao;

create policy "Inserção admin da Manutenção" on manutencao for insert to authenticated
  with check (has_module_role('manutencao'));
create policy "Edição admin da Manutenção" on manutencao for update to authenticated
  using (has_module_role('manutencao')) with check (has_module_role('manutencao'));
create policy "Remoção admin da Manutenção" on manutencao for delete to authenticated
  using (has_module_role('manutencao'));

-- alocacao_2025_2 (tabela legada, só leitura)
drop policy if exists "Update para autenticados" on alocacao_2025_2;
