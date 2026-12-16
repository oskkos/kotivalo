// The `person` search parameter of the year summary pages (openspec:
// year-summary, "Choosing whose figures"): absent for the own share,
// `whole` for the whole flats, or another owner's user id.
import type { Period } from '#/features/ownership/periods'
import type { Holder } from './shares'
import type { HolderView } from './view'

export const personParam = (holder: HolderView): string | undefined => {
  switch (holder.kind) {
    case 'own':
      return undefined
    case 'whole':
      return 'whole'
    case 'person':
      return holder.userId
  }
}

/**
 * Whose figures to compute: the own share unless `person` is `whole` or
 * another user with a share above 0 in these periods. Any other id gives the
 * own share, so a guessed id shows nothing.
 */
export function holderOf(
  userId: string,
  periods: readonly Period[],
  person: string | undefined,
): Holder {
  if (person === 'whole') {
    return { kind: 'whole' }
  }
  const known =
    person !== undefined &&
    person !== userId &&
    periods.some((p) =>
      p.shares.some((s) => s.userId === person && s.share > 0),
    )
  return { kind: 'owner', userId: known ? person : userId }
}

/** The holder as the view names them. */
export function holderView(
  userId: string,
  holder: Holder,
  names: Record<string, string | null>,
): HolderView {
  if (holder.kind === 'whole') {
    return { kind: 'whole' }
  }
  return holder.userId === userId
    ? { kind: 'own' }
    : {
        kind: 'person',
        userId: holder.userId,
        name: names[holder.userId] ?? null,
      }
}
