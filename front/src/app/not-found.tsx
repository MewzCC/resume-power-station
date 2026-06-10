import { Button } from 'antd'
import { Compass, Home, RotateCcw } from 'lucide-react'
import type { Navigate } from '../types/navigation'
import '../styles/route-state.css'

type NotFoundPageProps = {
  go: Navigate
  path: string
}

export function NotFoundPage({ go, path }: NotFoundPageProps) {
  return (
    <section className="page route-state-page">
      <div className="route-state-card">
        <span className="route-state-icon">
          <Compass size={34} />
        </span>
        <div>
          <span className="eyebrow">404</span>
          <h1>页面不存在</h1>
          <p>没有找到路径：{path}。可能是链接写错了，或者这个页面还没有开放。</p>
        </div>
        <div className="route-actions">
          <Button className="button button--primary" icon={<Home size={18} />} onClick={() => go('home')} type="primary">
            返回首页
          </Button>
          <Button className="button button--ghost" icon={<RotateCcw size={18} />} onClick={() => go('optimizer')} type="default">
            去免费优化
          </Button>
        </div>
      </div>
    </section>
  )
}

export default NotFoundPage
