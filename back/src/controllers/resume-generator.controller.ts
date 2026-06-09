import type { FastifyReply, FastifyRequest } from 'fastify'
import { ok, sendError } from '../lib/api-response.js'
import { NotFoundError } from '../lib/domain-errors.js'
import { generateResumeSchema } from '../schemas/resume.js'
import { AiError } from '../services/ai.service.js'
import {
  AuthError,
  authTokenFromRequest,
  requireAuthUser,
} from '../services/auth.service.js'
import { writeDownloadFile } from '../services/download.service.js'
import { PdfExportUnavailableError } from '../services/pdf.service.js'
import { buildDocxExportFromMarkdown, buildPdfExportFromMarkdown } from '../services/resume-export.service.js'
import { generateResumeFromTemplate } from '../services/resume-generator.service.js'
import { listResumeTemplates } from '../services/resume-template.service.js'
import { DailyLimitExceededError } from '../services/usage.service.js'

function requestBaseUrl(request: FastifyRequest) {
  const host = request.headers.host ?? 'localhost:3001'
  const protocol = request.protocol || 'http'
  return `${protocol}://${host}`
}

function handleGenerateError(error: unknown, reply: FastifyReply) {
  if (error instanceof AuthError) {
    return sendError(reply, 401, error.code, error.message)
  }
  if (error instanceof NotFoundError) {
    return sendError(reply, 404, 'NOT_FOUND', error.message)
  }
  if (error instanceof DailyLimitExceededError) {
    return sendError(reply, 429, 'DAILY_LIMIT_EXCEEDED', '今天的免费次数已经用完，明天可以继续使用。')
  }
  if (error instanceof AiError) {
    return sendError(reply, error.code === 'REQUEST_TIMEOUT' ? 504 : 502, error.code, error.message)
  }
  if (error instanceof PdfExportUnavailableError) {
    return sendError(reply, 503, 'PDF_EXPORT_UNAVAILABLE', error.message)
  }
  return sendError(reply, 500, 'INTERNAL_ERROR', '一键生成简历失败')
}

export async function listResumeTemplatesController(request: FastifyRequest, reply: FastifyReply) {
  try {
    await requireAuthUser(authTokenFromRequest(request))
    return ok({ items: listResumeTemplates() })
  } catch (error) {
    return handleGenerateError(error, reply)
  }
}

export async function generateResumeController(request: FastifyRequest, reply: FastifyReply) {
  const parsed = generateResumeSchema.safeParse(request.body)

  if (!parsed.success) {
    return sendError(reply, 400, 'VALIDATION_ERROR', '生成简历参数不合法', parsed.error.flatten())
  }

  try {
    const user = await requireAuthUser(authTokenFromRequest(request))
    const result = await generateResumeFromTemplate(parsed.data, { userId: user.id })
    const downloadFormat = parsed.data.downloadFormat

    if (downloadFormat === 'none') {
      return ok(result)
    }

    const filename = `${parsed.data.name}-${parsed.data.targetRole}-简历.${downloadFormat}`
    const file = downloadFormat === 'pdf'
      ? await buildPdfExportFromMarkdown({
          markdown: result.lapisMarkdown,
          theme: result.template.theme,
          filename,
        })
      : await buildDocxExportFromMarkdown({
          markdown: result.lapisMarkdown,
          filename,
        })
    const download = await writeDownloadFile({
      buffer: file.buffer,
      filename: file.filename,
      baseUrl: requestBaseUrl(request),
    })

    return ok({
      ...result,
      download,
    })
  } catch (error) {
    return handleGenerateError(error, reply)
  }
}
