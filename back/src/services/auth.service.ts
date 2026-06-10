import type { FastifyRequest } from 'fastify'
import crypto from 'node:crypto'
import { NotFoundError } from '../lib/domain-errors.js'
import { env } from '../lib/env.js'
import { hashPassword, verifyPassword } from '../lib/password.js'
import { prisma } from '../lib/prisma.js'
import type {
  EmailCodeLoginInput,
  EmailCodeRegisterInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
} from '../schemas/auth.js'
import { verifyEmailCode } from './email-code.service.js'

export const authCookieName = 'resume_auth_token'
const authTokenMaxAgeSeconds = 60 * 60 * 24 * 3
const authTokenSecret = env.jwtSecret || 'resume-power-station-dev-jwt-secret'

export class AuthError extends Error {
  code:
    | 'EMAIL_ALREADY_EXISTS'
    | 'EMAIL_NOT_REGISTERED'
    | 'PASSWORD_INCORRECT'
    | 'INVALID_CREDENTIALS'
    | 'UNAUTHENTICATED'

  constructor(code: AuthError['code'], message: string) {
    super(message)
    this.code = code
  }
}

export type AuthUser = {
  id: string
  email: string
  name: string | null
  role: string
}

type JwtPayload = {
  sub: string
  iat: number
  exp: number
}

function publicUser(user: AuthUser): AuthUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  }
}

function normalizeEmail(email: string) {
  return email.trim().toLowerCase()
}

function base64UrlEncode(input: Buffer | string) {
  return Buffer.isBuffer(input) ? input.toString('base64url') : Buffer.from(input).toString('base64url')
}

function base64UrlDecode(input: string) {
  return Buffer.from(input, 'base64url').toString('utf8')
}

function signToken(header: object, payload: JwtPayload) {
  const encodedHeader = base64UrlEncode(JSON.stringify(header))
  const encodedPayload = base64UrlEncode(JSON.stringify(payload))
  const data = `${encodedHeader}.${encodedPayload}`
  const signature = crypto
    .createHmac('sha256', authTokenSecret)
    .update(data)
    .digest('base64url')
  return `${data}.${signature}`
}

function createAuthToken(userId: string) {
  const now = Math.floor(Date.now() / 1000)
  return {
    token: signToken(
      { alg: 'HS256', typ: 'JWT' },
      {
        sub: userId,
        iat: now,
        exp: now + authTokenMaxAgeSeconds,
      },
    ),
    expiresAt: new Date((now + authTokenMaxAgeSeconds) * 1000),
  }
}

function verifyAuthToken(token: string): JwtPayload | null {
  const parts = token.split('.')
  if (parts.length !== 3) return null

  const [encodedHeader, encodedPayload] = parts
  const signature = parts[2]
  if (!encodedHeader || !encodedPayload || !signature) {
    return null
  }

  const expectedSignature = crypto
    .createHmac('sha256', authTokenSecret)
    .update(`${encodedHeader}.${encodedPayload}`)
    .digest('base64url')

  if (signature.length !== expectedSignature.length) {
    return null
  }

  if (
    !crypto.timingSafeEqual(
      Buffer.from(signature, 'utf8'),
      Buffer.from(expectedSignature, 'utf8'),
    )
  ) {
    return null
  }

  try {
    const payload = JSON.parse(base64UrlDecode(encodedPayload)) as Partial<JwtPayload>
    if (
      typeof payload.sub !== 'string'
      || typeof payload.iat !== 'number'
      || typeof payload.exp !== 'number'
    ) {
      return null
    }

    if (payload.exp * 1000 <= Date.now()) {
      return null
    }

    return payload as JwtPayload
  } catch {
    return null
  }
}

export function getAuthCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: env.nodeEnv === 'production',
    maxAge: authTokenMaxAgeSeconds,
    path: '/',
  }
}

async function issueAuthSession(userId: string) {
  return createAuthToken(userId)
}

export async function registerUser(input: RegisterInput) {
  const email = normalizeEmail(input.email)
  const existing = await prisma.user.findUnique({ where: { email } })
  if (existing) {
    throw new AuthError('EMAIL_ALREADY_EXISTS', '璇ラ偖绠卞凡娉ㄥ唽锛岃鐩存帴鐧诲綍')
  }

  const user = await prisma.user.create({
    data: {
      email,
      name: input.name,
      passwordHash: await hashPassword(input.password),
    },
  })

  const session = await issueAuthSession(user.id)
  return {
    user: publicUser(user),
    token: session.token,
    expiresAt: session.expiresAt,
  }
}

export async function loginUser(input: LoginInput) {
  const email = normalizeEmail(input.email)
  const user = await prisma.user.findUnique({ where: { email } })
  if (!user) {
    throw new AuthError('EMAIL_NOT_REGISTERED', '璇ラ偖绠卞皻鏈敞鍐岋紝璇峰厛鍏嶈垂娉ㄥ唽')
  }

  const passwordMatched = await verifyPassword(input.password, user.passwordHash)
  if (!passwordMatched) {
    throw new AuthError('PASSWORD_INCORRECT', '瀵嗙爜閿欒锛岃閲嶆柊杈撳叆')
  }

  const session = await issueAuthSession(user.id)
  return {
    user: publicUser(user),
    token: session.token,
    expiresAt: session.expiresAt,
  }
}

export async function registerUserWithEmailCode(input: EmailCodeRegisterInput) {
  const email = normalizeEmail(input.email)
  await verifyEmailCode(email, 'register', input.code)

  const existing = await prisma.user.findUnique({ where: { email } })
  if (existing) {
    throw new AuthError('EMAIL_ALREADY_EXISTS', '璇ラ偖绠卞凡娉ㄥ唽锛岃鐩存帴鐧诲綍')
  }

  const user = await prisma.user.create({
    data: {
      email,
      name: input.name,
      passwordHash: await hashPassword(input.password),
    },
  })

  const session = await issueAuthSession(user.id)
  return {
    user: publicUser(user),
    token: session.token,
    expiresAt: session.expiresAt,
  }
}

export async function loginUserWithEmailCode(input: EmailCodeLoginInput) {
  const email = normalizeEmail(input.email)
  await verifyEmailCode(email, 'login', input.code)

  const user = await prisma.user.findUnique({ where: { email } })
  if (!user) {
    throw new AuthError('EMAIL_NOT_REGISTERED', '璇ラ偖绠卞皻鏈敞鍐岋紝璇峰厛鍏嶈垂娉ㄥ唽')
  }

  const session = await issueAuthSession(user.id)
  return {
    user: publicUser(user),
    token: session.token,
    expiresAt: session.expiresAt,
  }
}

export async function resetPasswordWithEmailCode(input: ResetPasswordInput) {
  const email = normalizeEmail(input.email)
  await verifyEmailCode(email, 'resetPassword', input.code)

  const user = await prisma.user.findUnique({ where: { email } })
  if (!user) {
    throw new AuthError('EMAIL_NOT_REGISTERED', '璇ラ偖绠卞皻鏈敞鍐岋紝璇峰厛鍏嶈垂娉ㄥ唽')
  }

  await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordHash: await hashPassword(input.password),
    },
  })

  return { reset: true }
}

export async function getUserFromToken(token: string | undefined): Promise<AuthUser | null> {
  if (!token) {
    return null
  }

  const payload = verifyAuthToken(token)
  if (!payload) {
    return null
  }

  const user = await prisma.user.findUnique({ where: { id: payload.sub } })
  if (!user) {
    return null
  }

  return publicUser(user)
}

export async function requireAuthUser(token: string | undefined) {
  const user = await getUserFromToken(token)
  if (!user) {
    throw new AuthError('UNAUTHENTICATED', '璇峰厛鐧诲綍鍚庡啀浣跨敤鍏嶈垂浼樺寲娆℃暟')
  }
  return user
}

export async function logoutUser(_token: string | undefined) {
  return
}

export function authTokenFromRequest(request: FastifyRequest) {
  return request.cookies[authCookieName]
}

export function unauthenticatedNotFound(message = '璧勬簮涓嶅瓨鍦ㄦ垨鏃犳潈璁块棶') {
  return new NotFoundError(message)
}
