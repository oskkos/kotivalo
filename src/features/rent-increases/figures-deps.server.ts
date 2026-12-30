// What `figuresFor` needs from the request: its source, the figures kept, the
// hourly limit and the clock.
import type { RequestContext } from '#/server/platform/context.server'
import { consumeLimit } from '#/server/platform/limits.server'
import { indexFigureRepository } from './index-figure.repository.server'
import type { FiguresDeps } from './index-figures.server'

export function figuresDeps(
  context: Pick<RequestContext, 'db' | 'indexSource' | 'log'>,
  now: () => Date = () => new Date(),
): FiguresDeps {
  return {
    source: context.indexSource,
    figures: indexFigureRepository(context.db),
    consumeLimit: (key, rule) => consumeLimit(context.db, key, rule, now()),
    log: context.log,
    now,
  }
}
