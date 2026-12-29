// Checks for the node tests (tools/sim/*.test.mjs): the same lines as the browser suite, with seconds. A failure sets the
// exit code; the runner (tools/sim/run.mjs) collects every file's lines.
let failed = 0, last = Date.now();
export function check(name, ok, extra = '') {
  const now = Date.now(), s = ((now - last) / 1000).toFixed(1);
  last = now;
  console.log(`${ok ? '  ok ' : 'FAIL '} ${name}${ok || !extra ? '' : ' ' + (typeof extra === 'string' ? extra : JSON.stringify(extra))} [${s} s]`);
  if (!ok) { failed++; process.exitCode = 1; }
}
export const failures = () => failed;
