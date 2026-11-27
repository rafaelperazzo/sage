// Regras de permissão de escrita por módulo — espelho, no frontend, da função
// has_module_role() do banco (supabase/migrations/*_permissoes_por_modulo_e_turno.sql).
// O banco é quem garante a regra; aqui ela só decide o que a interface oferece.

// Escopo especial que concede admin em todos os módulos.
export const ALL_MODULES = 'all'

export type ModuleKey = 'map' | 'auditorio' | 'manutencao' | 'rural'

// Uma linha de `admin_roles`. Janela nula = sem restrição de turno; com janela,
// o usuário só edita registros cujo intervalo inicio–fim caiba inteiro nela.
export interface AdminRole {
  module: string
  hora_inicio: string | null // "HH:MM"
  hora_fim: string | null    // "HH:MM"
}

export interface JanelaTurno {
  inicio: string // "HH:MM"
  fim: string    // "HH:MM"
}

// O Postgres devolve `time` como "HH:MM:SS"; a aplicação trabalha com "HH:MM".
export function normalizarHora(hora: string | null): string | null {
  return hora ? hora.slice(0, 5) : null
}

function rolesDoModulo(roles: AdminRole[], module: ModuleKey): AdminRole[] {
  return roles.filter((r) => r.module === module || r.module === ALL_MODULES)
}

// Admin do módulo em algum turno (selo "Modo Admin", botões de criação).
export function temPapelNoModulo(roles: AdminRole[], module: ModuleKey): boolean {
  return rolesDoModulo(roles, module).length > 0
}

// Permissão total: papel 'all' sem janela de turno (ex: criar períodos letivos).
export function temPermissaoTotal(roles: AdminRole[]): boolean {
  return roles.some((r) => r.module === ALL_MODULES && !r.hora_inicio && !r.hora_fim)
}

// Pode gravar um registro do módulo no intervalo inicio–fim? Sem horário
// (ex: infraestrutura da sala), só quem não tem restrição de turno.
export function podeEditar(roles: AdminRole[], module: ModuleKey, inicio?: string, fim?: string): boolean {
  return rolesDoModulo(roles, module).some((r) => {
    if (!r.hora_inicio || !r.hora_fim) return true
    if (!inicio || !fim) return false
    return inicio >= r.hora_inicio && fim <= r.hora_fim
  })
}

// Janela de turno do usuário no módulo — null se ele tiver algum papel sem
// restrição (ou nenhum papel). Com várias janelas, usa a que começa mais cedo.
export function janelaDoModulo(roles: AdminRole[], module: ModuleKey): JanelaTurno | null {
  const doModulo = rolesDoModulo(roles, module)
  if (doModulo.length === 0 || doModulo.some((r) => !r.hora_inicio || !r.hora_fim)) return null
  const [primeira] = [...doModulo].sort((a, b) => a.hora_inicio!.localeCompare(b.hora_inicio!))
  return { inicio: primeira!.hora_inicio!, fim: primeira!.hora_fim! }
}

export function mensagemForaDaJanela(janela: JanelaTurno): string {
  return `Sem permissão: você só pode alterar horários entre ${janela.inicio} e ${janela.fim}.`
}

// ── Opções de horário dos formulários ──────────────────────────────────────
// Com janela, as listas de Início/Fim só oferecem horários dentro dela.

export function horariosDeInicio(horas: string[], janela?: JanelaTurno | null): string[] {
  return janela ? horas.filter((h) => h >= janela.inicio && h < janela.fim) : horas
}

export function horariosDeFim(limites: string[], janela?: JanelaTurno | null): string[] {
  return janela ? limites.filter((h) => h > janela.inicio && h <= janela.fim) : limites
}

// Fim sugerido que passaria da janela (ex: célula das 11:00 + 2h) é encurtado até o fim dela.
export function limitarFim(fim: string, janela?: JanelaTurno | null): string {
  return janela && fim > janela.fim ? janela.fim : fim
}
