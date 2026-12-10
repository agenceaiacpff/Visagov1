import {
  boolean,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core'
import type { CourseModule } from '../src/data/language-courses'
import type { PaymentStage } from '../src/data/enrollment-status'
import type { TravelDetails } from '../src/data/travel'
import type { RequestStatus, StatusHistory } from '../src/data/requests'

const requestTracking = () => ({
  requestStatus: text('request_status')
    .$type<RequestStatus>()
    .notNull()
    .default('new'),
  statusHistory: jsonb('status_history')
    .$type<StatusHistory>()
    .notNull()
    .default([]),
})

export const enrollments = pgTable('language_enrollments', {
  id: uuid().primaryKey().defaultRandom(),
  reference: text().notNull().unique(),
  submissionKey: uuid('submission_key').notNull().unique(),
  name: text().notNull(),
  email: text().notNull(),
  phone: text().notNull(),
  track: text().notNull(),
  price: integer().notNull(),
  days: text().array().notNull(),
  startTime: text('start_time').notNull(),
  endTime: text('end_time').notNull(),
  timezone: text().notNull(),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  notifiedAt: timestamp('notified_at', { withTimezone: true }),
  ...requestTracking(),
  paymentStage: text('payment_stage')
    .$type<PaymentStage>()
    .notNull()
    .default('new'),
  paidAt: timestamp('paid_at', { withTimezone: true }),
  identityId: uuid('identity_id').unique(),
  login: text(),
  active: boolean().notNull().default(false),
})

export const travelRequests = pgTable('travel_requests', {
  id: uuid().primaryKey().defaultRandom(),
  reference: text().notNull().unique(),
  submissionKey: uuid('submission_key').notNull().unique(),
  name: text().notNull(),
  email: text().notNull(),
  phone: text().notNull(),
  details: jsonb()
    .$type<TravelDetails | { kind: 'visa'; program: string; summary: string }>()
    .notNull(),
  notes: text().notNull(),
  notifiedAt: timestamp('notified_at', { withTimezone: true }),
  ...requestTracking(),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
})

export const courseModules = pgTable('language_modules', {
  id: uuid().primaryKey().defaultRandom(),
  track: text().notNull(),
  position: integer().notNull(),
  content: jsonb().$type<CourseModule>().notNull(),
  published: boolean().notNull().default(false),
})

export const courseAccess = pgTable('course_access', {
  track: text().primaryKey(),
  loginHash: text('login_hash').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  version: uuid().notNull().defaultRandom(),
  enabled: boolean().notNull().default(false),
})

export const courseSessions = pgTable('course_sessions', {
  tokenHash: text('token_hash').primaryKey(),
  track: text()
    .notNull()
    .references(() => courseAccess.track, { onDelete: 'cascade' }),
  version: uuid().notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
})

export const progress = pgTable(
  'language_progress',
  {
    enrollmentId: uuid('enrollment_id')
      .notNull()
      .references(() => enrollments.id, { onDelete: 'cascade' }),
    moduleId: uuid('module_id')
      .notNull()
      .references(() => courseModules.id, { onDelete: 'cascade' }),
    score: integer().notNull(),
    total: integer().notNull(),
    completedAt: timestamp('completed_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.enrollmentId, table.moduleId] })],
)

export const rateLimits = pgTable('language_rate_limits', {
  key: text().primaryKey(),
  requests: integer().notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
})

export const managers = pgTable('language_managers', {
  identityId: uuid('identity_id').primaryKey(),
  codeHash: text('code_hash'),
  expiresAt: timestamp('expires_at', { withTimezone: true }),
  verifiedAt: timestamp('verified_at', { withTimezone: true }),
})

// Comptes individuels, indépendants des dossiers commerciaux.
export const studentAccounts = pgTable('student_accounts', {
  id: uuid().primaryKey().defaultRandom(),
  name: text().notNull(),
  login: text().notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  track: text().notNull(),
  enabled: boolean().notNull().default(true),
  version: uuid().notNull().defaultRandom(),
  expiresAt: timestamp('expires_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const studentSessions = pgTable('student_sessions', {
  tokenHash: text('token_hash').primaryKey(),
  accountId: uuid('account_id').notNull().references(() => studentAccounts.id, { onDelete: 'cascade' }),
  version: uuid().notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
})

export const studentProgress = pgTable('student_progress', {
  accountId: uuid('account_id').notNull().references(() => studentAccounts.id, { onDelete: 'cascade' }),
  moduleId: uuid('module_id').notNull().references(() => courseModules.id, { onDelete: 'cascade' }),
  score: integer().notNull(),
  total: integer().notNull(),
  completedAt: timestamp('completed_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [primaryKey({ columns: [table.accountId, table.moduleId] })])
