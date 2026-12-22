// The deployment the app runs in, for the band staging shows (openspec:
// staging). Public: it names no user and is the same for everyone.
import { createServerFn } from '@tanstack/react-start'
import { deployment } from '#/server/platform/version.server'

export const getDeployment = createServerFn({ method: 'GET' }).handler(() =>
  deployment(),
)
