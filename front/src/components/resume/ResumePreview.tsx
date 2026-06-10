import { Button, Segmented } from 'antd'
import { FileText } from 'lucide-react'
import { buildPreviewData } from '../../lib/analysis-adapter'
import type { Navigate } from '../../types/navigation'
import type { OptimizedResume, ResumeEditorSection, ResumePreviewData } from '../../types/resume'
import './resume.css'

type ExportStatus = {
  label: string
  progress: number
  state: 'idle' | 'running' | 'done' | 'failed'
}

type ResumePreviewProps = {
  exportStatus?: ExportStatus
  go: Navigate
  onOpenPreview?: () => void
  optimizedResume?: OptimizedResume | null
  preview?: ResumePreviewData
  sections?: ResumeEditorSection[]
}

export function ResumePreview({ exportStatus, go, onOpenPreview, optimizedResume, preview, sections }: ResumePreviewProps) {
  const data = preview ?? buildPreviewData(optimizedResume ?? undefined)
  const progress = Math.max(0, Math.min(exportStatus?.progress ?? 0, 100))
  const totalSections = sections?.length ?? optimizedResume?.editorSections?.length ?? 0

  return (
    <aside className="resume-preview">
      <Segmented
        block
        className="lapis-switch"
        options={[
          { label: 'LapisCV', value: 'lapis-cv' },
          { label: 'Serif', value: 'lapis-cv-serif' },
        ]}
        value={data.theme}
      />
      <div className="paper-preview">
        {data.isPlaceholder && <span className="preview-badge">预览</span>}
        <h4>{data.name}</h4>
        <p>{data.title}</p>
        <div className="preview-lines">
          {data.lines.map((line) => <span key={line}>{line}</span>)}
        </div>
        {totalSections > 0 && <small className="preview-count">{totalSections} 个模块</small>}
        <Button className="play-button" icon={<FileText size={22} />} onClick={onOpenPreview} shape="circle" type="default" aria-label="打开全局预览" />
      </div>
      {exportStatus?.state === 'running' && (
        <div className="progress-toast">
          <span>{exportStatus.label}</span>
          <div><i style={{ width: `${progress}%` }} /></div>
        </div>
      )}
      <Button className="button button--ghost" onClick={() => go('support')} style={{ margin: '5px 0' }} type="default">
        去赞助支持
      </Button>
    </aside>
  )
}
