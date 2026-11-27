import { useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { MapPin, Calendar, BarChart2, LogIn, LogOut, Building2, Info, Wrench, Home, GraduationCap, Sprout, Plus } from 'lucide-react'
import { NovoPeriodoModal } from './NovoPeriodoModal'
import { useAuth } from '../../hooks/useAuth'
import { usePeriodo } from '../../contexts/PeriodoContext'

const APP_REPO = 'rafaelperazzo/sage'
const APP_VERSION_BADGE_URL = `https://img.shields.io/github/v/tag/${APP_REPO}?sort=semver&label=vers%C3%A3o&color=16a34a`

const NAV_ITEMS = [
  { to: '/', label: 'Início', icon: Home },
  { to: '/map', label: 'SAGE Map', icon: MapPin },
  { to: '/agenda', label: 'SAGE Agenda', icon: Calendar },
  { to: '/report', label: 'SAGE Report', icon: BarChart2 },
  { to: '/auditorio', label: 'SAGE Auditório', icon: Building2 },
  { to: '/manutencao', label: 'SAGE Manutenção', icon: Wrench },
  { to: '/grade', label: 'SAGE Grade', icon: GraduationCap },
  { to: '/rural', label: 'SAGE Rural', icon: Sprout },
  { to: '/sobre', label: 'Sobre', icon: Info },
]

export function Header() {
  const { user, signOut, isAdminTotal } = useAuth()
  const [novoPeriodoAberto, setNovoPeriodoAberto] = useState(false)
  const navigate = useNavigate()
  const { periodo, setPeriodo, periodos, loadingPeriodos } = usePeriodo()

  async function handleSignOut() {
    await signOut()
    navigate('/map')
  }

  return (
    <header className="bg-white border-b border-gray-200 shadow-sm">
      <div className="max-w-screen-xl mx-auto px-4 flex items-center justify-between h-14">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2">
            <span className="font-bold text-lg text-gray-800 tracking-tight select-none">
              SAGE
            </span>
          </div>
          <nav className="flex items-center gap-1">
            {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  `flex items-center gap-1.5 px-3 py-1.5 rounded text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                  }`
                }
              >
                <Icon size={15} />
                {label}
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          {/* Seletor de período */}
          <div className="flex items-center gap-1.5">
            <label className="text-xs text-gray-500 hidden sm:block whitespace-nowrap">
              Período:
            </label>
            <select
              value={periodo}
              onChange={(e) => setPeriodo(e.target.value)}
              disabled={loadingPeriodos || periodos.length === 0}
              className="border border-gray-300 rounded-md px-2 py-1 text-sm text-gray-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50"
            >
              {loadingPeriodos && <option>Carregando...</option>}
              {periodos.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
            {isAdminTotal && (
              <button
                onClick={() => setNovoPeriodoAberto(true)}
                title="Novo período letivo"
                aria-label="Novo período letivo"
                className="p-1 rounded text-gray-500 hover:text-blue-700 hover:bg-blue-50 transition-colors"
              >
                <Plus size={16} />
              </button>
            )}
          </div>
          {novoPeriodoAberto && <NovoPeriodoModal onClose={() => setNovoPeriodoAberto(false)} />}

          {/* Auth */}
          {user ? (
            <div className="flex items-center gap-3">
              <span className="text-xs text-gray-500 hidden sm:block">
                {user.email}
              </span>
              <button
                onClick={handleSignOut}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded text-sm text-gray-600 hover:text-red-600 hover:bg-red-50 transition-colors"
              >
                <LogOut size={15} />
                Sair
              </button>
            </div>
          ) : (
            <NavLink
              to="/login"
              className={({ isActive }) =>
                `flex items-center gap-1.5 px-3 py-1.5 rounded text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                }`
              }
            >
              <LogIn size={15} />
              Admin
            </NavLink>
          )}

          <img src={APP_VERSION_BADGE_URL} alt="Versão mais recente do SAGE" className="h-5" />
        </div>
      </div>
    </header>
  )
}
