// The statistics page's server function. The logic is in statistics.server.ts;
// this validates the input, checks the session and wires in the request
// context.
import { createServerFn } from '@tanstack/react-start'
import { statisticsDeps } from './deps.server'
import { statisticsInput } from './schemas'
import { loadStatistics } from './statistics.server'

export const getStatistics = createServerFn({ method: 'GET' })
  .validator(statisticsInput)
  .handler(async ({ data }) =>
    loadStatistics(await statisticsDeps(), data.person),
  )
