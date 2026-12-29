import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import {
  deletePictureRecord,
  deleteSignatureRecord,
  setSignatureSignerRecord,
} from './mutations.server'

export const deletePicture = createServerFn({ method: 'POST' })
  .validator(z.object({ pictureId: z.string().uuid() }))
  .handler(async ({ data }) => {
    await deletePictureRecord(data.pictureId)
  })

export const setSignatureSigner = createServerFn({ method: 'POST' })
  .validator(
    z.object({ signatureId: z.string().uuid(), buddyId: z.string().uuid().nullable() }),
  )
  .handler(async ({ data }) => {
    await setSignatureSignerRecord(data.signatureId, data.buddyId)
  })

export const deleteSignature = createServerFn({ method: 'POST' })
  .validator(z.object({ signatureId: z.string().uuid() }))
  .handler(async ({ data }) => {
    await deleteSignatureRecord(data.signatureId)
  })
