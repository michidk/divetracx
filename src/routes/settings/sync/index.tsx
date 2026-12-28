import { createFileRoute } from '@tanstack/react-router'
import { getGarminAccountStatus } from '@/modules/garmin/server/account'
import {
  getIntegrationStatus,
  getSyncDecisions,
} from '@/modules/integrations/server/operations'
import {
  getOpenDivingReview,
  getOpenDivingStatus,
} from '@/modules/opendiving/server/account'
import { SyncPage } from './-components/sync-page'

export const Route = createFileRoute('/settings/sync/')({
  loader: async () => {
    const [integrations, garminAccount, decisions, status, review] = await Promise.all([
      getIntegrationStatus(),
      getGarminAccountStatus(),
      getSyncDecisions(),
      getOpenDivingStatus(),
      getOpenDivingReview(),
    ])
    return { integrations, garminAccount, decisions, openDiving: { status, review } }
  },
  component: SyncRoute,
})

function SyncRoute() {
  const { integrations, garminAccount, decisions, openDiving } = Route.useLoaderData()
  return (
    <SyncPage
      integrations={integrations}
      garminAccount={garminAccount}
      decisions={decisions}
      openDiving={openDiving}
    />
  )
}
