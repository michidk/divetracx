/** How a run is named in the integration card and the run history. */
export function runLabel(run: { direction: 'import' | 'export' | 'sync'; mode: string }) {
  if (run.direction === 'export') return 'export'
  if (run.direction === 'sync') return 'sync'
  return `${run.mode} import`
}
