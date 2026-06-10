import { useEffect, useMemo, useState } from 'react'
import type { CSSProperties, KeyboardEvent } from 'react'
import { Button, Card, Input, Select, Skeleton, Tag, Tooltip } from 'antd'
import { ArrowLeft, Download, FileDown, Sparkles, WandSparkles } from 'lucide-react'
import { ApiRequestError, generateResume, listResumeTemplates } from '../../lib/api'
import { notifyError, notifySuccess } from '../../lib/error-events'
import type {
  AnalyzeResumeResult,
  GenerateResumePayload,
  JobStage,
  OutputLanguage,
  ResumeTemplate,
  TodayUsage,
} from '../../types/api'
import type { Navigate } from '../../types/navigation'
import { QuotaCard } from '../../components/ui/QuotaCard'
import './generator.css'

const { TextArea } = Input

type GeneratorPageProps = {
  go: Navigate
  isAuthenticated: boolean
  setAnalyzeResult: (result: AnalyzeResumeResult) => void
  setUsage: (usage: TodayUsage | null) => void
  usage: TodayUsage | null
}

const jobStageOptions: Array<{ value: JobStage; label: string; hint: string }> = [
  { value: 'campus', label: '校招', hint: '强调课程、竞赛与校园项目' },
  { value: 'internship', label: '实习', hint: '突出基础、项目与可培养性' },
  { value: 'social', label: '社招', hint: '突出业务结果与独立交付' },
  { value: 'graduate', label: '研究生', hint: '强调科研、论文与技术深度' },
  { value: 'career_change', label: '转行', hint: '提炼迁移能力和岗位相关经历' },
]

const languageOptions: Array<{ value: OutputLanguage; label: string; hint: string }> = [
  { value: 'zh', label: '中文', hint: '适合国内岗位投递' },
  { value: 'en', label: '英文', hint: '适合外企、海外项目或英文 JD' },
]

const emptyForm: GenerateResumePayload = {
  templateId: '',
  name: '',
  targetRole: '',
  phone: '',
  email: '',
  city: '',
  education: '',
  skills: '',
  projects: '',
  internships: '',
  awards: '',
  selfEvaluation: '',
  jobDescription: '',
  jobStage: 'social',
  outputLanguage: 'zh',
  downloadFormat: 'none',
}

function openDownload(url: string) {
  window.open(url, '_blank', 'noopener,noreferrer')
}

function formReady(form: GenerateResumePayload) {
  return Boolean(
    form.templateId
    && form.name.trim()
    && form.targetRole.trim().length >= 2
    && form.education.trim().length >= 10
    && form.skills.trim().length >= 10
    && form.projects.trim().length >= 20,
  )
}

export function GeneratorPage({ go, isAuthenticated, setAnalyzeResult, setUsage, usage }: GeneratorPageProps) {
  const [templates, setTemplates] = useState<ResumeTemplate[]>([])
  const [form, setForm] = useState<GenerateResumePayload>(emptyForm)
  const [isLoadingTemplates, setIsLoadingTemplates] = useState(false)
  const [runningAction, setRunningAction] = useState<'edit' | 'pdf' | 'docx' | null>(null)
  const selectedTemplate = useMemo(
    () => templates.find((template) => template.id === form.templateId),
    [form.templateId, templates],
  )
  const canSubmit = formReady(form) && !runningAction && usage?.remaining !== 0
  const selectedStage = jobStageOptions.find((option) => option.value === form.jobStage)

  useEffect(() => {
    if (!isAuthenticated) {
      go('login')
      return
    }

    setIsLoadingTemplates(true)
    void listResumeTemplates()
      .then((result) => {
        setTemplates(result.items)
        setForm((current) => ({
          ...current,
          templateId: current.templateId || result.items[0]?.id || '',
        }))
      })
      .catch((error) => {
        notifyError(error instanceof ApiRequestError ? error.message : '获取简历模板失败。')
      })
      .finally(() => setIsLoadingTemplates(false))
  }, [go, isAuthenticated])

  function update<K extends keyof GenerateResumePayload>(key: K, value: GenerateResumePayload[K]) {
    setForm((current) => ({ ...current, [key]: value }))
  }

  function selectTemplate(templateId: string) {
    update('templateId', templateId)
  }

  function handleTemplateKeyDown(event: KeyboardEvent<HTMLDivElement>, templateId: string) {
    if (event.key !== 'Enter' && event.key !== ' ') return
    event.preventDefault()
    selectTemplate(templateId)
  }

  async function runGenerate(action: 'edit' | 'pdf' | 'docx') {
    if (!canSubmit) return

    setRunningAction(action)
    try {
      const result = await generateResume({
        ...form,
        downloadFormat: action === 'edit' ? 'none' : action,
      })
      setAnalyzeResult(result)
      setUsage(result.usage)
      notifySuccess(action === 'edit' ? '简历已生成，正在进入编辑导出。' : '简历已生成，正在打开下载地址。')

      if (result.download?.downloadUrl) {
        openDownload(result.download.downloadUrl)
      }

      if (action === 'edit') {
        go('edit', { params: { id: result.versionId } })
      }
    } catch (error) {
      notifyError(error instanceof ApiRequestError ? error.message : '一键生成简历失败，请稍后重试。')
    } finally {
      setRunningAction(null)
    }
  }

  return (
    <section className="page generator-page generator-layout">
      <div className="page-heading generator-heading">
        <Button
          className="icon-button"
          icon={<ArrowLeft size={18} />}
          onClick={() => go('home')}
          shape="circle"
          type="text"
          aria-label="返回首页"
        />
        <div>
          <span className="eyebrow">开源模板生成</span>
          <h2>一键生成可下载简历</h2>
          <p className="page-subtitle">选择 LapisCV 开源风格模板，填写真实素材后生成 Markdown、Word 或 PDF。</p>
        </div>
      </div>

      <div className="generator-shell">
        <form className="form-card generator-form" onSubmit={(event) => event.preventDefault()}>
          <section className="generator-section">
            <div className="generator-section__head">
              <span>1</span>
              <h3>选择模板</h3>
            </div>
            {isLoadingTemplates ? (
              <div className="generator-template-grid">
                {[0, 1, 2, 3].map((item) => (
                  <Card className="generator-template-card" key={item}>
                    <Skeleton active paragraph={{ rows: 3 }} title={{ width: '60%' }} />
                  </Card>
                ))}
              </div>
            ) : (
              <div className="generator-template-grid">
                {templates.map((template) => (
                  <Card
                    className={form.templateId === template.id ? 'generator-template-card is-selected' : 'generator-template-card'}
                    key={template.id}
                    hoverable
                    onClick={() => selectTemplate(template.id)}
                    onKeyDown={(event) => handleTemplateKeyDown(event, template.id)}
                    role="button"
                    tabIndex={0}
                    style={{ '--generator-template-accent': template.accent } as CSSProperties & Record<string, string>}
                  >
                    <span className="generator-template-card__tone" />
                    <strong>{template.name}</strong>
                    <small>{template.scenario}</small>
                    <p>{template.description}</p>
                    <Tag color="cyan">{template.license.name}</Tag>
                  </Card>
                ))}
              </div>
            )}
          </section>

          <section className="generator-section">
            <div className="generator-section__head">
              <span>2</span>
              <h3>填写基础信息</h3>
            </div>
            <div className="generator-field-grid">
              <label className="field">
                <span>姓名 *</span>
                <Input size="large" value={form.name} onChange={(event) => update('name', event.target.value)} placeholder="例如：张同学" />
              </label>
              <label className="field">
                <span>目标岗位 *</span>
                <Input size="large" value={form.targetRole} onChange={(event) => update('targetRole', event.target.value)} placeholder="例如：Java 后端开发工程师" />
              </label>
              <label className="field">
                <span>手机号</span>
                <Input size="large" value={form.phone} onChange={(event) => update('phone', event.target.value)} placeholder="用于简历联系方式" />
              </label>
              <label className="field">
                <span>邮箱</span>
                <Input size="large" value={form.email} onChange={(event) => update('email', event.target.value)} placeholder="用于简历联系方式" />
              </label>
              <label className="field">
                <span>城市</span>
                <Input size="large" value={form.city} onChange={(event) => update('city', event.target.value)} placeholder="例如：广州" />
              </label>
              <label className="field">
                <span>求职阶段</span>
                <Select
                  className="generator-select"
                  size="large"
                  value={form.jobStage}
                  onChange={(value) => update('jobStage', value)}
                  options={jobStageOptions.map((option) => ({ value: option.value, label: option.label }))}
                />
                <small>{selectedStage?.hint}</small>
              </label>
            </div>
          </section>

          <section className="generator-section">
            <div className="generator-section__head">
              <span>3</span>
              <h3>填写简历素材</h3>
            </div>
            <label className="field">
              <span>教育经历 *</span>
              <TextArea autoSize={{ minRows: 4, maxRows: 8 }} value={form.education} onChange={(event) => update('education', event.target.value)} placeholder="学校、专业、时间、绩点、核心课程、奖学金等。" />
            </label>
            <label className="field">
              <span>专业技能 *</span>
              <TextArea autoSize={{ minRows: 5, maxRows: 10 }} value={form.skills} onChange={(event) => update('skills', event.target.value)} placeholder="技术栈、工具、语言、框架、数据库、云服务等。" />
            </label>
            <label className="field">
              <span>项目或核心经历 *</span>
              <TextArea autoSize={{ minRows: 6, maxRows: 12 }} value={form.projects} onChange={(event) => update('projects', event.target.value)} placeholder="项目背景、负责模块、技术方案、解决的问题、真实结果。" />
            </label>
            <label className="field">
              <span>实习 / 工作经历</span>
              <TextArea autoSize={{ minRows: 4, maxRows: 9 }} value={form.internships} onChange={(event) => update('internships', event.target.value)} placeholder="公司、岗位、时间、职责和产出。" />
            </label>
            <label className="field">
              <span>奖项证书</span>
              <TextArea autoSize={{ minRows: 3, maxRows: 8 }} value={form.awards} onChange={(event) => update('awards', event.target.value)} placeholder="竞赛、证书、软著、论文等真实信息。" />
            </label>
            <label className="field">
              <span>自我评价</span>
              <TextArea autoSize={{ minRows: 3, maxRows: 7 }} value={form.selfEvaluation} onChange={(event) => update('selfEvaluation', event.target.value)} placeholder="可填写个人优势、职业偏好、稳定性等。" />
            </label>
            <label className="field">
              <span>目标 JD</span>
              <TextArea autoSize={{ minRows: 4, maxRows: 9 }} value={form.jobDescription} onChange={(event) => update('jobDescription', event.target.value)} placeholder="粘贴 JD 后会更贴合岗位，不填也可以生成。" />
            </label>

            <div className="generator-language-row">
              {languageOptions.map((option) => (
                <Button
                  className={form.outputLanguage === option.value ? 'generator-language-card is-selected' : 'generator-language-card'}
                  key={option.value}
                  onClick={() => update('outputLanguage', option.value)}
                  type="default"
                >
                  <strong>{option.label}</strong>
                  <small>{option.hint}</small>
                </Button>
              ))}
            </div>
          </section>
        </form>

        <aside className="generator-aside">
          <QuotaCard isAuthenticated={isAuthenticated} usage={usage} />
          <Card className="generator-action-card">
            <span className="eyebrow">当前模板</span>
            <h3>{selectedTemplate?.name ?? '请选择模板'}</h3>
            <p>{selectedTemplate?.description ?? '模板加载后可以开始生成。'}</p>
            <div className="generator-action-card__license">
              <Sparkles size={16} />
              <span>{selectedTemplate?.license.name ?? 'LapisCV open-source style'}</span>
            </div>
            <Tooltip title={canSubmit ? '' : '请先补齐必填信息，并确认今日次数未用完'}>
              <Button
                block
                className="generator-primary-button"
                disabled={!canSubmit}
                icon={<WandSparkles size={18} />}
                loading={runningAction === 'edit'}
                onClick={() => void runGenerate('edit')}
                size="large"
                type="primary"
              >
                生成并编辑
              </Button>
            </Tooltip>
            <Button
              block
              disabled={!canSubmit}
              icon={<FileDown size={18} />}
              loading={runningAction === 'pdf'}
              onClick={() => void runGenerate('pdf')}
              size="large"
            >
              一键生成 PDF
            </Button>
            <Button
              block
              disabled={!canSubmit}
              icon={<Download size={18} />}
              loading={runningAction === 'docx'}
              onClick={() => void runGenerate('docx')}
              size="large"
            >
              一键生成 Word
            </Button>
          </Card>
        </aside>
      </div>
    </section>
  )
}

export default GeneratorPage
