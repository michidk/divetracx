import { createRootRoute, HeadContent, Outlet, Scripts } from '@tanstack/react-router'
import { AppError } from '@/components/app-error'
import { AppShell } from '@/components/app-shell'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Toaster } from '@/components/ui/toaster'
import { publicUrl } from '@/lib/public-url'
import '../styles.css'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      {
        name: 'viewport',
        content: 'width=device-width, initial-scale=1, viewport-fit=cover',
      },
      { title: 'Divetracx' },
      {
        name: 'description',
        content: 'A self-hosted canonical dive log with DiveMate and Garmin imports.',
      },
      {
        property: 'og:image',
        content: 'https://michidk.github.io/divetracx/social-preview.png',
      },
      { property: 'og:image:width', content: '1280' },
      { property: 'og:image:height', content: '640' },
      {
        property: 'og:image:alt',
        content: 'Divetracx: a self-hosted dive log with Garmin and DiveMate import',
      },
      { name: 'twitter:card', content: 'summary_large_image' },
    ],
    links: [
      { rel: 'icon', type: 'image/png', href: publicUrl('divetracx-logo-v2.png') },
      { rel: 'apple-touch-icon', href: publicUrl('divetracx-logo-v2.png') },
    ],
  }),
  component: () => (
    <AppShell>
      <Outlet />
    </AppShell>
  ),
  errorComponent: AppError,
  shellComponent: RootDocument,
})

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Toaster />
        <ConfirmDialog />
        <Scripts />
      </body>
    </html>
  )
}
