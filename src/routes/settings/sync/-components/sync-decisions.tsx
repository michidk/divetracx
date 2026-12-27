import { useRouter } from '@tanstack/react-router'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { publicUrl } from '@/lib/public-url'
import {
  decideSyncDecision,
  type getSyncDecisions,
} from '@/modules/integrations/server/operations'

type Decision = Awaited<ReturnType<typeof getSyncDecisions>>[number]

const RECORD_PATHS: Partial<Record<Decision['entityType'], string>> = {
  dive: 'dives',
  dive_site: 'sites',
  buddy: 'buddies',
  equipment: 'gear',
}

function fieldLabel(field: string) {
  return field.replace(/([A-Z])/g, ' $1').toLowerCase()
}

/** Values an import wanted to change after the owner had edited them. */
export function SyncDecisions({ decisions }: { decisions: Decision[] }) {
  const router = useRouter()
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  if (decisions.length === 0) return null

  async function decide(id: string, keep: 'mine' | 'source') {
    setBusy(id)
    setError(null)
    try {
      await decideSyncDecision({ data: { id, keep } })
      await router.invalidate()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not save the decision')
    } finally {
      setBusy(null)
    }
  }

  return (
    <section
      className="rounded-2xl border border-border bg-card p-6"
      aria-labelledby="sync-decisions-heading"
    >
      <h2 id="sync-decisions-heading" className="text-xl font-semibold">
        {decisions.length} {decisions.length === 1 ? 'value needs' : 'values need'} your
        decision
      </h2>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">
        You edited these values, and an import later brought a different one. Your value
        was kept. Choose which one stays.
      </p>
      {error ? (
        <p className="mt-3 text-sm text-red-700" role="alert">
          {error}
        </p>
      ) : null}
      <ul className="mt-4 divide-y divide-border">
        {decisions.map((decision) => {
          const path = RECORD_PATHS[decision.entityType]
          return (
            <li key={decision.id} className="py-4">
              <p className="font-semibold">
                {path ? (
                  <a
                    className="text-primary underline-offset-4 hover:underline"
                    href={publicUrl(`${path}/${decision.entityId}`)}
                  >
                    {decision.record}
                  </a>
                ) : (
                  decision.record
                )}{' '}
                · {fieldLabel(decision.field)}
              </p>
              <dl className="mt-2 grid gap-2 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Yours
                  </dt>
                  <dd className="break-words">{decision.ownerValue}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {decision.integrationName}
                  </dt>
                  <dd className="break-words">{decision.sourceValue}</dd>
                </div>
              </dl>
              <div className="mt-3 flex flex-wrap gap-3">
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy !== null}
                  onClick={() => void decide(decision.id, 'mine')}
                >
                  Keep mine
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy !== null}
                  onClick={() => void decide(decision.id, 'source')}
                >
                  Use {decision.integrationName}
                </Button>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
