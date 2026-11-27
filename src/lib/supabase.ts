import { createClient } from '@supabase/supabase-js'
import { normalizarHora } from './permissoes'
import { unirPeriodos } from './periodos'
import type { AdminRole } from './permissoes'
import type { Alocacao, AlocacaoInput, InfraSala, InfraSalaInput, SalaExternaCadastrada, Reserva, ReservaInput, Manutencao, ManutencaoInput, ModuloReserva, ReservaPontual, ReservaPontualInput } from '../types'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Variáveis de ambiente VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY são obrigatórias.')
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

// Nome da tabela — isolado aqui para facilitar manutenção
export const TABLE_NAME = 'alocacao_2026.1'

// ── Períodos letivos ────────────────────────────────────────────

export const PERIODOS_TABLE = 'periodos_letivos'

export interface PeriodosDisponiveis {
  // Cadastrados (periodos_letivos) somados aos que já têm alocações, para que
  // nenhum período com dados some do seletor.
  periodos: string[]
  // Mais recente com alocações no SAGE Map — o padrão do seletor, para que um
  // período recém-criado (ainda vazio) não vire o padrão de quem visita.
  padrao: string
}

export async function fetchPeriodos(): Promise<PeriodosDisponiveis> {
  const [cadastrados, alocados] = await Promise.all([
    supabase.from(PERIODOS_TABLE).select('periodo'),
    supabase.from(TABLE_NAME).select('periodo'),
  ])

  if (cadastrados.error) throw cadastrados.error
  if (alocados.error) throw alocados.error

  const comAlocacoes = unirPeriodos((alocados.data as { periodo: string }[]).map((r) => r.periodo))
  const periodos = unirPeriodos((cadastrados.data as { periodo: string }[]).map((r) => r.periodo), comAlocacoes)

  return { periodos, padrao: comAlocacoes[comAlocacoes.length - 1] ?? periodos[periodos.length - 1] ?? '' }
}

// Só admin com permissão total (papel 'all' sem janela de turno) — garantido pela RLS.
export async function insertPeriodo(periodo: string): Promise<void> {
  const { error } = await supabase.from(PERIODOS_TABLE).insert({ periodo })
  if (error) {
    if (error.code === '23505') throw new Error(`O período ${periodo} já existe.`)
    if (error.code === '42501') throw new Error('Sem permissão: apenas o administrador geral pode criar períodos.')
    throw error
  }
}

// ── Operações de leitura (filtradas por período) ────────────────

export async function fetchAlocacoes(periodo: string): Promise<Alocacao[]> {
  const { data, error } = await supabase
    .from(TABLE_NAME)
    .select('*')
    .eq('periodo', periodo)
    .order('dia_semana')
    .order('inicio')

  if (error) throw error
  return data as Alocacao[]
}

export async function fetchSalasAlocacao(): Promise<string[]> {
  const pageSize = 1000
  const salas = new Set<string>()

  for (let from = 0; ; from += pageSize) {
    const { data, error } = await supabase
      .from(TABLE_NAME)
      .select('sala')
      .range(from, from + pageSize - 1)

    if (error) throw error

    for (const row of data as { sala: string }[]) {
      if (row.sala) salas.add(row.sala)
    }

    if (data.length < pageSize) break
  }

  return Array.from(salas).sort()
}

export async function fetchAlocacoesPorSala(sala: string, periodo: string): Promise<Alocacao[]> {
  const { data, error } = await supabase
    .from(TABLE_NAME)
    .select('*')
    .eq('sala', sala)
    .eq('periodo', periodo)
    .order('dia_semana')
    .order('inicio')

  if (error) throw error
  return data as Alocacao[]
}

// ── Operações CRUD ──────────────────────────────────────────────

// Quando o RLS barra um DELETE, o Postgres não devolve erro — só remove 0
// linhas. Conferir o retorno evita a interface mostrar "removido" à toa.
// (UPDATE com .single() já falha sozinho; INSERT barrado devolve erro 42501.)
function garantirRemocao(data: unknown[] | null, esperado: number): void {
  if ((data?.length ?? 0) < esperado) {
    throw new Error('Sem permissão para remover este registro (ou ele já foi removido).')
  }
}

export async function insertAlocacao(input: AlocacaoInput, periodo: string): Promise<Alocacao> {
  const { data, error } = await supabase
    .from(TABLE_NAME)
    .insert({ ...input, periodo })
    .select()
    .single()

  if (error) throw error
  return data as Alocacao
}

// Insere várias alocações em uma única requisição — o PostgREST aplica o
// insert em lote atomicamente (todas entram ou nenhuma).
export async function insertAlocacoes(inputs: AlocacaoInput[], periodo: string): Promise<Alocacao[]> {
  const { data, error } = await supabase
    .from(TABLE_NAME)
    .insert(inputs.map((input) => ({ ...input, periodo })))
    .select()

  if (error) throw error
  return data as Alocacao[]
}

export async function updateAlocacao(id: number, input: AlocacaoInput): Promise<Alocacao> {
  const { data, error } = await supabase
    .from(TABLE_NAME)
    .update(input)
    .eq('id', id)
    .select()
    .single()

  if (error) throw error
  return data as Alocacao
}

export async function deleteAlocacao(id: number): Promise<void> {
  const { data, error } = await supabase
    .from(TABLE_NAME)
    .delete()
    .eq('id', id)
    .select('id')

  if (error) throw error
  garantirRemocao(data, 1)
}

// Grava várias alocações existentes em uma única requisição (upsert pelo id) —
// atômico: todas são alteradas ou nenhuma.
export async function updateAlocacoes(rows: Alocacao[]): Promise<Alocacao[]> {
  const { data, error } = await supabase
    .from(TABLE_NAME)
    .upsert(rows, { onConflict: 'id' })
    .select()

  if (error) throw error
  return data as Alocacao[]
}

// Remove várias alocações em uma única requisição (atômico).
export async function deleteAlocacoes(ids: number[]): Promise<void> {
  const { data, error } = await supabase
    .from(TABLE_NAME)
    .delete()
    .in('id', ids)
    .select('id')

  if (error) throw error
  garantirRemocao(data, ids.length)
}

// ── Infraestrutura das salas ─────────────────────────────────────

export const INFRA_SALAS_TABLE = 'infra_salas'

interface InfraSalaRow {
  id: number
  sala: string
  cadeiras: number
  computadores: number
  projetor: number
  tv: number
  hdmi: number
  arcondicionado: number
}

function mapInfraSala(row: InfraSalaRow): InfraSala {
  return {
    id: row.id,
    sala: row.sala,
    cadeiras: row.cadeiras,
    computadores: row.computadores,
    projetor: Boolean(row.projetor),
    tv: Boolean(row.tv),
    hdmi: Boolean(row.hdmi),
    arCondicionado: Boolean(row.arcondicionado),
  }
}

export async function fetchInfraSalas(): Promise<InfraSala[]> {
  const { data, error } = await supabase
    .from(INFRA_SALAS_TABLE)
    .select('*')
    .order('sala')

  if (error) throw error
  return (data as InfraSalaRow[]).map(mapInfraSala)
}

export async function upsertInfraSala(input: InfraSalaInput): Promise<InfraSala> {
  const { data, error } = await supabase
    .from(INFRA_SALAS_TABLE)
    .upsert(
      {
        sala: input.sala,
        cadeiras: input.cadeiras,
        computadores: input.computadores,
        projetor: Number(input.projetor),
        tv: Number(input.tv),
        hdmi: Number(input.hdmi),
        arcondicionado: Number(input.arCondicionado),
      },
      { onConflict: 'sala' }
    )
    .select()
    .single()

  if (error) throw error
  return mapInfraSala(data as InfraSalaRow)
}

// ── Auditório ───────────────────────────────────────────────────

export const AUDITORIO_TABLE = 'auditorio'

export async function fetchReservasMes(ano: number, mes: number): Promise<Reserva[]> {
  const dataInicio = `${ano}-${String(mes).padStart(2, '0')}-01`
  const lastDay = new Date(ano, mes, 0).getDate()
  const dataFim = `${ano}-${String(mes).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`

  const { data, error } = await supabase
    .from(AUDITORIO_TABLE)
    .select('*')
    .gte('data', dataInicio)
    .lte('data', dataFim)
    .order('data')
    .order('inicio')

  if (error) throw error
  return data as Reserva[]
}

export async function insertReserva(input: ReservaInput): Promise<Reserva> {
  const { data, error } = await supabase
    .from(AUDITORIO_TABLE)
    .insert(input)
    .select()
    .single()

  if (error) throw error
  return data as Reserva
}

export async function updateReserva(id: number, input: ReservaInput): Promise<Reserva> {
  const { data, error } = await supabase
    .from(AUDITORIO_TABLE)
    .update(input)
    .eq('id', id)
    .select()
    .single()

  if (error) throw error
  return data as Reserva
}

export async function deleteReserva(id: number): Promise<void> {
  const { error } = await supabase
    .from(AUDITORIO_TABLE)
    .delete()
    .eq('id', id)

  if (error) throw error
}

// ── Manutenção ──────────────────────────────────────────────────

export const MANUTENCAO_TABLE = 'manutencao'

export async function fetchManutencoes(): Promise<Manutencao[]> {
  const { data, error } = await supabase
    .from(MANUTENCAO_TABLE)
    .select('*')
    .order('data_abertura', { ascending: false })

  if (error) throw error
  return data as Manutencao[]
}

export async function insertManutencao(input: ManutencaoInput): Promise<Manutencao> {
  const { data, error } = await supabase
    .from(MANUTENCAO_TABLE)
    .insert(input)
    .select()
    .single()

  if (error) throw error
  return data as Manutencao
}

export async function updateManutencao(id: number, input: ManutencaoInput): Promise<Manutencao> {
  const { data, error } = await supabase
    .from(MANUTENCAO_TABLE)
    .update(input)
    .eq('id', id)
    .select()
    .single()

  if (error) throw error
  return data as Manutencao
}

export async function deleteManutencao(id: number): Promise<void> {
  const { error } = await supabase
    .from(MANUTENCAO_TABLE)
    .delete()
    .eq('id', id)

  if (error) throw error
}

// ── Externas (SAGE Rural) ───────────────────────────────────────

export const EXTERNAS_TABLE_NAME = 'externas'

// Cadastro de salas externas sem alocação ("PREDIO - SALA XX"). A lista de
// salas do Rural é a união das salas de `externas` com as desta tabela.
export const SALAS_EXTERNAS_TABLE = 'salas_externas'

export async function fetchSalasExternas(): Promise<{ salas: string[]; cadastradas: SalaExternaCadastrada[] }> {
  const pageSize = 1000
  const salas = new Set<string>()

  const { data: cadastradas, error: errorCadastradas } = await supabase
    .from(SALAS_EXTERNAS_TABLE)
    .select('id, sala')
    .order('sala')

  if (errorCadastradas) throw errorCadastradas
  for (const row of cadastradas as SalaExternaCadastrada[]) salas.add(row.sala)

  for (let from = 0; ; from += pageSize) {
    const { data, error } = await supabase
      .from(EXTERNAS_TABLE_NAME)
      .select('sala')
      .range(from, from + pageSize - 1)

    if (error) throw error

    for (const row of data as { sala: string }[]) {
      if (row.sala) salas.add(row.sala)
    }

    if (data.length < pageSize) break
  }

  return { salas: Array.from(salas).sort(), cadastradas: cadastradas as SalaExternaCadastrada[] }
}

export async function insertSalaExterna(sala: string): Promise<void> {
  const { error } = await supabase
    .from(SALAS_EXTERNAS_TABLE)
    .insert({ sala })

  if (error) throw error
}

export async function updateSalaExterna(id: number, sala: string): Promise<void> {
  const { error } = await supabase
    .from(SALAS_EXTERNAS_TABLE)
    .update({ sala })
    .eq('id', id)

  if (error) throw error
}

export async function deleteSalaExterna(id: number): Promise<void> {
  const { error } = await supabase
    .from(SALAS_EXTERNAS_TABLE)
    .delete()
    .eq('id', id)

  if (error) throw error
}

// Onde a sala é referenciada pelo nome (alocações de qualquer período,
// reservas pontuais, infraestrutura, manutenção). Retorna a descrição de cada
// uso encontrado — vazio se a sala não estiver em uso.
export async function usosSalaExterna(sala: string): Promise<string[]> {
  const fontes = [
    { tabela: EXTERNAS_TABLE_NAME, coluna: 'sala', descricao: 'alocações' },
    { tabela: RESERVAS_PONTUAIS_TABLE, coluna: 'sala', descricao: 'reservas pontuais' },
    { tabela: INFRA_SALAS_TABLE, coluna: 'sala', descricao: 'dados de infraestrutura' },
    { tabela: MANUTENCAO_TABLE, coluna: 'sala_local', descricao: 'chamados de manutenção' },
  ]
  const contagens = await Promise.all(
    fontes.map(async ({ tabela, coluna }) => {
      const { count, error } = await supabase
        .from(tabela)
        .select('*', { count: 'exact', head: true })
        .eq(coluna, sala)
      if (error) throw error
      return count ?? 0
    })
  )
  return fontes.filter((_, i) => contagens[i]! > 0).map((f) => f.descricao)
}

export async function fetchAlocacoesExternas(periodo: string): Promise<Alocacao[]> {
  const { data, error } = await supabase
    .from(EXTERNAS_TABLE_NAME)
    .select('*')
    .eq('periodo', periodo)
    .order('dia_semana')
    .order('inicio')

  if (error) throw error
  return data as Alocacao[]
}

export async function fetchAlocacoesExternasPorSala(sala: string, periodo: string): Promise<Alocacao[]> {
  const { data, error } = await supabase
    .from(EXTERNAS_TABLE_NAME)
    .select('*')
    .eq('sala', sala)
    .eq('periodo', periodo)
    .order('dia_semana')
    .order('inicio')

  if (error) throw error
  return data as Alocacao[]
}

export async function insertAlocacaoExterna(input: AlocacaoInput, periodo: string): Promise<Alocacao> {
  const { data, error } = await supabase
    .from(EXTERNAS_TABLE_NAME)
    .insert({ ...input, periodo })
    .select()
    .single()

  if (error) throw error
  return data as Alocacao
}

export async function insertAlocacoesExternas(inputs: AlocacaoInput[], periodo: string): Promise<Alocacao[]> {
  const { data, error } = await supabase
    .from(EXTERNAS_TABLE_NAME)
    .insert(inputs.map((input) => ({ ...input, periodo })))
    .select()

  if (error) throw error
  return data as Alocacao[]
}

export async function updateAlocacaoExterna(id: number, input: AlocacaoInput): Promise<Alocacao> {
  const { data, error } = await supabase
    .from(EXTERNAS_TABLE_NAME)
    .update(input)
    .eq('id', id)
    .select()
    .single()

  if (error) throw error
  return data as Alocacao
}

export async function deleteAlocacaoExterna(id: number): Promise<void> {
  const { error } = await supabase
    .from(EXTERNAS_TABLE_NAME)
    .delete()
    .eq('id', id)

  if (error) throw error
}

// Grava várias alocações existentes em uma única requisição (upsert pelo id) —
// atômico: todas são alteradas ou nenhuma.
export async function updateAlocacoesExternas(rows: Alocacao[]): Promise<Alocacao[]> {
  const { data, error } = await supabase
    .from(EXTERNAS_TABLE_NAME)
    .upsert(rows, { onConflict: 'id' })
    .select()

  if (error) throw error
  return data as Alocacao[]
}

// Remove várias alocações em uma única requisição (atômico).
export async function deleteAlocacoesExternas(ids: number[]): Promise<void> {
  const { error } = await supabase
    .from(EXTERNAS_TABLE_NAME)
    .delete()
    .in('id', ids)

  if (error) throw error
}

// ── Papéis de administrador por módulo ───────────────────────────

export const ADMIN_ROLES_TABLE = 'admin_roles'

export async function fetchAdminRoles(userId: string): Promise<AdminRole[]> {
  const { data, error } = await supabase
    .from(ADMIN_ROLES_TABLE)
    .select('module, hora_inicio, hora_fim')
    .eq('user_id', userId)

  if (error) throw error
  return (data as AdminRole[]).map((r) => ({
    module: r.module,
    hora_inicio: normalizarHora(r.hora_inicio),
    hora_fim: normalizarHora(r.hora_fim),
  }))
}

// ── Reservas pontuais (SAGE Map e SAGE Rural) ────────────────────

export const RESERVAS_PONTUAIS_TABLE = 'reservas_pontuais'

export async function fetchReservasPontuaisDesde(modulo: ModuloReserva, desde: string): Promise<ReservaPontual[]> {
  const { data, error } = await supabase
    .from(RESERVAS_PONTUAIS_TABLE)
    .select('*')
    .eq('modulo', modulo)
    .gte('data', desde)
    .order('data')
    .order('inicio')

  if (error) throw error
  return data as ReservaPontual[]
}

export async function insertReservaPontual(input: ReservaPontualInput): Promise<ReservaPontual> {
  const { data, error } = await supabase
    .from(RESERVAS_PONTUAIS_TABLE)
    .insert(input)
    .select()
    .single()

  if (error) throw error
  return data as ReservaPontual
}

export async function updateReservaPontual(id: number, input: ReservaPontualInput): Promise<ReservaPontual> {
  const { data, error } = await supabase
    .from(RESERVAS_PONTUAIS_TABLE)
    .update(input)
    .eq('id', id)
    .select()
    .single()

  if (error) throw error
  return data as ReservaPontual
}

export async function deleteReservaPontual(id: number): Promise<void> {
  const { data, error } = await supabase
    .from(RESERVAS_PONTUAIS_TABLE)
    .delete()
    .eq('id', id)
    .select('id')

  if (error) throw error
  garantirRemocao(data, 1)
}
