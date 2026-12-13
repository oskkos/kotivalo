// One table of cases for the plan rule, run by both implementations of it:
// the pure `planStanding()` (`standing.test.ts`) and the SQL guard
// `mayRecord()` with `planRepository.standing()` (`plan.repository.server.test.ts`).
// A new state goes in here first. A case is one user's view: their flats and
// whether they have Plus; `covered` flats belong to some Plus holder too. A
// Plus holder's own flats are always covered, by their own Plus.
import type { FlatStanding, StandingFlat } from './standing'

export interface StandingCase {
  name: string
  /**
   * The SQL side builds a member flat's owners from `ownersRecord`: true is an
   * owner whose only counted flat it is, false an owner with two counted flats
   * and none kept, a covered flat a Plus holder. With `readOnlyCoOwner` the
   * flat has a second owner for whom it is read-only.
   */
  readOnlyCoOwner?: boolean
  /** The spec's requirement and scenario, when the case is one. */
  scenario?: { requirement: string; name: string }
  hasPlus: boolean
  flats: StandingFlat[]
  expected: {
    standings: Record<string, FlatStanding>
    mustChoose: boolean
    counted: number
  }
}

const COVERED = 'Flats covered by Plus'
const LIMIT = "The free tier's flat limit"
const OVER = "Flats over the free tier's limit"
const SHARED = 'Recording on a flat shared with a member'

const owner = (
  id: string,
  options: Partial<Omit<StandingFlat, 'id' | 'role'>> = {},
): StandingFlat => ({
  id,
  role: 'owner',
  archived: false,
  covered: false,
  kept: false,
  recording: false,
  ownersRecord: false,
  ...options,
})

const member = (
  id: string,
  options: Partial<Omit<StandingFlat, 'id' | 'role'>> = {},
): StandingFlat => ({
  id,
  role: 'member',
  archived: false,
  covered: false,
  kept: false,
  recording: false,
  ownersRecord: false,
  ...options,
})

export const standingCases: StandingCase[] = [
  {
    name: 'no flats',
    hasPlus: false,
    flats: [],
    expected: { standings: {}, mustChoose: false, counted: 0 },
  },
  {
    name: 'Plus has no flat limit',
    scenario: { requirement: LIMIT, name: 'Plus has no flat limit' },
    hasPlus: true,
    flats: [
      owner('a', { covered: true, kept: true }),
      owner('b', { covered: true }),
      owner('c', { covered: true }),
      owner('d', { covered: true }),
    ],
    expected: {
      standings: { a: 'plus', b: 'plus', c: 'plus', d: 'plus' },
      mustChoose: false,
      counted: 0,
    },
  },
  {
    name: 'Plus keeps an archived flat open',
    scenario: {
      requirement: 'What a read-only flat allows',
      name: 'An archived flat stays open with Plus',
    },
    hasPlus: true,
    flats: [owner('a', { archived: true, covered: true })],
    expected: {
      standings: { a: 'plus' },
      mustChoose: false,
      counted: 0,
    },
  },
  {
    name: 'a flat covered by another holder does not count',
    scenario: {
      requirement: COVERED,
      name: "A co-owner's Plus covers the flat",
    },
    hasPlus: false,
    flats: [owner('shared', { covered: true }), owner('own', { kept: true })],
    expected: {
      standings: { shared: 'covered', own: 'active' },
      mustChoose: false,
      counted: 1,
    },
  },
  {
    name: 'a covered flat does not count toward the limit',
    scenario: { requirement: LIMIT, name: "A covered flat doesn't count" },
    hasPlus: false,
    flats: [owner('shared', { covered: true }), owner('new', { kept: true })],
    expected: {
      standings: { shared: 'covered', new: 'active' },
      mustChoose: false,
      counted: 1,
    },
  },
  {
    name: 'a covered flat beside two others that need a choice',
    hasPlus: false,
    flats: [owner('shared', { covered: true }), owner('a'), owner('b')],
    expected: {
      standings: { shared: 'covered', a: 'readOnly', b: 'readOnly' },
      mustChoose: true,
      counted: 2,
    },
  },
  {
    name: 'a 0 % member does not count',
    scenario: { requirement: LIMIT, name: "A 0 % share doesn't count" },
    hasPlus: false,
    flats: [member('visible'), owner('own', { kept: true })],
    expected: {
      standings: { visible: 'member', own: 'active' },
      mustChoose: false,
      counted: 1,
    },
  },
  {
    name: 'an archived flat does not count',
    scenario: { requirement: LIMIT, name: "An archived flat doesn't count" },
    hasPlus: false,
    flats: [
      owner('old', { archived: true, kept: true }),
      owner('new', { kept: true }),
    ],
    expected: {
      standings: { old: 'archivedReadOnly', new: 'active' },
      mustChoose: false,
      counted: 1,
    },
  },
  {
    name: 'an archived flat is read-only on the free tier',
    scenario: {
      requirement: 'What a read-only flat allows',
      name: 'An archived flat is read-only on the free tier',
    },
    hasPlus: false,
    flats: [owner('old', { archived: true })],
    expected: {
      standings: { old: 'archivedReadOnly' },
      mustChoose: false,
      counted: 0,
    },
  },
  {
    name: 'an archived flat that Plus covers stays open',
    hasPlus: false,
    flats: [owner('old', { archived: true, covered: true })],
    expected: {
      standings: { old: 'covered' },
      mustChoose: false,
      counted: 0,
    },
  },
  {
    name: 'one flat never kept active, at the limit',
    scenario: {
      requirement: OVER,
      name: 'At the limit no choice is needed',
    },
    hasPlus: false,
    flats: [owner('given')],
    expected: {
      standings: { given: 'active' },
      mustChoose: false,
      counted: 1,
    },
  },
  {
    name: 'one kept of two stays active',
    scenario: {
      requirement: OVER,
      name: 'A share in a second flat keeps the first one active',
    },
    hasPlus: false,
    flats: [owner('first', { kept: true }), owner('given')],
    expected: {
      standings: { first: 'active', given: 'readOnly' },
      mustChoose: false,
      counted: 2,
    },
  },
  {
    name: "one kept of two after a co-owner's Plus ends",
    scenario: {
      requirement: OVER,
      name: "A co-owner's Plus ending makes the flat read-only",
    },
    hasPlus: false,
    flats: [
      owner('rantatie', { kept: true }),
      // Jussi got his share in Kuusikuja from Annika, so he never kept it.
      owner('kuusikuja'),
    ],
    expected: {
      standings: { rantatie: 'active', kuusikuja: 'readOnly' },
      mustChoose: false,
      counted: 2,
    },
  },
  {
    name: 'one kept of three',
    hasPlus: false,
    flats: [owner('a'), owner('b', { kept: true }), owner('c')],
    expected: {
      standings: { a: 'readOnly', b: 'active', c: 'readOnly' },
      mustChoose: false,
      counted: 3,
    },
  },
  {
    name: 'none kept of three',
    scenario: { requirement: OVER, name: 'Plus ends with three flats' },
    hasPlus: false,
    flats: [owner('a'), owner('b'), owner('c')],
    expected: {
      standings: { a: 'readOnly', b: 'readOnly', c: 'readOnly' },
      mustChoose: true,
      counted: 3,
    },
  },
  {
    name: 'three kept after Plus ends',
    hasPlus: false,
    flats: [
      owner('a', { kept: true }),
      owner('b', { kept: true }),
      owner('c', { kept: true }),
    ],
    expected: {
      standings: { a: 'readOnly', b: 'readOnly', c: 'readOnly' },
      mustChoose: true,
      counted: 3,
    },
  },
  {
    name: 'two kept ask for a choice',
    scenario: {
      requirement: OVER,
      name: 'Two flats kept active ask for a choice',
    },
    hasPlus: false,
    flats: [owner('a', { kept: true }), owner('b', { kept: true })],
    expected: {
      standings: { a: 'readOnly', b: 'readOnly' },
      mustChoose: true,
      counted: 2,
    },
  },
  {
    name: 'a covered flat beside an active one',
    hasPlus: false,
    flats: [
      owner('covered', { covered: true, kept: true }),
      owner('active', { kept: true }),
      owner('given'),
    ],
    expected: {
      standings: { covered: 'covered', active: 'active', given: 'readOnly' },
      mustChoose: false,
      counted: 2,
    },
  },
  {
    name: 'a member with the right on a covered flat',
    scenario: {
      requirement: SHARED,
      name: 'A member records on a covered flat',
    },
    hasPlus: false,
    flats: [
      member('kuusikuja', {
        recording: true,
        covered: true,
        ownersRecord: true,
      }),
    ],
    expected: {
      standings: { kuusikuja: 'recorder' },
      mustChoose: false,
      counted: 0,
    },
  },
  {
    name: "a member with the right on an owner's active flat",
    scenario: {
      requirement: SHARED,
      name: "A member records on the owner's active flat",
    },
    hasPlus: false,
    flats: [member('koivupolku', { recording: true, ownersRecord: true })],
    expected: {
      standings: { koivupolku: 'recorder' },
      mustChoose: false,
      counted: 0,
    },
  },
  {
    name: 'a member with the right on a flat read-only for its owner',
    scenario: {
      requirement: SHARED,
      name: 'A flat read-only for its owner is read-only for the member',
    },
    hasPlus: false,
    flats: [member('koivupolku', { recording: true })],
    expected: {
      standings: { koivupolku: 'recorderReadOnly' },
      mustChoose: false,
      counted: 0,
    },
  },
  {
    name: "a member's own Plus does not open the flat",
    scenario: {
      requirement: SHARED,
      name: "The member's own Plus doesn't open the flat",
    },
    hasPlus: true,
    flats: [member('koivupolku', { recording: true })],
    expected: {
      standings: { koivupolku: 'recorderReadOnly' },
      mustChoose: false,
      counted: 0,
    },
  },
  {
    name: 'one of two owners recording is enough',
    scenario: {
      requirement: SHARED,
      name: 'One owner who can record is enough',
    },
    readOnlyCoOwner: true,
    hasPlus: false,
    flats: [member('koivupolku', { recording: true, ownersRecord: true })],
    expected: {
      standings: { koivupolku: 'recorder' },
      mustChoose: false,
      counted: 0,
    },
  },
  {
    name: "a member's flat does not count toward the limit",
    scenario: {
      requirement: SHARED,
      name: "The flat doesn't count toward the member's limit",
    },
    hasPlus: false,
    flats: [
      owner('rantatie'),
      member('koivupolku', { recording: true, ownersRecord: true }),
    ],
    expected: {
      standings: { rantatie: 'active', koivupolku: 'recorder' },
      mustChoose: false,
      counted: 1,
    },
  },
  {
    name: 'a member without the right on a covered flat',
    hasPlus: false,
    flats: [member('kuusikuja', { covered: true, ownersRecord: true })],
    expected: {
      standings: { kuusikuja: 'member' },
      mustChoose: false,
      counted: 0,
    },
  },
  {
    name: "a member's archiving does not change the right",
    hasPlus: false,
    flats: [
      member('koivupolku', {
        recording: true,
        ownersRecord: true,
        archived: true,
      }),
    ],
    expected: {
      standings: { koivupolku: 'recorder' },
      mustChoose: false,
      counted: 0,
    },
  },
]
