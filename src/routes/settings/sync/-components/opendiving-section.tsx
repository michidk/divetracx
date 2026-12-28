import { useRouter } from '@tanstack/react-router'
import { Link2, Link2Off, RefreshCw } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { Button } from '@/components/ui/button'
import { confirm } from '@/components/ui/confirm-dialog'
import { Input } from '@/components/ui/input'
import { announceSyncStarted } from '@/modules/integrations/sync-activity'
import {
  changeOpenDivingDirection,
  connectOpenDiving,
  decideOpenDivingReview,
  disconnectOpenDiving,
  type getOpenDivingReview,
  type getOpenDivingStatus,
  getOpenDivingSyncRun,
  startOpenDivingSync,
} from '@/modules/opendiving/server/account'

type Status = Awaited<ReturnType<typeof getOpenDivingStatus>>
type ReviewItem = Awaited<ReturnType<typeof getOpenDivingReview>>[number]
type Direction = Status['direction']
type Choice = Parameters<typeof decideOpenDivingReview>[0]['data']['choice']

const DIRECTIONS: Array<{ value: Direction; label: string; detail: string }> = [
  {
    value: 'push',
    label: 'Send to OpenDiving',
    detail: 'Divetracx wins. OpenDiving edits to linked records are overwritten.',
  },
  {
    value: 'pull',
    label: 'Receive from OpenDiving',
    detail: 'OpenDiving wins. Divetracx edits to linked records are overwritten.',
  },
  {
    value: 'both',
    label: 'Two-way',
    detail: 'Edits flow both ways. A record edited on both sides waits for you.',
  },
]

// A proxy error page arrives as the message; never show markup to the owner.
function errorText(error: unknown, fallback: string) {
  const message = error instanceof Error ? error.message : ''
  return message && !/^\s*</.test(message) ? message : fallback
}

function show(value: unknown) {
  if (value === null || value === undefined || value === '') return '—'
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

function fieldLabel(field: string) {
  return field.replace(/([A-Z])/g, ' $1').toLowerCase()
}

function title(version: Record<string, unknown> | null) {
  if (!version) return 'Record'
  return show(version.name ?? version.start ?? 'Record')
}

/** Both versions side by side; rows that differ are marked. */
function Compare({
  local,
  remote,
}: {
  local: Record<string, unknown> | null
  remote: Record<string, unknown> | null
}) {
  const fields = [...new Set([...Object.keys(local ?? {}), ...Object.keys(remote ?? {})])]
  return (
    <div className="mt-2 overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="text-xs uppercase tracking-wide text-muted-foreground">
          <tr>
            <th className="py-1 pr-3 font-semibold">Field</th>
            <th className="py-1 pr-3 font-semibold">Divetracx</th>
            <th className="py-1 font-semibold">OpenDiving</th>
          </tr>
        </thead>
        <tbody>
          {fields.map((field) => {
            const left = local ? show(local[field]) : '—'
            const right = remote ? show(remote[field]) : '—'
            const differs = local !== null && remote !== null && left !== right
            return (
              <tr key={field} className={differs ? 'bg-amber-50 text-amber-950' : ''}>
                <th scope="row" className="py-1 pr-3 font-medium">
                  {fieldLabel(field)}
                  {differs ? <span className="sr-only"> (differs)</span> : null}
                </th>
                <td className="break-words py-1 pr-3">{left}</td>
                <td className="break-words py-1">{right}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

const REASONS: Record<ReviewItem['reason'], string> = {
  conflict: 'Changed on both sides since the last run.',
  uncertain_pair: 'More than one OpenDiving record could be the same record.',
  missing_local: 'Deleted in Divetracx, still in OpenDiving.',
  missing_remote: 'Deleted in OpenDiving, still in Divetracx.',
}

function ReviewEntry({
  item,
  busy,
  decide,
}: {
  item: ReviewItem
  busy: boolean
  decide(choice: Choice): void
}) {
  const candidates = Array.isArray(item.remoteVersion?.candidates)
    ? (item.remoteVersion.candidates as Array<Record<string, unknown>>)
    : []
  const survivor = item.reason === 'missing_local' ? 'OpenDiving' : 'Divetracx'
  return (
    <li className="py-4">
      <p className="font-semibold">
        {item.kindLabel} · {title(item.localVersion ?? item.remoteVersion)}
      </p>
      <p className="mt-1 text-sm text-muted-foreground">{REASONS[item.reason]}</p>
      {item.reason === 'uncertain_pair' ? (
        <ul className="mt-2 space-y-3">
          {candidates.map((candidate) => (
            <li key={String(candidate.id)}>
              <Compare local={item.localVersion} remote={candidate} />
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="mt-2"
                disabled={busy}
                onClick={() => decide({ type: 'pair', remoteId: String(candidate.id) })}
              >
                Same record
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <Compare local={item.localVersion} remote={item.remoteVersion} />
      )}
      <div className="mt-3 flex flex-wrap gap-3">
        {item.reason === 'conflict' ? (
          <>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => decide({ type: 'keep', side: 'local' })}
            >
              Keep Divetracx
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => decide({ type: 'keep', side: 'remote' })}
            >
              Keep OpenDiving
            </Button>
          </>
        ) : null}
        {item.reason === 'uncertain_pair' ? (
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => decide({ type: 'new' })}
          >
            None of these
          </Button>
        ) : null}
        {item.reason === 'missing_local' || item.reason === 'missing_remote' ? (
          <>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => decide({ type: 'restore' })}
            >
              Copy it back
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => decide({ type: 'ignore' })}
            >
              Keep only in {survivor}
            </Button>
          </>
        ) : null}
      </div>
    </li>
  )
}

function ReviewList({ items }: { items: ReviewItem[] }) {
  const router = useRouter()
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  if (items.length === 0) return null

  async function decide(id: string, choice: Choice) {
    setBusy(id)
    setError(null)
    try {
      await decideOpenDivingReview({ data: { id, choice } })
      await router.invalidate()
    } catch (caught) {
      setError(errorText(caught, 'Could not save the decision'))
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="mt-5 border-t border-border pt-4">
      <h3 className="text-sm font-semibold">
        {items.length} {items.length === 1 ? 'record waits' : 'records wait'} for you
      </h3>
      <p className="mt-1 text-xs leading-5 text-muted-foreground">
        Nothing was changed on either side. The next run applies your choice.
      </p>
      {error ? (
        <p className="mt-2 text-sm text-red-700" role="alert">
          {error}
        </p>
      ) : null}
      <ul className="divide-y divide-border">
        {items.map((item) => (
          <ReviewEntry
            key={item.id}
            item={item}
            busy={busy !== null}
            decide={(choice) => void decide(item.id, choice)}
          />
        ))}
      </ul>
    </div>
  )
}

/** Connects an OpenDiving account, picks the direction and runs the sync. */
export function OpenDivingSection({
  status,
  review,
  disabled,
}: {
  status: Status
  review: ReviewItem[]
  disabled: boolean
}) {
  const router = useRouter()
  const [busy, setBusy] = useState<string | null>(null)
  const [message, setMessage] = useState('')

  async function act(name: string, work: () => Promise<string>, fallback: string) {
    setBusy(name)
    setMessage('')
    try {
      setMessage(await work())
      await router.invalidate()
    } catch (error) {
      setMessage(errorText(error, fallback))
    } finally {
      setBusy(null)
    }
  }

  // Read on submit: password managers may fill fields without input events.
  function connect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const address = String(data.get('address') ?? '').trim()
    const apiKey = String(data.get('apiKey') ?? '').trim()
    void act(
      'connect',
      async () => {
        const result = await connectOpenDiving({ data: { address, apiKey } })
        form.reset()
        return `Connected as ${result.account}. Nothing was synchronized yet.`
      },
      'OpenDiving connection failed',
    )
  }

  async function changeDirection(direction: Direction) {
    const choice = DIRECTIONS.find((entry) => entry.value === direction)
    if (!choice || direction === status.direction) return
    const confirmed = await confirm({
      title: `Switch to “${choice.label}”?`,
      description: choice.detail,
      confirmLabel: 'Switch',
    })
    if (!confirmed) return
    void act(
      'direction',
      async () => {
        await changeOpenDivingDirection({ data: { direction } })
        return `Direction set to “${choice.label}”.`
      },
      'Could not change the direction',
    )
  }

  async function disconnect() {
    const confirmed = await confirm({
      title: 'Disconnect OpenDiving?',
      description:
        'The access key is deleted. Links between records are kept, so reconnecting continues where it stopped.',
      confirmLabel: 'Disconnect',
      destructive: true,
    })
    if (!confirmed) return
    void act(
      'disconnect',
      async () => {
        await disconnectOpenDiving()
        return 'OpenDiving disconnected.'
      },
      'Could not disconnect OpenDiving',
    )
  }

  function run() {
    void act(
      'sync',
      async () => {
        // The sync runs on the server; poll so no proxy timeout cuts it off.
        let run = await startOpenDivingSync()
        announceSyncStarted()
        while (run.state === 'running') {
          await new Promise((resolve) => window.setTimeout(resolve, 2_000))
          const latest = await getOpenDivingSyncRun()
          if (!latest || latest.id !== run.id) throw new Error('The sync status was lost')
          run = latest
        }
        if (run.state === 'failed' || !run.result) {
          throw new Error(run.error ?? 'OpenDiving sync failed')
        }
        const result = run.result
        const { sent, received, unchanged, review: waiting, failed } = result.totals
        return [
          `${sent} sent, ${received} received, ${unchanged} unchanged.`,
          waiting ? `${waiting} wait for you.` : '',
          failed ? `${failed} failed: ${result.errors.slice(0, 3).join('; ')}` : '',
        ]
          .filter(Boolean)
          .join(' ')
      },
      'OpenDiving sync failed',
    )
  }

  const locked = disabled || busy !== null

  return (
    <div className="mt-5 border-t border-border pt-4">
      <h3 className="text-sm font-semibold">OpenDiving account</h3>
      {status.connected ? (
        <div className="mt-2 space-y-4">
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Link2 className="text-emerald-600" size={16} aria-hidden="true" />
            {status.account} · {status.address}
          </p>
          <fieldset disabled={locked}>
            <legend className="text-sm font-medium">Direction</legend>
            <div className="mt-2 space-y-2">
              {DIRECTIONS.map((entry) => (
                <label
                  key={entry.value}
                  className="flex min-h-11 items-start gap-3 text-sm"
                >
                  <input
                    type="radio"
                    name="opendiving-direction"
                    className="mt-1 size-4 accent-primary"
                    checked={status.direction === entry.value}
                    onChange={() => void changeDirection(entry.value)}
                  />
                  <span>
                    <span className="font-medium">{entry.label}</span>
                    <span className="block text-xs text-muted-foreground">
                      {entry.detail}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="flex flex-wrap gap-3">
            <Button type="button" disabled={locked} onClick={run}>
              <RefreshCw
                className={busy === 'sync' ? 'animate-spin' : ''}
                size={16}
                aria-hidden="true"
              />
              {busy === 'sync' ? 'Synchronizing…' : 'Sync now'}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={locked}
              onClick={() => void disconnect()}
            >
              <Link2Off size={16} aria-hidden="true" />
              Disconnect
            </Button>
          </div>
        </div>
      ) : (
        <form className="mt-2 space-y-3" onSubmit={connect}>
          <p className="text-sm leading-6 text-muted-foreground">
            Divetracx checks the key before saving it and never shows it again.
          </p>
          <Input
            type="url"
            name="address"
            defaultValue={status.address ?? 'https://opendiving.app'}
            aria-label="OpenDiving address"
            required
          />
          <Input
            type="password"
            name="apiKey"
            autoComplete="off"
            placeholder="odk_…"
            aria-label="OpenDiving API key"
            required
          />
          <Button type="submit" disabled={locked}>
            <Link2 size={16} aria-hidden="true" />
            {busy === 'connect' ? 'Connecting…' : 'Connect account'}
          </Button>
        </form>
      )}
      {message ? (
        <p className="mt-3 text-sm" aria-live="polite">
          {message}
        </p>
      ) : null}
      <ReviewList items={review} />
    </div>
  )
}
