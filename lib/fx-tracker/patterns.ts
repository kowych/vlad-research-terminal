// Legacy heuristic labels; these percentages are not measured probabilities.
export const PATTERN_PROBS: Record<string, {prob:number;dir:string;label:string;desc:string}> = {
  marubozu_bull:    { prob: 61, dir: 'bull', label: 'Bullish Marubozu',     desc: 'Strong continuation' },
  marubozu_bear:    { prob: 59, dir: 'bear', label: 'Bearish Marubozu',     desc: 'Strong continuation' },
  shooting_star:    { prob: 63, dir: 'bear', label: 'Shooting Star',        desc: 'Reversal — upper wick rejection' },
  hammer:           { prob: 60, dir: 'bull', label: 'Hammer',               desc: 'Reversal — lower wick rejection' },
  engulfing_bull:   { prob: 60, dir: 'bull', label: 'Bullish Engulfing',    desc: 'Reversal signal' },
  engulfing_bear:   { prob: 62, dir: 'bear', label: 'Bearish Engulfing',    desc: 'Reversal signal' },
  bsl_sweep:        { prob: 72, dir: 'bear', label: 'BSL Sweep',            desc: 'High swept → bearish' },
  ssl_sweep:        { prob: 71, dir: 'bull', label: 'SSL Sweep',            desc: 'Low swept → bullish' },
  harami_bull:      { prob: 53, dir: 'bull', label: 'Bullish Harami',       desc: 'Weak reversal signal' },
  harami_bear:      { prob: 53, dir: 'bear', label: 'Bearish Harami',       desc: 'Weak reversal signal' },
  strong_body_bull: { prob: 58, dir: 'bull', label: 'Strong Bullish Body',  desc: 'Continuation bias' },
  strong_body_bear: { prob: 57, dir: 'bear', label: 'Strong Bearish Body',  desc: 'Continuation bias' },
  doji:             { prob: 51, dir: 'neu',  label: 'Doji / Indecision',    desc: 'No directional edge' },
  normal_bull:      { prob: 52, dir: 'bull', label: 'Bullish Candle',       desc: 'Mild continuation' },
  normal_bear:      { prob: 51, dir: 'bear', label: 'Bearish Candle',       desc: 'Mild continuation' },
};
