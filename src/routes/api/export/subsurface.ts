import { createFileRoute } from '@tanstack/react-router'
import { exportResponse } from '@/modules/integrations/server/operations.server'

export const Route = createFileRoute('/api/export/subsurface')({
  server: {
    handlers: {
      GET: () => exportResponse('subsurface'),
    },
  },
})
