import type { LapisTheme } from '../schemas/resume.js'

export type ResumeTemplate = {
  id: string
  name: string
  description: string
  scenario: string
  theme: LapisTheme
  accent: string
  license: {
    name: string
    source: string
  }
  guide: string
}

const lapisLicense = {
  name: 'LapisCV open-source style',
  source: 'back/third_party_licenses/LapisCV_LICENSE',
}

export const resumeTemplates: ResumeTemplate[] = [
  {
    id: 'lapis-engineer',
    name: 'LapisCV 工程师项目版',
    description: '强调技术栈、项目职责、性能指标和工程交付，适合后端、前端、测试、算法等岗位。',
    scenario: '社招 / 实习 / 校招技术岗',
    theme: 'lapis-cv',
    accent: '#0f9f9a',
    license: lapisLicense,
    guide: '使用 LapisCV 清爽单栏结构。项目经历放在教育经历之后、实习经历之前；每个项目 3-4 条 bullet，突出技术栈、职责动作、性能/质量/效率结果。',
  },
  {
    id: 'lapis-campus',
    name: 'LapisCV 校招通用版',
    description: '突出教育背景、课程/竞赛/校园项目与可培养性，适合应届生和低年级实习。',
    scenario: '校招 / 暑期实习',
    theme: 'lapis-cv',
    accent: '#2563eb',
    license: lapisLicense,
    guide: '使用 LapisCV 紧凑校园结构。教育经历靠前，项目经历与校园经历并重；弱化空泛自评，增加课程、竞赛、证书和团队协作证据。',
  },
  {
    id: 'lapis-serif-research',
    name: 'LapisCV Serif 研究生版',
    description: '偏学术与研究表达，适合研究助理、算法、数据、科研实习和升学材料。',
    scenario: '研究生 / 科研 / 数据岗位',
    theme: 'lapis-cv-serif',
    accent: '#7c3aed',
    license: lapisLicense,
    guide: '使用 LapisCV Serif 风格。突出研究方向、论文/课题、实验方法、数据规模、工具链和结论；保持正式、克制、可信。',
  },
  {
    id: 'lapis-business',
    name: 'LapisCV 业务成果版',
    description: '突出业务理解、跨团队沟通、数据指标和落地结果，适合产品、运营、数据分析岗位。',
    scenario: '产品 / 运营 / 数据分析',
    theme: 'lapis-cv',
    accent: '#db7c26',
    license: lapisLicense,
    guide: '使用 LapisCV 结果导向结构。经历 bullet 先写业务目标，再写动作与指标；技能区按业务分析、工具、协作能力分组。',
  },
]

export function listResumeTemplates() {
  return resumeTemplates.map(({ guide, ...template }) => template)
}

export function findResumeTemplate(templateId: string) {
  return resumeTemplates.find((template) => template.id === templateId)
}
