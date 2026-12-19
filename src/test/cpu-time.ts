// The CPU time of the fastest of `times` runs, in milliseconds, for the
// `*.cpu.test.ts` tests of the Workers Free plan's 10 ms limit. The pre-push
// hook runs the unit tests next to `tsc` and Knip, and a calculation of about
// 6 ms measured 12.6 ms on the wall clock, which also counts the time the test
// waited for the processor. `process.cpuUsage()` is no better: it adds V8's
// background threads (compiler, garbage collector), which work harder under
// load. The test thread's own CPU time (`process.threadCpuUsage()`) is what the
// calculation costs: with 16 busy processes beside the unit tests, 10 runs of
// 90 took 10 ms or more on it, against 36 on the process and 58 on the wall
// clock.
export function fastestCpuMs(run: () => unknown, times = 10): number {
  return Math.min(
    ...Array.from({ length: times }, () => {
      const start = process.threadCpuUsage()
      run()
      const { user, system } = process.threadCpuUsage(start)
      return (user + system) / 1000
    }),
  )
}
