import { createFileRoute, notFound } from '@tanstack/react-router'
import { RolePage } from '#/features/demo/RolePage'
import { getDeployment } from '#/features/staging/functions'
import { m } from '#/paraglide/messages.js'

// Only the demo has this page (openspec: public-demo).
export const Route = createFileRoute('/demo')({
  beforeLoad: async () => {
    if ((await getDeployment()).environment !== 'demo') {
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- TanStack Router's not-found signal
      throw notFound()
    }
  },
  head: () => ({ meta: [{ title: m.demo_page_title() }] }),
  component: RolePage,
})
