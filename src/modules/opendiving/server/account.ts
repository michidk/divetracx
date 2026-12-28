import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import {
  connectOpenDivingAccount,
  disconnectOpenDivingAccount,
  loadOpenDivingStatus,
  getOpenDivingSyncRun as loadOpenDivingSyncRun,
  startOpenDivingSyncRun,
  updateOpenDivingDirection,
} from './account.server'
import { loadOpenDivingReviewItems, resolveOpenDivingReviewItem } from './review.server'

const direction = z.enum(['push', 'pull', 'both'])

export const getOpenDivingStatus = createServerFn({ method: 'GET' }).handler(
  loadOpenDivingStatus,
)

export const connectOpenDiving = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      address: z.url().max(2048),
      apiKey: z.string().trim().min(8).max(512),
    }),
  )
  .handler(({ data }) => connectOpenDivingAccount(data.address, data.apiKey))

export const changeOpenDivingDirection = createServerFn({ method: 'POST' })
  .validator(z.object({ direction }))
  .handler(({ data }) => updateOpenDivingDirection(data.direction))

export const disconnectOpenDiving = createServerFn({ method: 'POST' }).handler(() =>
  disconnectOpenDivingAccount(),
)

export const startOpenDivingSync = createServerFn({ method: 'POST' }).handler(() =>
  startOpenDivingSyncRun(),
)

export const getOpenDivingSyncRun = createServerFn({ method: 'GET' }).handler(() =>
  loadOpenDivingSyncRun(),
)

export const getOpenDivingReview = createServerFn({ method: 'GET' }).handler(
  loadOpenDivingReviewItems,
)

export const decideOpenDivingReview = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      id: z.uuid(),
      choice: z.discriminatedUnion('type', [
        z.object({ type: z.literal('keep'), side: z.enum(['local', 'remote']) }),
        z.object({ type: z.literal('pair'), remoteId: z.string().min(1).max(64) }),
        z.object({ type: z.literal('new') }),
        z.object({ type: z.literal('restore') }),
        z.object({ type: z.literal('ignore') }),
      ]),
    }),
  )
  .handler(({ data }) => resolveOpenDivingReviewItem(data.id, data.choice))
