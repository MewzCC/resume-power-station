import type { OptimizedVersion, Resume, ResumeAnalysis } from '@prisma/client'
import { NotFoundError } from '../lib/domain-errors.js'
import { gradeFromScore } from '../lib/grade.js'
import { toJson } from '../lib/json.js'
import { prisma } from '../lib/prisma.js'
import type { GenerateResumeInput } from '../schemas/resume.js'
import { generateResumeMarkdown, promptVersions } from './ai.service.js'
import { buildVersionSnapshot } from './history-record.service.js'
import { buildDiffPayload } from './resume-diff.service.js'
import { findResumeTemplate, type ResumeTemplate } from './resume-template.service.js'
import {
  assertHasRemainingUsage,
  incrementUsage,
  type UsageIdentity,
} from './usage.service.js'

function originalTextFromInput(input: GenerateResumeInput) {
  return [
    `姓名：${input.name}`,
    `目标岗位：${input.targetRole}`,
    `手机：${input.phone || '【待补充】'}`,
    `邮箱：${input.email || '【待补充】'}`,
    `城市：${input.city || '【待补充】'}`,
    '',
    '教育经历：',
    input.education,
    '',
    '专业技能：',
    input.skills,
    '',
    '项目/核心经历：',
    input.projects,
    '',
    '实习/工作经历：',
    input.internships || '【待补充】',
    '',
    '奖项证书：',
    input.awards || '【待补充】',
    '',
    '自我评价：',
    input.selfEvaluation || '【待补充】',
  ].join('\n')
}

function generatedOptimizedJson(input: GenerateResumeInput, markdown: string, summary: string, suggestions: string[]) {
  return {
    profile: {
      original: input.selfEvaluation,
      optimized: summary,
      reason: '根据目标岗位和所选模板生成简历定位。',
      needsUserInput: suggestions,
    },
    skills: {
      optimized: input.skills
        .split(/\n|；|;|、/)
        .map((item) => item.trim())
        .filter(Boolean)
        .slice(0, 12),
      reason: '按岗位关键词重组技能表达。',
    },
    projects: [
      {
        title: `${input.targetRole}相关项目经历`,
        context: '由用户提供的项目/核心经历生成。',
        original: input.projects,
        optimizedBullets: markdown
          .split(/\r?\n/)
          .filter((line) => /^[-*]\s+/.test(line.trim()))
          .map((line) => line.replace(/^[-*]\s+/, '').trim())
          .slice(0, 6),
        reason: '将经历整理为简历项目 bullet，便于编辑和导出。',
        needsUserInput: suggestions,
      },
    ],
    internships: input.internships
      ? [{
          title: '实习/工作经历',
          original: input.internships,
          optimizedBullets: [],
          reason: '保留用户提供的实习或工作经历。',
          needsUserInput: suggestions,
        }]
      : [],
    campusExperience: [],
    additionalSuggestions: suggestions,
  }
}

function buildGeneratedResponse(params: {
  resume: Resume
  analysis: ResumeAnalysis
  version: OptimizedVersion
  markdown: string
  summary: string
  suggestions: string[]
  keywords: string[]
  usage: Awaited<ReturnType<typeof incrementUsage>>
    template: ResumeTemplate
  optimizedResume: ReturnType<typeof generatedOptimizedJson>
}) {
  const analysisPayload = {
    oneSentenceConclusion: params.summary,
    score: params.analysis.score,
    matchRate: params.analysis.matchRate,
    grade: gradeFromScore(params.analysis.score),
    mainProblems: [],
    valueExtraction: [],
    missingKeywords: params.keywords,
    questionsToAsk: params.suggestions,
    actionItems: params.suggestions,
  }
  const diff = buildDiffPayload({
    resume: params.resume,
    analysis: analysisPayload,
    optimizedResume: params.optimizedResume,
    version: params.version,
  })

  return {
    resumeId: params.resume.id,
    analysisId: params.analysis.id,
    versionId: params.version.id,
    remaining: params.usage.remaining,
    usage: params.usage,
    analysis: analysisPayload,
    optimizedResume: {
      ...params.optimizedResume,
      markdown: params.markdown,
      diff,
      beforeMarkdown: diff.beforeMarkdown,
      afterMarkdown: diff.afterMarkdown,
      score: diff.score,
      stats: diff.stats,
      summary: diff.summary,
      suggestions: diff.suggestions,
      changes: diff.changes,
      targetRole: diff.targetRole,
    },
    diff,
    beforeMarkdown: diff.beforeMarkdown,
    afterMarkdown: diff.afterMarkdown,
    score: diff.score,
    stats: diff.stats,
    summary: diff.summary,
    suggestions: diff.suggestions,
    changes: diff.changes,
    lapisMarkdown: params.markdown,
    targetRole: params.resume.targetJob,
    template: {
      id: params.template.id,
      name: params.template.name,
      theme: params.template.theme,
      license: params.template.license,
    },
  }
}

export async function generateResumeFromTemplate(input: GenerateResumeInput, identity: UsageIdentity) {
  await assertHasRemainingUsage(identity)
  const template = findResumeTemplate(input.templateId)

  if (!template) {
    throw new NotFoundError('简历模板不存在')
  }

  const generated = await generateResumeMarkdown(input, template.guide)
  const originalText = originalTextFromInput(input)
  const optimizedResume = generatedOptimizedJson(input, generated.markdown, generated.summary, generated.suggestions)

  const [resume, analysis, version] = await prisma.$transaction(async (tx) => {
    const createdResume = await tx.resume.create({
      data: {
        userId: identity.userId,
        originalName: `${input.name}-${input.targetRole}-一键生成简历.md`,
        originalText,
        targetJob: input.targetRole,
        jobDescription: input.jobDescription,
        jobStage: input.jobStage,
        outputLanguage: input.outputLanguage,
        optimizeLevel: 'standard',
      },
    })
    const createdAnalysis = await tx.resumeAnalysis.create({
      data: {
        resumeId: createdResume.id,
        score: 86,
        matchRate: input.jobDescription ? 82 : 75,
        analysisJson: toJson({
          oneSentenceConclusion: generated.summary,
          score: 86,
          matchRate: input.jobDescription ? 82 : 75,
          grade: gradeFromScore(86),
          mainProblems: [],
          valueExtraction: [],
          missingKeywords: generated.keywords,
          questionsToAsk: generated.suggestions,
          actionItems: generated.suggestions,
        }),
        skillName: 'resume-generator',
        skillVersion: 'lapiscv_template_v1',
        promptVersion: promptVersions.generate,
      },
    })
    const createdVersion = await tx.optimizedVersion.create({
      data: {
        resumeId: createdResume.id,
        versionName: `一键生成 - ${template.name}`,
        optimizedJson: toJson(optimizedResume),
        lapisMarkdown: generated.markdown,
        lapisTheme: template.theme,
        skillName: 'resume-generator',
        skillVersion: 'lapiscv_template_v1',
        promptVersion: promptVersions.generate,
      },
    })

    return [createdResume, createdAnalysis, createdVersion]
  })

  const usage = await incrementUsage(identity)
  const response = buildGeneratedResponse({
    resume,
    analysis,
    version,
    markdown: generated.markdown,
    summary: generated.summary,
    suggestions: generated.suggestions,
    keywords: generated.keywords,
    usage,
    template,
    optimizedResume,
  })

  await prisma.optimizedVersion.update({
    where: { id: version.id },
    data: {
      snapshotJson: buildVersionSnapshot({
        resume,
        analysis: response.analysis,
        optimizedResume,
        lapisMarkdown: generated.markdown,
        diff: response.diff,
      }),
    },
  })

  return response
}
