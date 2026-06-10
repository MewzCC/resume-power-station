import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Button, Dropdown } from 'antd'
import type { MenuProps } from 'antd'
import { ChevronDown, Clock3, FileText, History, LogOut, Settings, UserRound, XCircle, Zap } from 'lucide-react'
import { navItems } from '../../lib/constants'
import { notify } from '../../lib/error-events'
import type { OptimizeStreamEvent, TodayUsage, User } from '../../types/api'
import type { Navigate, Page } from '../../types/navigation'
import { GlobalToast } from '../ui/GlobalToast'
import { QuotaCard } from '../ui/QuotaCard'

type AppLayoutProps = {
  children: ReactNode
  isAuthenticated: boolean
  isCheckingAuth: boolean
  logout: () => Promise<void>
  page: Page
  pageTitle: string
  usage: TodayUsage | null
  user: User | null
  analysisStartedAt?: number | null
  cancelAnalysis?: () => void
  isAnalyzing?: boolean
  serverStage?: OptimizeStreamEvent | null
  go: Navigate
}

export function AppLayout({
  children,
  go,
  isAuthenticated,
  isCheckingAuth,
  logout,
  page,
  pageTitle,
  usage,
  user,
  analysisStartedAt,
  cancelAnalysis,
  isAnalyzing,
  serverStage,
}: AppLayoutProps) {
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false)
  const [analysisElapsedSeconds, setAnalysisElapsedSeconds] = useState(0)

  useEffect(() => {
    if (!isAnalyzing || analysisStartedAt === null || analysisStartedAt === undefined) return undefined

    const updateElapsed = () => {
      setAnalysisElapsedSeconds(Math.floor((Date.now() - analysisStartedAt) / 1000))
    }
    updateElapsed()
    const timer = window.setInterval(updateElapsed, 1000)

    return () => window.clearInterval(timer)
  }, [analysisStartedAt, isAnalyzing])

  function closeUserMenuAndGo(target: Page) {
    setIsUserMenuOpen(false)
    go(target)
  }

  function formatElapsed(seconds: number) {
    const minutes = Math.floor(seconds / 60)
    const rest = seconds % 60
    return `${minutes}:${rest.toString().padStart(2, '0')}`
  }

  const userMenuItems: MenuProps['items'] = [
    {
      key: 'resumes',
      icon: <FileText size={16} />,
      label: '我的简历',
      onClick: () => closeUserMenuAndGo('dashboard-resumes'),
    },
    {
      key: 'history',
      icon: <History size={16} />,
      label: '优化历史',
      onClick: () => closeUserMenuAndGo('dashboard-history'),
    },
    {
      key: 'settings',
      icon: <Settings size={16} />,
      label: '账号设置',
      onClick: () => {
        setIsUserMenuOpen(false)
        notify('账号设置暂未开放，后续会接入资料与安全配置。')
      },
    },
    { type: 'divider' },
    {
      key: 'logout',
      danger: true,
      icon: <LogOut size={16} />,
      label: '退出登录',
      onClick: () => {
        setIsUserMenuOpen(false)
        void logout()
      },
    },
  ]

  return (
    <div className="app-shell">
      <GlobalToast />
      <header className="topbar">
        <span className="brand" onClick={() => go('home')}>
          <span className="brand__bolt">
            <Zap size={26} fill="currentColor" />
          </span>
          <span>
            <strong>简历发电站</strong>
            <small>给你的简历加点料</small>
          </span>
        </span>

        <nav aria-label="主导航">
          {navItems.map((item) => (
            <Button
              className={page === item.id ? 'nav-pill nav-pill--active' : 'nav-pill'}
              key={item.id}
              onClick={() => go(item.id)}
              type="text"
            >
              {item.label}
            </Button>
          ))}
        </nav>

        <div className="topbar-actions">
          <QuotaCard compact isAuthenticated={isAuthenticated} isLoading={isCheckingAuth} usage={usage} />
          {isAuthenticated ? (
            <Dropdown
              menu={{ items: userMenuItems }}
              onOpenChange={setIsUserMenuOpen}
              open={isUserMenuOpen}
              placement="bottomRight"
              trigger={['click']}
            >
              <Button className={`user-chip ${isUserMenuOpen ? 'is-open' : ''}`} type="text">
                <UserRound size={16} />
                <span>{user?.name || user?.email}</span>
                <ChevronDown size={15} />
              </Button>
            </Dropdown>
          ) : (
            <div className="auth-actions">
              <Button className="nav-pill" onClick={() => go('login')} type="text">
                登录
              </Button>
              <Button className="button button--primary button--small" onClick={() => go('register')} type="primary">
                注册
              </Button>
            </div>
          )}
        </div>
      </header>

      {isAuthenticated && isAnalyzing && page !== 'optimizer' && (
        <div className="analysis-persistent-bar" role="status" aria-live="polite">
          <span className="analysis-live-dot" aria-hidden="true" />
          <div>
            <strong>{serverStage?.message ?? 'AI 分析仍在后台进行中'}</strong>
            <small>切换页面不会中断任务，完成后会自动进入结果页。</small>
          </div>
          <span className="analysis-persistent-time">
            <Clock3 size={15} />
            {formatElapsed(analysisElapsedSeconds)}
          </span>
          <Button className="button button--ghost button--small" onClick={() => go('optimizer')}>
            返回查看
          </Button>
          <Button className="analysis-persistent-cancel" onClick={cancelAnalysis} type="text" aria-label="取消分析">
            <XCircle size={18} />
          </Button>
        </div>
      )}

      <main>
        <div className="mobile-title">
          <span>{pageTitle}</span>
          <QuotaCard compact isAuthenticated={isAuthenticated} isLoading={isCheckingAuth} usage={usage} />
        </div>
        {children}
      </main>
    </div>
  )
}
