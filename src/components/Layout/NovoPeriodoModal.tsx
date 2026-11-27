import { useState, type FormEvent } from 'react'
import { BaseModal } from '../Modal/BaseModal'
import { usePeriodo } from '../../contexts/PeriodoContext'
import { periodoValido, proximoPeriodo } from '../../lib/periodos'

interface NovoPeriodoModalProps {
  onClose: () => void
}

// Criação de período letivo (só admin com permissão total). O período criado
// aparece no seletor do menu e fica selecionado, pronto para receber alocações
// no SAGE Map e no SAGE Rural.
export function NovoPeriodoModal({ onClose }: NovoPeriodoModalProps) {
  const { periodos, adicionarPeriodo } = usePeriodo()
  const [valor, setValor] = useState(() => proximoPeriodo(periodos[periodos.length - 1] ?? ''))
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const periodo = valor.trim()
    if (!periodoValido(periodo)) {
      setErro('Use o formato AAAA.1 ou AAAA.2 (ex: 2027.1).')
      return
    }
    if (periodos.includes(periodo)) {
      setErro(`O período ${periodo} já existe.`)
      return
    }
    setSalvando(true)
    setErro(null)
    try {
      await adicionarPeriodo(periodo)
      onClose()
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Não foi possível criar o período.')
      setSalvando(false)
    }
  }

  return (
    <BaseModal title="Novo período letivo" onClose={onClose} size="sm">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="novo-periodo" className="block text-sm font-medium text-gray-700 mb-1">
            Período
          </label>
          <input
            id="novo-periodo"
            value={valor}
            onChange={(e) => { setValor(e.target.value); setErro(null) }}
            placeholder="2027.1"
            autoFocus
            className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <p className="text-xs text-gray-500 mt-1">
            Formato AAAA.1 ou AAAA.2. O período fica disponível no seletor para alocações no SAGE Map e no SAGE Rural.
          </p>
        </div>

        {erro && <p className="text-sm text-red-600" role="alert">{erro}</p>}

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm rounded-md text-gray-600 hover:bg-gray-100"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={salvando}
            className="px-4 py-2 text-sm rounded-md bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {salvando ? 'Criando...' : 'Criar período'}
          </button>
        </div>
      </form>
    </BaseModal>
  )
}
