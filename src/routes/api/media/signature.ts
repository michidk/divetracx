import { createFileRoute } from '@tanstack/react-router'
import { handleSignatureUpload } from '@/modules/media/server/upload.server'

export const Route = createFileRoute('/api/media/signature')({
  server: {
    handlers: {
      POST: ({ request }) => handleSignatureUpload(request),
    },
  },
})
