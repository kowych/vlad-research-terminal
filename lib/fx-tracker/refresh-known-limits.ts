// Which Refresh problems are known and documented (shown as warnings) and which are new (keep the stage "partial").
// Add to KNOWN_MACRO_LIMITS only with a stated reason; anything not listed stays visible as a failure.

export const KNOWN_MACRO_LIMITS: Record<string, string> = {
  'rbnz:b2-daily-ocr': 'RBNZ blocks automated access (HTTP 403) since 27 Oct 2026; NZD pairs are paused in Daily.',
};

export type MacroFailure = {dataset: string; error: string | null};

export function classifyMacroFailures(failures: MacroFailure[], known: Record<string, string> = KNOWN_MACRO_LIMITS) {
  const fresh: string[] = [], warnings: string[] = [];
  for (const f of failures) {
    if (known[f.dataset]) warnings.push(f.dataset + ': ' + known[f.dataset]);
    else if (f.error === 'official-release-due') warnings.push(f.dataset + ': waiting for the scheduled official release');
    else fresh.push(f.dataset + ' (' + (f.error ?? 'failed') + ')');
  }
  return {fresh, warnings};
}

type Frame = {status?: string} | undefined;
export type SmaBoardStatus = Record<string, {attempt: {dataStatus?: string; H4?: Frame; D1?: Frame}}>;

// A partially updated instrument counts as known only when every missing frame is declared deferred (e.g. "xau-usd:D1").
export function classifySmaBoard(board: SmaBoardStatus, deferredInputs: readonly string[]) {
  const deferred: string[] = [], problems: string[] = [];
  for (const [instrument, state] of Object.entries(board)) {
    const status = state.attempt.dataStatus ?? 'retained';
    if (status === 'updated') continue;
    const missing = (['H4', 'D1'] as const).filter(tf => state.attempt[tf]?.status !== 'available').map(tf => instrument + ':' + tf);
    if (status === 'partial' && missing.length && missing.every(key => deferredInputs.includes(key))) deferred.push(...missing);
    else problems.push(instrument + ' (' + status + ')');
  }
  return {deferred, problems};
}
