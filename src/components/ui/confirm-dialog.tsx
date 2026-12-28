import { AlertDialog } from '@base-ui/react/alert-dialog'
import { useSyncExternalStore } from 'react'
import { Button } from './button'

interface ConfirmOptions {
  title: string
  description?: string
  confirmLabel?: string
  destructive?: boolean
}

interface Pending extends ConfirmOptions {
  resolve: (confirmed: boolean) => void
}

let pending: Pending | null = null
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function settle(confirmed: boolean) {
  const current = pending
  pending = null
  for (const listener of listeners) listener()
  current?.resolve(confirmed)
}

/**
 * Asks in the app's own dialog instead of the browser's. A plain string is
 * split after its first question: "Delete it? This cannot be undone."
 */
export function confirm(options: ConfirmOptions | string): Promise<boolean> {
  const asked =
    typeof options === 'string'
      ? (() => {
          const end = options.indexOf('? ')
          return end === -1
            ? { title: options }
            : { title: options.slice(0, end + 1), description: options.slice(end + 2) }
        })()
      : options
  pending?.resolve(false)
  return new Promise((resolve) => {
    pending = { ...asked, resolve }
    for (const listener of listeners) listener()
  })
}

/** Mounted once in the document; renders whatever confirm() is asking. */
export function ConfirmDialog() {
  const current = useSyncExternalStore(
    subscribe,
    () => pending,
    () => null,
  )
  return (
    <AlertDialog.Root
      open={current !== null}
      onOpenChange={(open) => {
        if (!open) settle(false)
      }}
    >
      <AlertDialog.Portal>
        <AlertDialog.Backdrop className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm" />
        <AlertDialog.Popup className="fixed top-1/2 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-border bg-card p-6 text-card-foreground shadow-xl outline-none">
          <AlertDialog.Title className="text-base font-semibold">
            {current?.title}
          </AlertDialog.Title>
          {current?.description ? (
            <AlertDialog.Description className="mt-2 text-sm leading-6 text-muted-foreground">
              {current.description}
            </AlertDialog.Description>
          ) : null}
          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <AlertDialog.Close render={<Button variant="outline" />}>
              Cancel
            </AlertDialog.Close>
            <Button
              variant={current?.destructive ? 'destructive' : 'default'}
              onClick={() => settle(true)}
            >
              {current?.confirmLabel ?? 'Confirm'}
            </Button>
          </div>
        </AlertDialog.Popup>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
