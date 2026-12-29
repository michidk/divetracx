import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { eq } from 'drizzle-orm'
import sharp from 'sharp'
import { closeDb, getDb } from '@/db'
import { buddies, diveSignatures, dives } from '@/db/schema'
import { getStorage } from '@/lib/storage'
import { deleteSignatureRecord, setSignatureSignerRecord } from './mutations.server'
import { handleSignatureUpload } from './upload.server'

const enabled = process.env.RUN_IMPORT_INTEGRATION_TESTS === 'true'

describe.skipIf(!enabled)('dive signatures', () => {
  let storageDir: string

  beforeAll(async () => {
    storageDir = await mkdtemp(join(tmpdir(), 'divetracx-signatures-'))
    process.env.STORAGE_PROVIDER = 'local'
    process.env.STORAGE_PATH = storageDir
    process.env.STORAGE_URL = '/media'
  })

  afterAll(async () => {
    await closeDb()
    await rm(storageDir, { recursive: true, force: true })
  })

  test('stores a drawn signature, assigns a signer, and deletes it with its files', async () => {
    const db = getDb()
    const [dive] = await db
      .insert(dives)
      .values({ number: 901, diveDate: '2026-08-31', entryTime: '14:00:00' })
      .returning({ id: dives.id })
    const [buddy] = await db
      .insert(buddies)
      .values({ firstName: 'Ada', lastName: 'Signer' })
      .returning({ id: buddies.id })
    if (!dive || !buddy) throw new Error('Seed rows were not created')

    const png = await sharp({
      create: { width: 40, height: 20, channels: 4, background: '#00000000' },
    })
      .png()
      .toBuffer()
    const form = new FormData()
    form.set('diveId', dive.id)
    form.set('buddyId', buddy.id)
    form.set('source', 'drawn')
    form.set('signedAt', '2026-08-31 15:13:43')
    form.set('file', new File([png], 'signature.png', { type: 'image/png' }))
    const response = await handleSignatureUpload(
      new Request('http://localhost/api/media/signature', { method: 'POST', body: form }),
    )
    expect(response.status).toBe(200)
    const { id } = (await response.json()) as { id: string }

    const [stored] = await db
      .select()
      .from(diveSignatures)
      .where(eq(diveSignatures.id, id))
    expect(stored).toMatchObject({
      diveId: dive.id,
      buddyId: buddy.id,
      source: 'drawn',
      signedAt: '2026-08-31 15:13:43',
      path: 'Signatures/Signature_260831151343.png',
    })
    if (!stored) throw new Error('Signature was not stored')
    const storage = getStorage()
    expect(await storage.exists(stored.storagePath)).toBe(true)

    await setSignatureSignerRecord(id, null)
    const [unsigned] = await db
      .select({ buddyId: diveSignatures.buddyId })
      .from(diveSignatures)
      .where(eq(diveSignatures.id, id))
    expect(unsigned?.buddyId).toBeNull()

    await deleteSignatureRecord(id)
    expect(
      await db.select().from(diveSignatures).where(eq(diveSignatures.id, id)),
    ).toEqual([])
    expect(await storage.exists(stored.storagePath)).toBe(false)
  })

  test('rejects an unknown signer', async () => {
    const [dive] = await getDb()
      .insert(dives)
      .values({ number: 902, diveDate: '2026-08-31' })
      .returning({ id: dives.id })
    if (!dive) throw new Error('Seed dive was not created')
    const form = new FormData()
    form.set('diveId', dive.id)
    form.set('buddyId', crypto.randomUUID())
    form.set('source', 'upload')
    form.set('signedAt', '2026-08-31 15:13:43')
    form.set('file', new File(['x'], 'scan.png', { type: 'image/png' }))
    const response = await handleSignatureUpload(
      new Request('http://localhost/api/media/signature', { method: 'POST', body: form }),
    )
    expect(response.status).toBe(404)
  })
})
