// The repository's history for the developer reference's trends: a commit a
// week and the files as they were at it, read from Git when the pages are
// generated, so nothing is stored. Needs the whole history (`fetch-depth: 0`
// in the developer-docs workflow).
import { execFileSync } from 'node:child_process'
import type { SourceFile } from './source.ts'

export interface Commit {
  sha: string
  /** When it landed (the committer date), in epoch milliseconds. */
  at: number
}

/** A commit's subject and the files it changed. */
export interface Change {
  subject: string
  files: string[]
}

/** A point of a trend: the day and the last commit by then. */
export interface Point {
  /** ISO date, UTC. */
  date: string
  sha: string
}

const WEEK = 7 * 24 * 60 * 60 * 1000

/**
 * A point a week, oldest first, counted back from the newest commit, so that
 * the points are evenly apart and the last one is the code as it is now.
 */
export function weeklyPoints(newestFirst: readonly Commit[]): Point[] {
  const points: Point[] = []
  if (newestFirst.length === 0) {
    return points
  }
  let at = newestFirst[0].at
  for (;;) {
    const commit = newestFirst.find((c) => c.at <= at)
    if (commit === undefined) {
      return points.reverse()
    }
    points.push({
      date: new Date(at).toISOString().slice(0, 10),
      sha: commit.sha,
    })
    at -= WEEK
  }
}

/** Reads `git log --format=%x00%s --name-only`. */
export function parseChanges(log: string): Change[] {
  return log
    .split('\0')
    .slice(1)
    .map((entry) => {
      const [subject = '', ...files] = entry.split('\n')
      return { subject, files: files.filter((file) => file !== '') }
    })
}

/** Reads `git cat-file --batch`: the contents in the order asked for. */
export function parseBlobs(output: Buffer): Buffer[] {
  const blobs: Buffer[] = []
  let at = 0
  while (at < output.length) {
    const end = output.indexOf('\n', at)
    const size = Number(output.toString('utf8', at, end).split(' ')[2])
    blobs.push(output.subarray(end + 1, end + 1 + size))
    at = end + 1 + size + 1
  }
  return blobs
}

const git = (args: string[], input?: string): Buffer =>
  execFileSync('git', args, {
    cwd: import.meta.dirname,
    input,
    maxBuffer: 1024 * 1024 * 1024,
  })

/** Whether Git has only the latest commits, as in a default CI checkout. */
export function isShallow(): boolean {
  return (
    git(['rev-parse', '--is-shallow-repository']).toString().trim() === 'true'
  )
}

/** The branch's own commits, newest first. */
export function commits(): Commit[] {
  return git(['log', '--first-parent', '--format=%H %ct'])
    .toString()
    .trim()
    .split('\n')
    .map((line) => {
      const [sha, seconds] = line.split(' ')
      return { sha, at: Number(seconds) * 1000 }
    })
}

/** Every commit with the files it changed. */
export function changes(): Change[] {
  return parseChanges(
    git([
      '-c',
      'core.quotePath=false',
      'log',
      '--format=%x00%s',
      '--name-only',
    ]).toString(),
  )
}

/** Contents by blob id: a file that stayed the same is read once. */
const contents = new Map<string, string | undefined>()

/** The text files of a commit whose path is wanted; binary files left out. */
export function filesAt(
  sha: string,
  wanted: (path: string) => boolean = () => true,
): SourceFile[] {
  const entries = git(['ls-tree', '-r', '-z', '--full-tree', sha])
    .toString()
    .split('\0')
    .flatMap((line) => {
      const [, type, blob, path] =
        /^\d+ (\w+) ([0-9a-f]+)\t([^]+)$/.exec(line) ?? []
      return type === 'blob' && wanted(path) ? [{ blob, path }] : []
    })
  const missing = [...new Set(entries.map((entry) => entry.blob))].filter(
    (blob) => !contents.has(blob),
  )
  if (missing.length > 0) {
    const read = parseBlobs(
      git(['cat-file', '--batch'], `${missing.join('\n')}\n`),
    )
    missing.forEach((blob, i) => {
      contents.set(blob, read[i].includes(0) ? undefined : read[i].toString())
    })
  }
  return entries.flatMap(({ blob, path }) => {
    const text = contents.get(blob)
    return text === undefined ? [] : [{ path, text }]
  })
}
