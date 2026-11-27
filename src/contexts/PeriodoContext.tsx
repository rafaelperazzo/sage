import { createContext, useContext, useState, useEffect, type ReactNode } from 'react'
import { fetchPeriodos, insertPeriodo } from '../lib/supabase'
import { unirPeriodos } from '../lib/periodos'

interface PeriodoContextValue {
  periodo: string
  setPeriodo: (p: string) => void
  periodos: string[]
  loadingPeriodos: boolean
  // Cria o período (só admin com permissão total) e já o seleciona.
  adicionarPeriodo: (p: string) => Promise<void>
}

const PeriodoContext = createContext<PeriodoContextValue | null>(null)

export function PeriodoProvider({ children }: { children: ReactNode }) {
  const [periodos, setPeriodos] = useState<string[]>([])
  const [periodo, setPeriodo] = useState<string>('')
  const [loadingPeriodos, setLoadingPeriodos] = useState(true)

  useEffect(() => {
    fetchPeriodos()
      .then(({ periodos: lista, padrao }) => {
        setPeriodos(lista)
        // Período mais recente com alocações (um período novo, vazio, não vira padrão)
        setPeriodo(padrao)
      })
      .catch(console.error)
      .finally(() => setLoadingPeriodos(false))
  }, [])

  async function adicionarPeriodo(novo: string) {
    await insertPeriodo(novo)
    setPeriodos((atuais) => unirPeriodos(atuais, [novo]))
    setPeriodo(novo)
  }

  return (
    <PeriodoContext.Provider value={{ periodo, setPeriodo, periodos, loadingPeriodos, adicionarPeriodo }}>
      {children}
    </PeriodoContext.Provider>
  )
}

export function usePeriodo(): PeriodoContextValue {
  const ctx = useContext(PeriodoContext)
  if (!ctx) throw new Error('usePeriodo deve ser usado dentro de <PeriodoProvider>')
  return ctx
}
