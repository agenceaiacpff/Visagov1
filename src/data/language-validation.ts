import { z } from 'zod'
import { weekdays } from './language-courses'
import { paymentStages } from './enrollment-status'
import { requestStatuses } from './requests'

const time = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/)

export const applicationSchema = z
  .object({
    action: z.literal('apply'),
    submissionKey: z.uuid(),
    track: z.string().max(15),
    name: z.string().trim().min(2).max(120),
    email: z.email().max(200),
    phone: z
      .string()
      .trim()
      .regex(/^\+[1-9]\d{7,14}$/),
    days: z
      .array(z.enum(weekdays))
      .min(1)
      .max(7)
      .refine((days) => new Set(days).size === days.length),
    startTime: time,
    endTime: time,
    timezone: z
      .string()
      .trim()
      .min(2)
      .max(70)
      .refine((timezone) => {
        try {
          new Intl.DateTimeFormat('fr', { timeZone: timezone })
          return true
        } catch {
          return false
        }
      }),
    consent: z.literal(true),
    website: z.string().max(200),
  })
  .refine((value) => value.startTime < value.endTime)

const httpsUrl = z.union([
  z.literal(''),
  z.url({ protocol: /^https$/ }).max(2000),
  z
    .string()
    .regex(/^\/api\/langues\?view=media&track=[a-z0-9-]+&asset=[0-9a-f-]{36}$/),
])
const paragraph = z.string().trim().min(10).max(7000)
export const moduleSchema = z
  .object({
    title: z.string().trim().min(4).max(160),
    objective: paragraph,
    theory: paragraph,
    practice: paragraph,
    reading: paragraph,
    listening: paragraph,
    audioUrl: httpsUrl,
    writing: paragraph,
    speaking: paragraph,
    resourceUrl: httpsUrl,
    resourceLabel: z.string().trim().max(160),
    questions: z
      .array(
        z.object({
          skill: z.enum(['comprehensionEcrite', 'comprehensionOrale']),
          prompt: z.string().trim().min(4).max(700),
          choices: z
            .tuple([
              z.string().trim().min(1).max(400),
              z.string().trim().min(1).max(400),
              z.string().trim().min(1).max(400),
            ])
            .refine((choices) => new Set(choices).size === 3),
          answer: z.number().int().min(0).max(2),
          explanation: z.string().trim().min(4).max(800),
        }),
      )
      .min(2)
      .max(12)
      .refine(
        (questions) =>
          new Set(questions.map((question) => question.skill)).size === 2,
      ),
  })
  .refine((value) => !value.resourceUrl || value.resourceLabel.length > 0)

export const actionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('course-login'),
    track: z.string().max(15),
    login: z.string().min(1).max(120),
    password: z.string().min(1).max(160),
  }),
  z.object({ action: z.literal('course-logout') }),
  z.object({
    action: z.literal('student-create'),
    name: z.string().trim().min(2).max(120),
    login: z.string().trim().toLowerCase().regex(/^[a-z0-9][a-z0-9._-]{2,79}$/),
    password: z.string().min(12).max(160),
    track: z.string().max(15),
    expiresAt: z.iso.datetime().nullable(),
  }),
  z.object({
    action: z.literal('student-update'),
    id: z.uuid(),
    name: z.string().trim().min(2).max(120).optional(),
    login: z.string().trim().toLowerCase().regex(/^[a-z0-9][a-z0-9._-]{2,79}$/).optional(),
    password: z.string().min(12).max(160).optional(),
    track: z.string().max(15).optional(),
    enabled: z.boolean().optional(),
    expiresAt: z.iso.datetime().nullable().optional(),
  }),
  z.object({ action: z.literal('student-delete'), id: z.uuid() }),
  z.object({
    action: z.literal('request-status'),
    group: z.enum(['language', 'travel']),
    id: z.uuid(),
    status: z.enum(requestStatuses),
  }),
  z.object({ action: z.literal('travel-notify'), id: z.uuid() }),
  z.object({
    action: z.literal('stage'),
    id: z.uuid(),
    stage: z.enum(paymentStages),
  }),
  z.object({
    action: z.literal('quiz'),
    id: z.uuid(),
    track: z.string().max(15).optional(),
    answers: z.array(z.number().int().min(0).max(2)).min(2).max(12),
  }),
  z.object({
    action: z.enum(['notify', 'paid', 'activate', 'revoke']),
    id: z.uuid(),
  }),
  z.object({
    action: z.literal('generate'),
    track: z.string().max(15),
    topic: z.string().trim().max(180),
  }),
  z.object({ action: z.literal('pilot') }),
  z.object({ action: z.literal('admin-code') }),
  z.object({
    action: z.literal('admin-verify'),
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-F0-9]{16}$/),
  }),
  z.object({
    action: z.literal('save'),
    id: z.uuid().optional(),
    track: z.string().max(15),
    position: z.number().int().min(1).max(1000),
    content: moduleSchema,
  }),
  z.object({
    action: z.literal('publish'),
    id: z.uuid(),
    published: z.boolean(),
  }),
])
