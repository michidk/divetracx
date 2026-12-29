import { Dialog } from '@base-ui/react/dialog'
import { useRouter } from '@tanstack/react-router'
import { Eraser, ImageUp, PenLine, Undo2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { ImageLightbox } from '@/components/image-lightbox'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { confirm } from '@/components/ui/confirm-dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { mediaUrl } from '@/lib/public-url'
import { formatDiveDate, formatPersonName } from '@/modules/dives/format'
import type { getDive } from '@/modules/dives/server/queries'
import { deleteSignature, setSignatureSigner } from '@/modules/media/server/mutations'

type DiveData = NonNullable<Awaited<ReturnType<typeof getDive>>>
type Signature = DiveData['signatures'][number]
type Point = { x: number; y: number }

const UNKNOWN_SIGNER = ''

const SOURCE_LABELS: Record<Signature['source'], string> = {
  divemate: 'Imported from DiveMate',
  upload: 'Imported image',
  drawn: 'Signed in Divetracx',
}

/** Local wall-clock time, the way dives record theirs. */
function localTimestamp(date = new Date()) {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

function formatSignedAt(value: string) {
  return `${formatDiveDate(value.slice(0, 10), 'medium')}, ${value.slice(11, 16)}`
}

async function readError(response: Response) {
  const body = (await response.json().catch(() => null)) as { error?: string } | null
  return body?.error || 'Saving the signature failed'
}

function signerItems(dive: DiveData, current: Signature | null) {
  const items = [
    { value: UNKNOWN_SIGNER, label: 'Unknown signer' },
    ...dive.buddies.map((buddy) => ({ value: buddy.id, label: formatPersonName(buddy) })),
  ]
  if (current?.buddyId && !items.some((item) => item.value === current.buddyId)) {
    items.push({
      value: current.buddyId,
      label: formatPersonName({
        firstName: current.signerFirstName,
        lastName: current.signerLastName,
      }),
    })
  }
  return items
}

function SignerSelect({
  items,
  value,
  label,
  disabled,
  onChange,
}: {
  items: Array<{ value: string; label: string }>
  value: string
  label: string
  disabled?: boolean
  onChange: (value: string) => void
}) {
  return (
    <Select
      value={value}
      items={items}
      disabled={disabled}
      onValueChange={(next) => onChange(next ?? UNKNOWN_SIGNER)}
    >
      <SelectTrigger aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {items.map((item) => (
          <SelectItem key={item.value || 'unknown'} value={item.value}>
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/** Finger, stylus, or mouse pad; strokes stay as points so undo can redraw. */
function SignaturePad({
  onChange,
}: {
  onChange: (canvas: HTMLCanvasElement | null) => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const strokes = useRef<Point[][]>([])
  const [strokeCount, setStrokeCount] = useState(0)

  function context() {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return null
    ctx.lineWidth = 2.5
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = '#0f172a'
    return { canvas, ctx }
  }

  function redraw() {
    const target = context()
    if (!target) return
    const { canvas, ctx } = target
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    for (const stroke of strokes.current) {
      ctx.beginPath()
      for (const [index, point] of stroke.entries()) {
        if (index === 0) ctx.moveTo(point.x, point.y)
        else ctx.lineTo(point.x, point.y)
      }
      // A tap leaves a dot instead of nothing.
      if (stroke.length === 1 && stroke[0]) ctx.lineTo(stroke[0].x + 0.1, stroke[0].y)
      ctx.stroke()
    }
    setStrokeCount(strokes.current.length)
    onChange(strokes.current.length > 0 ? canvas : null)
  }

  // biome-ignore lint/correctness/useExhaustiveDependencies: sized once when the dialog opens
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ratio = window.devicePixelRatio || 1
    canvas.width = canvas.clientWidth * ratio
    canvas.height = canvas.clientHeight * ratio
    canvas.getContext('2d')?.scale(ratio, ratio)
    redraw()
  }, [])

  function pointAt(event: React.PointerEvent<HTMLCanvasElement>): Point {
    const rect = event.currentTarget.getBoundingClientRect()
    return { x: event.clientX - rect.left, y: event.clientY - rect.top }
  }

  return (
    <div>
      <canvas
        ref={canvasRef}
        aria-label="Signature pad"
        className="block h-56 w-full cursor-crosshair touch-none rounded-xl border border-border bg-white"
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId)
          strokes.current.push([pointAt(event)])
          redraw()
        }}
        onPointerMove={(event) => {
          if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
          strokes.current.at(-1)?.push(pointAt(event))
          redraw()
        }}
      />
      <div className="mt-3 flex gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={strokeCount === 0}
          onClick={() => {
            strokes.current.pop()
            redraw()
          }}
        >
          <Undo2 size={14} aria-hidden="true" /> Undo
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={strokeCount === 0}
          onClick={() => {
            strokes.current = []
            redraw()
          }}
        >
          <Eraser size={14} aria-hidden="true" /> Clear
        </Button>
      </div>
    </div>
  )
}

/** The drawn strokes, cropped to their bounds with a small margin. */
function croppedSignature(canvas: HTMLCanvasElement): Promise<Blob | null> {
  const ctx = canvas.getContext('2d')
  if (!ctx) return Promise.resolve(null)
  const { width, height } = canvas
  const pixels = ctx.getImageData(0, 0, width, height).data
  let left = width
  let top = height
  let right = -1
  let bottom = -1
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if ((pixels[(y * width + x) * 4 + 3] ?? 0) === 0) continue
      left = Math.min(left, x)
      right = Math.max(right, x)
      top = Math.min(top, y)
      bottom = Math.max(bottom, y)
    }
  }
  if (right < 0) return Promise.resolve(null)
  const margin = Math.round(12 * (window.devicePixelRatio || 1))
  const output = document.createElement('canvas')
  output.width = right - left + 1 + margin * 2
  output.height = bottom - top + 1 + margin * 2
  output
    .getContext('2d')
    ?.drawImage(
      canvas,
      left,
      top,
      right - left + 1,
      bottom - top + 1,
      margin,
      margin,
      right - left + 1,
      bottom - top + 1,
    )
  return new Promise((resolve) => output.toBlob(resolve, 'image/png'))
}

function AddSignatureDialog({
  dive,
  open,
  onOpenChange,
}: {
  dive: DiveData
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const router = useRouter()
  const signedIds = new Set(dive.signatures.map((signature) => signature.buddyId))
  const [signer, setSigner] = useState(
    () => dive.buddies.find((buddy) => !signedIds.has(buddy.id))?.id ?? UNKNOWN_SIGNER,
  )
  const [mode, setMode] = useState<'draw' | 'upload'>('draw')
  const [drawing, setDrawing] = useState<HTMLCanvasElement | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  useEffect(() => {
    if (!file) return setPreview(null)
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  const summary = [
    formatDiveDate(dive.diveDate, 'medium'),
    dive.site?.name,
    dive.maximumDepthMeters ? `${Number(dive.maximumDepthMeters).toFixed(1)} m` : null,
    dive.durationSeconds ? `${Math.round(dive.durationSeconds / 60)} min` : null,
  ]
    .filter(Boolean)
    .join(' · ')

  async function save() {
    setBusy(true)
    setMessage(null)
    try {
      const image =
        mode === 'draw' ? (drawing ? await croppedSignature(drawing) : null) : file
      if (!image) throw new Error('Add a signature first')
      const form = new FormData()
      form.set('diveId', dive.id)
      form.set('buddyId', signer)
      form.set('source', mode === 'draw' ? 'drawn' : 'upload')
      form.set('signedAt', localTimestamp())
      form.set(
        'file',
        image instanceof File
          ? image
          : new File([image], 'signature.png', { type: 'image/png' }),
      )
      const response = await fetch('/api/media/signature', { method: 'POST', body: form })
      if (!response.ok) throw new Error(await readError(response))
      await router.invalidate()
      onOpenChange(false)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Saving the signature failed')
    } finally {
      setBusy(false)
    }
  }

  const ready = mode === 'draw' ? drawing !== null : file !== null

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm" />
        <Dialog.Popup className="fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-border bg-card p-6 text-card-foreground shadow-xl outline-none">
          <Dialog.Title className="text-base font-semibold">Add a signature</Dialog.Title>
          <Dialog.Description className="mt-1 text-sm text-muted-foreground">
            {summary}
          </Dialog.Description>

          <div className="mt-5 grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
            <div className="grid gap-1.5 text-sm font-medium">
              <span aria-hidden="true">Signed by</span>
              <SignerSelect
                items={signerItems(dive, null)}
                value={signer}
                label="Signed by"
                onChange={setSigner}
              />
            </div>
            <div className="flex rounded-xl border border-border p-1">
              {(['draw', 'upload'] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={mode === option}
                  onClick={() => setMode(option)}
                  className="flex min-h-9 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-muted-foreground transition aria-pressed:bg-muted aria-pressed:text-foreground"
                >
                  {option === 'draw' ? (
                    <PenLine size={14} aria-hidden="true" />
                  ) : (
                    <ImageUp size={14} aria-hidden="true" />
                  )}
                  {option === 'draw' ? 'Draw' : 'Import image'}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-5">
            {mode === 'draw' ? (
              <SignaturePad onChange={setDrawing} />
            ) : (
              <div className="grid gap-3">
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  aria-label="Choose a signature image"
                  className="text-sm file:mr-3 file:min-h-9 file:rounded-lg file:border file:border-border file:bg-card file:px-3 file:font-semibold"
                  onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                />
                <p className="text-xs text-muted-foreground">
                  A photo or scan of a signed logbook page.
                </p>
                {preview ? (
                  <img
                    src={preview}
                    alt="Signature preview"
                    className="max-h-72 w-full rounded-xl border border-border bg-white object-contain"
                  />
                ) : null}
              </div>
            )}
          </div>

          {message ? (
            <p role="alert" className="mt-4 text-sm text-destructive">
              {message}
            </p>
          ) : null}

          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <Dialog.Close render={<Button variant="outline" />}>Cancel</Dialog.Close>
            <Button type="button" disabled={!ready || busy} onClick={() => void save()}>
              {busy ? 'Saving…' : 'Save signature'}
            </Button>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

export function SignaturesSection({ dive }: { dive: DiveData }) {
  const router = useRouter()
  const [adding, setAdding] = useState(false)
  const [selected, setSelected] = useState<Signature | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  async function run(action: () => Promise<unknown>, failure: string) {
    setBusy(true)
    setMessage(null)
    try {
      await action()
      await router.invalidate()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : failure)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-6 md:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <PenLine className="text-primary" size={21} aria-hidden="true" />
          <h2 className="text-xl font-semibold">Signatures</h2>
        </div>
        <Button type="button" variant="outline" onClick={() => setAdding(true)}>
          <PenLine size={15} aria-hidden="true" /> Add signature
        </Button>
      </div>
      <p className="mt-3 text-sm text-muted-foreground">
        Buddies verify the dive by signing it here, or by importing a signed logbook page.
      </p>

      {dive.signatures.length > 0 ? (
        <ul className="mt-5 grid gap-5 sm:grid-cols-2">
          {dive.signatures.map((signature) => (
            <li key={signature.id} className="min-w-0">
              <button
                type="button"
                onClick={() => setSelected(signature)}
                className="block w-full overflow-hidden rounded-xl border border-border bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                aria-label="Open signature"
              >
                <img
                  src={mediaUrl(signature.thumbnailStoragePath || signature.storagePath)}
                  alt={`Signature${signature.buddyId ? ` of ${formatPersonName({ firstName: signature.signerFirstName, lastName: signature.signerLastName })}` : ''}`}
                  className="aspect-[2/1] w-full object-contain p-2"
                  loading="lazy"
                />
              </button>
              <div className="mt-3 grid gap-2">
                <div className="flex items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <SignerSelect
                      items={signerItems(dive, signature)}
                      value={signature.buddyId ?? UNKNOWN_SIGNER}
                      label="Signed by"
                      disabled={busy}
                      onChange={(buddyId) =>
                        void run(
                          () =>
                            setSignatureSigner({
                              data: {
                                signatureId: signature.id,
                                buddyId: buddyId || null,
                              },
                            }),
                          'Saving the signer failed',
                        )
                      }
                    />
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      if (
                        !(await confirm('Delete this signature? This cannot be undone.'))
                      )
                        return
                      await run(
                        () => deleteSignature({ data: { signatureId: signature.id } }),
                        'Deleting failed',
                      )
                    }}
                    className="text-xs font-semibold text-muted-foreground transition hover:text-red-600"
                  >
                    Delete
                  </button>
                </div>
                <span className="flex flex-wrap items-center gap-2">
                  <Badge variant={signature.source === 'drawn' ? 'accent' : 'secondary'}>
                    {SOURCE_LABELS[signature.source]}
                  </Badge>
                  {signature.signedAt ? (
                    <span className="text-xs text-muted-foreground">
                      {formatSignedAt(signature.signedAt)}
                    </span>
                  ) : null}
                </span>
              </div>
            </li>
          ))}
        </ul>
      ) : null}

      {message ? (
        <p role="alert" className="mt-4 text-sm text-destructive">
          {message}
        </p>
      ) : null}

      {adding ? <AddSignatureDialog dive={dive} open onOpenChange={setAdding} /> : null}

      {selected ? (
        <ImageLightbox
          src={mediaUrl(selected.storagePath)}
          alt="Signature"
          open
          onOpenChange={(open) => {
            if (!open) setSelected(null)
          }}
        />
      ) : null}
    </section>
  )
}
