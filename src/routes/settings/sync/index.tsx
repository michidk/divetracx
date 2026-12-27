import { createFileRoute } from '@tanstack/react-router'
import { getGarminAccountStatus } from '@/modules/garmin/server/account'
import {
  getIntegrationStatus,
  getSyncDecisions,
} from '@/modules/integrations/server/operations'
import { SyncPage } from './-components/sync-page'

export const Route = createFileRoute('/settings/sync/')({
  loader: async () => {
    const [integrations, garminAccount, decisions] = await Promise.all([
      getIntegrationStatus(),
      getGarminAccountStatus(),
      getSyncDecisions(),
    ])
    return { integrations, garminAccount, decisions }
  },
  component: SyncRoute,
})

function SyncRoute() {
  const { integrations, garminAccount, decisions } = Route.useLoaderData()
  return (
    <SyncPage
      integrations={integrations}
      garminAccount={garminAccount}
      decisions={decisions}
    />
  )
}
