import type { Register } from '@tanstack/react-router'
import type { RequestHandler } from '@tanstack/react-start/server'
import { createStartHandler, defaultStreamHandler } from '@tanstack/react-start/server'
import { injectHeadHtml } from '@/lib/head-html.server'
import { publicEnv } from '@/lib/public-env'
import { handleMcpHttpRequest } from '@/modules/mcp/server/http.server'

const startHandler = createStartHandler(defaultStreamHandler)

interface BunRequest {
  runtime?: { bun?: { server?: { timeout(request: Request, seconds: number): void } } }
}

const fetch: RequestHandler<Register> = async (request, options) => {
  // Bun drops a connection that is silent for 10 s; a manual OpenDiving sync runs longer. 255 s is the maximum.
  ;(request as Request & BunRequest).runtime?.bun?.server?.timeout(request, 255)
  const mcpResponse = await handleMcpHttpRequest(request)
  if (mcpResponse) return mcpResponse

  const response = await startHandler(request, options)
  return injectHeadHtml(response, publicEnv.VITE_HEAD_HTML)
}

export default { fetch }
