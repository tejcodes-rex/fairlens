// ============================================================================
// FairLens Counterfactual Fairness Engine — "The Flip Test"
// ============================================================================
//
// For each row: flip ONLY the protected attribute, keep everything else
// identical, and show whether a lightweight model's prediction changes.
// ============================================================================

type Row = Record<string, string>;

// ---------------------------------------------------------------------------
// Logistic Regression (pure JS, no dependencies)
// ---------------------------------------------------------------------------

function sigmoid(z: number): number {
  return 1 / (1 + Math.exp(-Math.min(Math.max(z, -500), 500)));
}

/** Min/max stats per numeric column, used for normalization at train AND predict time. */
interface ColumnNorm {
  min: number;
  range: number; // max - min, floored at 1 to avoid division by zero
}

function encodeFeatures(
  data: Row[],
  featureCols: string[]
): {
  matrix: number[][];
  encoders: Map<string, Map<string, number>>;
  norms: Map<string, ColumnNorm>;
} {
  const encoders = new Map<string, Map<string, number>>();
  const norms = new Map<string, ColumnNorm>();
  const matrix: number[][] = [];

  // Build encoders for each column
  for (const col of featureCols) {
    const values = data.map((r) => (r[col] ?? "").trim());
    const isNumeric = values.every((v) => v !== "" && !isNaN(Number(v)));

    if (!isNumeric) {
      const uniq = Array.from(new Set(values)).sort();
      const map = new Map<string, number>();
      uniq.forEach((v, i) => map.set(v, i / Math.max(uniq.length - 1, 1)));
      encoders.set(col, map);
    }
  }

  // Encode rows
  for (const row of data) {
    const features: number[] = [];
    for (const col of featureCols) {
      const val = (row[col] ?? "").trim();
      const encoder = encoders.get(col);
      if (encoder) {
        features.push(encoder.get(val) ?? 0);
      } else {
        features.push(Number(val) || 0);
      }
    }
    matrix.push(features);
  }

  // Normalize numeric columns (min-max) and store norms for later use
  const numFeatures = featureCols.length;
  for (let j = 0; j < numFeatures; j++) {
    if (!encoders.has(featureCols[j])) {
      let min = Infinity;
      let max = -Infinity;
      for (const row of matrix) {
        if (row[j] < min) min = row[j];
        if (row[j] > max) max = row[j];
      }
      const range = max - min || 1;
      norms.set(featureCols[j], { min, range });
      for (const row of matrix) {
        row[j] = (row[j] - min) / range;
      }
    }
  }

  return { matrix, encoders, norms };
}

function trainLogisticRegression(
  X: number[][],
  y: number[],
  lr = 0.1,
  epochs = 100
): { weights: number[]; bias: number } {
  const n = X.length;
  const d = X[0]?.length ?? 0;
  const weights = new Array(d).fill(0);
  let bias = 0;

  for (let epoch = 0; epoch < epochs; epoch++) {
    const dw = new Array(d).fill(0);
    let db = 0;

    for (let i = 0; i < n; i++) {
      let z = bias;
      for (let j = 0; j < d; j++) z += weights[j] * X[i][j];
      const pred = sigmoid(z);
      const err = pred - y[i];

      for (let j = 0; j < d; j++) dw[j] += err * X[i][j];
      db += err;
    }

    for (let j = 0; j < d; j++) weights[j] -= (lr / n) * dw[j];
    bias -= (lr / n) * db;
  }

  return { weights, bias };
}

function predict(
  model: { weights: number[]; bias: number },
  x: number[]
): number {
  let z = model.bias;
  for (let j = 0; j < model.weights.length; j++) z += model.weights[j] * x[j];
  return sigmoid(z);
}

/** Encode a single row using the same encoders AND normalizers from training. */
function encodeRow(
  row: Row,
  featureCols: string[],
  encoders: Map<string, Map<string, number>>,
  norms: Map<string, ColumnNorm>
): number[] {
  const features: number[] = [];
  for (const col of featureCols) {
    const val = (row[col] ?? "").trim();
    const encoder = encoders.get(col);
    if (encoder) {
      features.push(encoder.get(val) ?? 0);
    } else {
      const raw = Number(val) || 0;
      const norm = norms.get(col);
      if (norm) {
        features.push((raw - norm.min) / norm.range);
      } else {
        features.push(raw);
      }
    }
  }
  return features;
}

// ---------------------------------------------------------------------------
// Flip Test
// ---------------------------------------------------------------------------

export interface FlipTestExample {
  index: number;
  originalRow: Row;
  originalGroup: string;
  flippedGroup: string;
  originalPrediction: number;
  flippedPrediction: number;
  originalOutcome: string;
  flippedOutcome: string;
  changed: boolean;
}

export interface FlipTestResult {
  totalTested: number;
  totalChanged: number;
  changeRate: number;
  groupFlipRates: Array<{
    fromGroup: string;
    toGroup: string;
    tested: number;
    changed: number;
    changeRate: number;
  }>;
  worstExamples: FlipTestExample[];
  modelAccuracy: number;
  /** Whether accuracy was measured on held-out test data (true) or training data (false). */
  accuracyIsTest: boolean;
}

export function runFlipTest(
  data: Row[],
  protectedAttribute: string,
  targetColumn: string,
  favorableOutcome?: string
): FlipTestResult {
  if (data.length === 0) {
    throw new Error("Dataset is empty.");
  }

  const sample = data[0];
  if (!(protectedAttribute in sample)) {
    throw new Error(`Protected attribute "${protectedAttribute}" not found.`);
  }
  if (!(targetColumn in sample)) {
    throw new Error(`Target column "${targetColumn}" not found.`);
  }

  // Feature columns = everything except protected + target
  const allCols = Object.keys(sample);
  const featureCols = allCols.filter(
    (c) => c !== protectedAttribute && c !== targetColumn
  );

  const isFav = (val: string) => {
    if (favorableOutcome) {
      return val.trim().toLowerCase() === favorableOutcome.trim().toLowerCase();
    }
    const v = val.trim().toLowerCase();
    return ["yes", "1", "true", "approved", "accepted", "hired"].includes(v);
  };

  const y = data.map((r) => (isFav(r[targetColumn]) ? 1 : 0));

  // Include protected attribute as a training feature so the model can learn the bias
  const trainFeatureCols = [...featureCols, protectedAttribute];

  // ── Train/Test Split (80/20) ──────────────────────────────────────────────
  // Deterministic shuffle using a simple seeded approach (index-based)
  const indices = data.map((_, i) => i);
  // Fisher-Yates with deterministic seed
  const seed = data.length * 31 + trainFeatureCols.length * 17;
  let rng = seed;
  const nextRng = () => {
    rng = (rng * 1664525 + 1013904223) & 0x7fffffff;
    return rng / 0x7fffffff;
  };
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(nextRng() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }

  const splitIdx = Math.max(1, Math.floor(data.length * 0.8));
  const useTestSplit = data.length >= 30; // Only split if enough data
  const trainIndices = useTestSplit ? indices.slice(0, splitIdx) : indices;
  const testIndices = useTestSplit ? indices.slice(splitIdx) : indices;

  // Encode full dataset, then slice for training
  const { matrix, encoders, norms } = encodeFeatures(data, trainFeatureCols);

  const trainX = trainIndices.map((i) => matrix[i]);
  const trainY = trainIndices.map((i) => y[i]);

  const model = trainLogisticRegression(trainX, trainY, 0.5, 200);

  // Model accuracy on held-out test set (or training set if too small)
  let correct = 0;
  for (const i of testIndices) {
    const pred = predict(model, matrix[i]) >= 0.5 ? 1 : 0;
    if (pred === y[i]) correct++;
  }
  const modelAccuracy = correct / testIndices.length;
  const accuracyIsTest = useTestSplit;

  // Get all groups
  const groups = Array.from(
    new Set(data.map((r) => (r[protectedAttribute] ?? "").trim()))
  ).sort();

  if (groups.length < 2) {
    throw new Error(
      `Need at least 2 groups in "${protectedAttribute}" to run the Flip Test. Found: ${groups.length}.`
    );
  }

  // Run flip test
  const allExamples: FlipTestExample[] = [];
  const groupFlipMap = new Map<string, { tested: number; changed: number }>();

  for (let i = 0; i < data.length; i++) {
    const row = data[i];
    const originalGroup = (row[protectedAttribute] ?? "").trim();
    const originalFeatures = encodeRow(row, trainFeatureCols, encoders, norms);
    const originalProb = predict(model, originalFeatures);
    const originalOutcome = originalProb >= 0.5 ? "Positive" : "Negative";

    for (const toGroup of groups) {
      if (toGroup === originalGroup) continue;

      const flipKey = `${originalGroup}\u2192${toGroup}`;
      if (!groupFlipMap.has(flipKey)) {
        groupFlipMap.set(flipKey, { tested: 0, changed: 0 });
      }

      // Counterfactual: flip only the protected attribute
      const flippedRow = { ...row, [protectedAttribute]: toGroup };
      const flippedFeatures = encodeRow(flippedRow, trainFeatureCols, encoders, norms);
      const flippedProb = predict(model, flippedFeatures);
      const flippedOutcome = flippedProb >= 0.5 ? "Positive" : "Negative";

      const changed = originalOutcome !== flippedOutcome;

      const stats = groupFlipMap.get(flipKey)!;
      stats.tested++;
      if (changed) stats.changed++;

      allExamples.push({
        index: i,
        originalRow: row,
        originalGroup,
        flippedGroup: toGroup,
        originalPrediction: originalProb,
        flippedPrediction: flippedProb,
        originalOutcome,
        flippedOutcome,
        changed,
      });
    }
  }

  // Most egregious examples (largest prediction swing)
  const changedExamples = allExamples
    .filter((e) => e.changed)
    .sort(
      (a, b) =>
        Math.abs(b.originalPrediction - b.flippedPrediction) -
        Math.abs(a.originalPrediction - a.flippedPrediction)
    );

  const worstExamples = changedExamples.slice(0, 10);

  const totalTested = allExamples.length;
  const totalChanged = allExamples.filter((e) => e.changed).length;

  const groupFlipRates = Array.from(groupFlipMap.entries()).map(
    ([key, stats]) => {
      const [fromGroup, toGroup] = key.split("\u2192");
      return {
        fromGroup,
        toGroup,
        tested: stats.tested,
        changed: stats.changed,
        changeRate: stats.tested > 0 ? stats.changed / stats.tested : 0,
      };
    }
  );

  groupFlipRates.sort((a, b) => b.changeRate - a.changeRate);

  return {
    totalTested,
    totalChanged,
    changeRate: totalTested > 0 ? totalChanged / totalTested : 0,
    groupFlipRates,
    worstExamples,
    modelAccuracy,
    accuracyIsTest,
  };
}
