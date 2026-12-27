import { createMiddleware, createStart } from '@tanstack/react-start'
import { staticFunctionMiddleware } from '@tanstack/start-static-server-functions'
import { DEMO_MODE } from '@/lib/build-mode'
import { DEMO_UNAVAILABLE_MESSAGE } from '@/lib/error-display'
import {
  demoModeReadOnlyResponse,
  isDemoModeWriteRequest,
} from '@/lib/server/demo-mode.server'

const demoReadOnlyRequestMiddleware = createMiddleware().server(
  async ({ next, request }) => {
    if (isDemoModeWriteRequest(DEMO_MODE, request.method)) {
      return demoModeReadOnlyResponse()
    }
    return next()
  },
)

// The static demo has no server. Loader results are captured while prerendering;
// anything that was not captured (a write, a search) reports one demo notice.
const demoUnavailableMiddleware = createMiddleware({ type: 'function' }).client(
  async ({ next }) => {
    if (typeof document === 'undefined') return next()
    try {
      return await next()
    } catch {
      throw new Error(DEMO_UNAVAILABLE_MESSAGE)
    }
  },
)

export const startInstance = createStart(() => ({
  requestMiddleware: [demoReadOnlyRequestMiddleware],
  functionMiddleware: DEMO_MODE
    ? [demoUnavailableMiddleware, staticFunctionMiddleware]
    : [],
}))
