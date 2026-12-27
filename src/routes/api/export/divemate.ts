import { createFileRoute } from '@tanstack/react-router'
import { exportResponse } from '@/modules/integrations/server/operations.server'

export const Route = createFileRoute('/api/export/divemate')({
  server: {
    handlers: {
      GET: () => exportResponse('divemate'),
    },
  },
})
