import '@tanstack/react-start/server-only'

import { and, eq } from 'drizzle-orm'
import { getDb } from '@/db'
import { diveSignatures, externalRecordLinks, pictures } from '@/db/schema'
import { getStorage } from '@/lib/storage'

export async function deletePictureRecord(pictureId: string) {
  const db = getDb()
  const [picture] = await db
    .select({
      id: pictures.id,
      storagePath: pictures.storagePath,
      thumbnailStoragePath: pictures.thumbnailStoragePath,
    })
    .from(pictures)
    .where(eq(pictures.id, pictureId))
    .limit(1)
  if (!picture) throw new Error('The picture was not found')

  await db.transaction(async (transaction) => {
    await transaction
      .delete(externalRecordLinks)
      .where(
        and(
          eq(externalRecordLinks.canonicalEntityType, 'picture'),
          eq(externalRecordLinks.canonicalEntityId, pictureId),
        ),
      )
    await transaction.delete(pictures).where(eq(pictures.id, pictureId))
  })

  const storage = getStorage()
  const paths = [picture.storagePath, picture.thumbnailStoragePath].filter(
    (path): path is string => Boolean(path),
  )
  await Promise.allSettled(paths.map((path) => storage.delete(path)))
}

export async function setSignatureSignerRecord(
  signatureId: string,
  buddyId: string | null,
) {
  const [row] = await getDb()
    .update(diveSignatures)
    .set({ buddyId, updatedAt: new Date() })
    .where(eq(diveSignatures.id, signatureId))
    .returning({ id: diveSignatures.id })
  if (!row) throw new Error('The signature was not found')
}

export async function deleteSignatureRecord(signatureId: string) {
  const db = getDb()
  const [signature] = await db
    .select({
      storagePath: diveSignatures.storagePath,
      thumbnailStoragePath: diveSignatures.thumbnailStoragePath,
    })
    .from(diveSignatures)
    .where(eq(diveSignatures.id, signatureId))
    .limit(1)
  if (!signature) throw new Error('The signature was not found')

  await db.transaction(async (transaction) => {
    await transaction
      .delete(externalRecordLinks)
      .where(
        and(
          eq(externalRecordLinks.canonicalEntityType, 'signature'),
          eq(externalRecordLinks.canonicalEntityId, signatureId),
        ),
      )
    await transaction.delete(diveSignatures).where(eq(diveSignatures.id, signatureId))
  })

  const storage = getStorage()
  const paths = [signature.storagePath, signature.thumbnailStoragePath].filter(
    (path): path is string => Boolean(path),
  )
  await Promise.allSettled(paths.map((path) => storage.delete(path)))
}
