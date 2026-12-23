// How much of the app's code is written more than once: runs of identical
// lines, compared as written apart from their indentation.
import type { SourceFile } from './source.ts'

/** The shortest run of identical lines that counts as a copy. */
export const RUN = 10

export interface Pair {
  files: [string, string]
  /** Lines of the first file that are also in the second. */
  lines: number
}

export interface Duplication {
  /** Lines compared: without blank lines, comments and imports. */
  lines: number
  /** Those that are part of a copy, every copy counted. */
  copied: number
  /** The files that share lines, most lines first. */
  pairs: Pair[]
}

/** The lines compared, without indentation. */
export function codeLines(text: string): string[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '' && !/^(\/\/|\/\*|\*|import )/.test(line))
}

export function duplication(files: readonly SourceFile[]): Duplication {
  const runs = new Map<string, { path: string; start: number }[]>()
  let lines = 0
  for (const { path, text } of files) {
    const code = codeLines(text)
    lines += code.length
    for (let start = 0; start + RUN <= code.length; start++) {
      const run = code.slice(start, start + RUN).join('\n')
      const places = runs.get(run)
      if (places) {
        places.push({ path, start })
      } else {
        runs.set(run, [{ path, start }])
      }
    }
  }

  const copied = new Map<string, Set<number>>()
  const shared = new Map<string, Set<number>>()
  const mark = (into: Map<string, Set<number>>, key: string, start: number) => {
    const marked = into.get(key) ?? new Set<number>()
    for (let line = start; line < start + RUN; line++) {
      marked.add(line)
    }
    into.set(key, marked)
  }
  for (const places of runs.values()) {
    if (places.length < 2) {
      continue
    }
    for (const { path, start } of places) {
      mark(copied, path, start)
    }
    const paths = [...new Set(places.map((place) => place.path))].sort()
    for (const { path, start } of places) {
      for (const other of paths.slice(paths.indexOf(path) + 1)) {
        mark(shared, `${path}\n${other}`, start)
      }
    }
  }
  return {
    lines,
    copied: [...copied.values()].reduce((sum, set) => sum + set.size, 0),
    pairs: [...shared]
      .map(([key, set]): Pair => {
        const [first, second] = key.split('\n')
        return { files: [first, second], lines: set.size }
      })
      .sort(
        (a, b) =>
          b.lines - a.lines || a.files.join().localeCompare(b.files.join()),
      ),
  }
}
