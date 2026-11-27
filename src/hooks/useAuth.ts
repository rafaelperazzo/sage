import { useState, useEffect } from 'react'
import type { User } from '@supabase/supabase-js'
import { supabase, fetchAdminRoles } from '../lib/supabase'
import { ALL_MODULES, janelaDoModulo, podeEditar, temPapelNoModulo, temPermissaoTotal } from '../lib/permissoes'
import type { AdminRole, JanelaTurno, ModuleKey } from '../lib/permissoes'

export type { ModuleKey } from '../lib/permissoes'

interface UseAuthReturn {
  user: User | null
  // Admin do módulo em algum turno.
  isAdmin: boolean
  // Papel 'all' sem janela de turno (ações gerais, como criar período letivo).
  isAdminTotal: boolean
  // Pode gravar um registro do módulo no intervalo inicio–fim (sem horário:
  // só admins sem restrição de turno).
  canEdit: (inicio?: string, fim?: string) => boolean
  // Janela de turno do usuário no módulo (null = sem restrição).
  janela: JanelaTurno | null
  loading: boolean
  signIn: (email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
}

// Admin é definido por módulo, via a tabela `admin_roles` (user_id → module,
// onde module = 'all' concede acesso a todos os módulos, com janela de turno
// opcional). Passar o módulo da página atual para saber o que o usuário logado
// pode editar *nela*. As políticas RLS do banco aplicam a mesma regra.
export function useAuth(module?: ModuleKey): UseAuthReturn {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [roles, setRoles] = useState<AdminRole[]>([])

  useEffect(() => {
    // Sessão inicial
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null)
      setLoading(false)
    })

    // Escutar mudanças de autenticação
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
    })

    return () => subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!user) { setRoles([]); return }
    fetchAdminRoles(user.id)
      .then(setRoles)
      .catch(() => setRoles([]))
  }, [user])

  async function signIn(email: string, password: string) {
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error
  }

  async function signOut() {
    const { error } = await supabase.auth.signOut()
    if (error) throw error
  }

  return {
    user,
    isAdmin: module !== undefined
      ? temPapelNoModulo(roles, module)
      : roles.some((r) => r.module === ALL_MODULES),
    isAdminTotal: temPermissaoTotal(roles),
    canEdit: (inicio, fim) => module !== undefined && podeEditar(roles, module, inicio, fim),
    janela: module !== undefined ? janelaDoModulo(roles, module) : null,
    loading,
    signIn,
    signOut,
  }
}
