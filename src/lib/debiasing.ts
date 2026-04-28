// ============================================================================
// FairLens Automated Debiasing Engine — "Fix It" Mode
// ============================================================================
//
// Three debiasing strategies that OUTPUT a cleaned dataset:
// 1. Reweighting  — append a sample_weight column for equal outcome probability
// 2. Resampling   — over/undersample to balance group outcome rates
// 3. Label Flipping — flip minimum labels to achieve fairness
// ============================================================================

type Row = Record<string, string>;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function isFavorable(value: string, favorableOutcome?: string): boolean {
  if (favorableOutcome) {
    return value.trim().toLowerCase() === favorableOutcome.trim().toLowerCase();
  }
  const v = value.trim().toLowerCase();
  return ["yes", "1", "true", "approved", "accepted", "hired"].includes(v);
}

function positiveRate(values: string[], favorableOutcome?: string): number {
  if (values.length === 0) return 0;
  return (
    values.filter((v) => isFavorable(v, favorableOutcome)).length /
    values.length
  );
}

/** Seeded PRNG for reproducibility. */
function mulberry32(seed: number) {
  return () => {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Resolve the two label values (favorable / unfavorable) from the target column. */
function resolveLabels(
  data: Row[],
  targetCol: string,
  favorableOutcome?: string
): { favValue: string; unfavValue: string } {
  const targetValues = Array.from(
    new Set(data.map((r) => r[targetCol].trim()))
  );
  const favValue =
    favorableOutcome?.trim() ||
    targetValues.find((v) =>
      ["yes", "1", "true", "approved", "accepted", "hired"].includes(
        v.toLowerCase()
      )
    ) ||
    targetValues[0];
  const unfavValue =
    targetValues.find((v) => v.trim() !== favValue) || targetValues[0];
  return { favValue, unfavValue };
}

// ---------------------------------------------------------------------------
// Strategy 1: Reweighting — adds a `sample_weight` column
// ---------------------------------------------------------------------------

export function reweight(
  data: Row[],
  protectedAttr: string,
  targetCol: string,
  favorableOutcome?: string
): Row[] {
  const n = data.length;

  // Group data
  const groupMap = new Map<string, Row[]>();
  for (const row of data) {
    const key = (row[protectedAttr] ?? "").trim();
    if (!groupMap.has(key)) groupMap.set(key, []);
    groupMap.get(key)!.push(row);
  }

  const overallPosRate = positiveRate(
    data.map((r) => r[targetCol]),
    favorableOutcome
  );
  const overallNegRate = 1 - overallPosRate;

  // Compute weight for each (group, outcome) cell
  const weightMap = new Map<string, { posWeight: number; negWeight: number }>();

  for (const [group, rows] of groupMap) {
    const groupFraction = rows.length / n;
    const groupPosRate = positiveRate(
      rows.map((r) => r[targetCol]),
      favorableOutcome
    );
    const groupNegRate = 1 - groupPosRate;

    const posWeight =
      groupPosRate > 0 && groupFraction > 0
        ? overallPosRate / (groupPosRate * groupFraction) / (1 / groupFraction)
        : 1;
    const negWeight =
      groupNegRate > 0 && groupFraction > 0
        ? overallNegRate / (groupNegRate * groupFraction) / (1 / groupFraction)
        : 1;

    weightMap.set(group, { posWeight, negWeight });
  }

  // Clone rows and append weight column
  return data.map((row) => {
    const group = (row[protectedAttr] ?? "").trim();
    const w = weightMap.get(group);
    const weight = !w
      ? 1
      : isFavorable(row[targetCol], favorableOutcome)
        ? w.posWeight
        : w.negWeight;
    return { ...row, sample_weight: weight.toFixed(4) };
  });
}

// ---------------------------------------------------------------------------
// Strategy 2: Resampling
// ---------------------------------------------------------------------------

export function resample(
  data: Row[],
  protectedAttr: string,
  targetCol: string,
  favorableOutcome?: string,
  seed = 42
): Row[] {
  const rng = mulberry32(seed);

  // Group data by protected attribute, then by outcome
  const groupMap = new Map<
    string,
    { positive: Row[]; negative: Row[] }
  >();
  for (const row of data) {
    const group = (row[protectedAttr] ?? "").trim();
    if (!groupMap.has(group))
      groupMap.set(group, { positive: [], negative: [] });
    const bucket = groupMap.get(group)!;
    if (isFavorable(row[targetCol], favorableOutcome)) {
      bucket.positive.push(row);
    } else {
      bucket.negative.push(row);
    }
  }

  // Target: each group matches the overall positive rate
  const overallPosRate = positiveRate(
    data.map((r) => r[targetCol]),
    favorableOutcome
  );

  const result: Row[] = [];

  for (const [, bucket] of groupMap) {
    const total = bucket.positive.length + bucket.negative.length;
    const targetPositive = Math.round(total * overallPosRate);
    const targetNegative = total - targetPositive;

    if (bucket.positive.length === 0 || bucket.negative.length === 0) {
      // Can't resample if one side is empty — keep originals
      result.push(...bucket.positive.map((r) => ({ ...r })));
      result.push(...bucket.negative.map((r) => ({ ...r })));
      continue;
    }

    for (let i = 0; i < targetPositive; i++) {
      const idx = Math.floor(rng() * bucket.positive.length);
      result.push({ ...bucket.positive[idx] });
    }

    for (let i = 0; i < targetNegative; i++) {
      const idx = Math.floor(rng() * bucket.negative.length);
      result.push({ ...bucket.negative[idx] });
    }
  }

  return result;
}

// ---------------------------------------------------------------------------
// Strategy 3: Label Flipping
// ---------------------------------------------------------------------------

export function flipLabels(
  data: Row[],
  protectedAttr: string,
  targetCol: string,
  favorableOutcome?: string
): Row[] {
  // Group indices
  const groupMap = new Map<string, number[]>();
  for (let i = 0; i < data.length; i++) {
    const group = (data[i][protectedAttr] ?? "").trim();
    if (!groupMap.has(group)) groupMap.set(group, []);
    groupMap.get(group)!.push(i);
  }

  const overallPosRate = positiveRate(
    data.map((r) => r[targetCol]),
    favorableOutcome
  );

  const { favValue, unfavValue } = resolveLabels(data, targetCol, favorableOutcome);

  // Clone data
  const result = data.map((r) => ({ ...r }));

  for (const [, indices] of groupMap) {
    const groupTargets = indices.map((i) => result[i][targetCol]);
    const targetCount = Math.round(indices.length * overallPosRate);
    const currentPosCount = groupTargets.filter((v) =>
      isFavorable(v, favorableOutcome)
    ).length;

    const diff = targetCount - currentPosCount;

    if (diff > 0) {
      // Need more positives → flip negatives
      const negIndices = indices.filter(
        (i) => !isFavorable(result[i][targetCol], favorableOutcome)
      );
      const toFlip = Math.min(Math.abs(diff), negIndices.length);
      for (let j = 0; j < toFlip; j++) {
        result[negIndices[j]][targetCol] = favValue;
      }
    } else if (diff < 0) {
      // Need fewer positives → flip positives
      const posIndices = indices.filter((i) =>
        isFavorable(result[i][targetCol], favorableOutcome)
      );
      const toFlip = Math.min(Math.abs(diff), posIndices.length);
      for (let j = 0; j < toFlip; j++) {
        result[posIndices[j]][targetCol] = unfavValue;
      }
    }
  }

  return result;
}

// ---------------------------------------------------------------------------
// CSV Export
// ---------------------------------------------------------------------------

export function generateCSV(data: Row[]): string {
  if (data.length === 0) return "";
  const headers = Object.keys(data[0]);
  const lines = [headers.join(",")];

  for (const row of data) {
    const vals = headers.map((h) => {
      const v = row[h] ?? "";
      if (v.includes(",") || v.includes('"') || v.includes("\n")) {
        return `"${v.replace(/"/g, '""')}"`;
      }
      return v;
    });
    lines.push(vals.join(","));
  }

  return lines.join("\n");
}

// ---------------------------------------------------------------------------
// Debiasing metrics (before/after comparison)
// ---------------------------------------------------------------------------

export interface DebiasMetrics {
  group: string;
  beforeRate: number;
  afterRate: number;
}

export function computeDebiasMetrics(
  originalData: Row[],
  debiasedData: Row[],
  protectedAttr: string,
  targetCol: string,
  favorableOutcome?: string
): {
  beforeScore: number;
  afterScore: number;
  groupMetrics: DebiasMetrics[];
} {
  const calcGroupRates = (data: Row[]): Map<string, number> => {
    const groupMap = new Map<string, string[]>();
    for (const row of data) {
      const group = (row[protectedAttr] ?? "").trim();
      if (!groupMap.has(group)) groupMap.set(group, []);
      groupMap.get(group)!.push(row[targetCol]);
    }
    const rates = new Map<string, number>();
    for (const [group, targets] of groupMap) {
      rates.set(group, positiveRate(targets, favorableOutcome));
    }
    return rates;
  };

  const calcBiasScore = (rates: Map<string, number>): number => {
    const rateValues = Array.from(rates.values());
    if (rateValues.length < 2) return 0;
    const max = Math.max(...rateValues);
    const min = Math.min(...rateValues);

    const spd = max - min;
    const dir = max > 0 ? min / max : 0;

    const spdScore = Math.min(spd / 0.5, 1) * 100;
    const diScore =
      dir <= 1
        ? Math.min((1 - dir) / 0.5, 1) * 100
        : Math.min((dir - 1) / 0.5, 1) * 100;
    const gapScore = Math.min(spd / 0.5, 1) * 100;

    return Math.round(
      Math.max(
        0,
        Math.min(100, spdScore * 0.35 + diScore * 0.35 + gapScore * 0.3)
      )
    );
  };

  const beforeRates = calcGroupRates(originalData);
  const afterRates = calcGroupRates(debiasedData);

  const groups = Array.from(
    new Set([...beforeRates.keys(), ...afterRates.keys()])
  ).sort();

  const groupMetrics = groups.map((group) => ({
    group,
    beforeRate: beforeRates.get(group) ?? 0,
    afterRate: afterRates.get(group) ?? 0,
  }));

  return {
    beforeScore: calcBiasScore(beforeRates),
    afterScore: calcBiasScore(afterRates),
    groupMetrics,
  };
}
