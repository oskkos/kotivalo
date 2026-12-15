// The Worker's size against its budget, from the output of
// `wrangler deploy --dry-run`. Cloudflare refuses a Worker over the plan's
// limit only at deploy, after the merge, so CI checks it on the PR.

/** Workers Free: 3 MB after compression (Paid: 10 MB). */
export const PLAN_LIMIT_KIB = 3072

/**
 * Well under the plan's limit, so that a library that lands in the server's
 * bundle by accident is noticed. Raise it on purpose, when the growth is.
 */
export const BUDGET_KIB = 1500

/** The compressed size in KiB, from Wrangler's "Total Upload" line. */
export function gzipKib(output: string): number {
  const match = /Total Upload: .*gzip: ([\d.]+) (KiB|MiB)/.exec(output)
  if (!match) {
    throw new Error('no "Total Upload" line in the output of wrangler deploy')
  }
  return Number(match[1]) * (match[2] === 'MiB' ? 1024 : 1)
}

export interface ModuleSize {
  name: string
  gzipBytes: number
}

/** The Markdown for the job summary: the total and the largest modules. */
export function sizeSummary(total: number, modules: ModuleSize[]): string {
  const largest = [...modules]
    .sort((a, b) => b.gzipBytes - a.gzipBytes)
    .slice(0, 10)
  return [
    '## Worker size',
    '',
    `**${total.toFixed(0)} KiB** compressed; budget ${String(BUDGET_KIB)} KiB, Workers Free limit ${String(PLAN_LIMIT_KIB)} KiB.`,
    '',
    '| Largest modules | KiB, compressed |',
    '| --- | ---: |',
    ...largest.map(
      (m) => `| \`${m.name}\` | ${(m.gzipBytes / 1024).toFixed(1)} |`,
    ),
    '',
  ].join('\n')
}
