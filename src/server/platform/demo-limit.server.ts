// The demo's limit on requests per IP address (openspec: public-demo). The
// counter is Cloudflare's rate limiting binding, so a refused visitor writes
// and reads nothing in D1; it is approximate, counted in each location. The
// address is used for the count only, never stored or logged.
export interface DemoLimitEnv {
  APP_ENVIRONMENT: string
  DEMO_LIMIT?: {
    limit(options: { key: string }): Promise<{ success: boolean }>
  }
}

export async function withDemoLimit(
  request: Request,
  limitEnv: DemoLimitEnv,
  app: (request: Request) => Promise<Response>,
): Promise<Response> {
  if (limitEnv.APP_ENVIRONMENT === 'demo' && limitEnv.DEMO_LIMIT) {
    const key = request.headers.get('cf-connecting-ip') ?? 'unknown'
    const { success } = await limitEnv.DEMO_LIMIT.limit({ key })
    if (!success) {
      return new Response('Too Many Requests', {
        status: 429,
        headers: { 'Retry-After': '60' },
      })
    }
  }
  return app(request)
}
