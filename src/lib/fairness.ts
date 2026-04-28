// ============================================================================
// FairLens Core Fairness Analysis Engine
// ============================================================================

export interface BiasAnalysisResult {
  summary: {
    overallBiasScore: number;
    riskLevel: "low" | "medium" | "high" | "critical";
    totalRecords: number;
    protectedAttribute: string;
    targetColumn: string;
    groups: string[];
  };
  metrics: {
    statisticalParity: { value: number; fair: boolean; description: string };
    disparateImpact: { value: number; fair: boolean; description: string };
    equalOpportunity: {
      value: number;
      fair: boolean;
      description: string;
    } | null;
  };
  groupMetrics: Array<{
    group: string;
    count: number;
    percentage: number;
    positiveRate: number;
    negativeRate: number;
  }>;
  intersectionalAnalysis: Array<{
    combination: string;
    count: number;
    positiveRate: number;
    gap: number;
  }> | null;
  featureImportance: Array<{
    feature: string;
    correlation: number;
    biasContribution: "high" | "medium" | "low";
  }>;
  distribution: {
    labels: string[];
    positive: number[];
    negative: number[];
  };
  recommendations: Array<{
    severity: "critical" | "warning" | "info";
    title: string;
    description: string;
    action: string;
  }>;
  counterfactualFairness: {
    available: boolean;
    description: string;
  };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

type Row = Record<string, string>;

/** Determine whether a cell value represents a positive / favorable outcome. */
function isFavorable(value: string, favorableOutcome?: string): boolean {
  if (favorableOutcome !== undefined) {
    return (
      value.trim().toLowerCase() === favorableOutcome.trim().toLowerCase()
    );
  }
  const v = value.trim().toLowerCase();
  return ["yes", "1", "true", "approved", "accepted", "hired"].includes(v);
}

/** Compute the positive-outcome rate for an array of target values. */
function positiveRate(
  values: string[],
  favorableOutcome?: string
): number {
  if (values.length === 0) return 0;
  const positives = values.filter((v) => isFavorable(v, favorableOutcome));
  return positives.length / values.length;
}

/** Point-biserial-style correlation between a numeric array and a binary array. */
function pointBiserialCorrelation(
  numeric: number[],
  binary: number[]
): number {
  const n = numeric.length;
  if (n === 0) return 0;

  const meanAll =
    numeric.reduce((a, b) => a + b, 0) / n;

  const group1: number[] = [];
  const group0: number[] = [];
  for (let i = 0; i < n; i++) {
    if (binary[i] === 1) group1.push(numeric[i]);
    else group0.push(numeric[i]);
  }

  if (group1.length === 0 || group0.length === 0) return 0;

  const mean1 = group1.reduce((a, b) => a + b, 0) / group1.length;
  const mean0 = group0.reduce((a, b) => a + b, 0) / group0.length;

  const variance =
    numeric.reduce((sum, x) => sum + (x - meanAll) ** 2, 0) / n;
  const stdDev = Math.sqrt(variance);
  if (stdDev === 0) return 0;

  const p1 = group1.length / n;
  const p0 = group0.length / n;

  return ((mean1 - mean0) / stdDev) * Math.sqrt(p1 * p0);
}

/** Encode a categorical column as numeric codes (0, 1, 2, ...). */
function encodeColumn(values: string[]): number[] {
  const categories = Array.from(new Set(values));
  const map = new Map(categories.map((c, i) => [c, i]));
  return values.map((v) => map.get(v) ?? 0);
}

/** Determine risk level from overall bias score. */
function riskLevel(
  score: number
): "low" | "medium" | "high" | "critical" {
  if (score >= 75) return "critical";
  if (score >= 50) return "high";
  if (score >= 25) return "medium";
  return "low";
}

// ---------------------------------------------------------------------------
// Main analysis function
// ---------------------------------------------------------------------------

export function analyzeBias(
  data: Row[],
  targetColumn: string,
  protectedAttribute: string,
  favorableOutcome?: string,
  /** Optional second attribute for intersectional analysis */
  secondAttribute?: string,
  /** Optional column that contains the *actual* ground-truth outcome (for equal opportunity) */
  actualOutcomeColumn?: string
): BiasAnalysisResult {
  if (data.length === 0) {
    throw new Error("Dataset is empty.");
  }

  // Validate columns exist
  const sampleRow = data[0];
  if (!(targetColumn in sampleRow)) {
    throw new Error(`Target column "${targetColumn}" not found in data.`);
  }
  if (!(protectedAttribute in sampleRow)) {
    throw new Error(
      `Protected attribute "${protectedAttribute}" not found in data.`
    );
  }

  // ── Group the data by the protected attribute ──────────────────────────
  const groupMap = new Map<string, Row[]>();
  for (const row of data) {
    const key = (row[protectedAttribute] ?? "").trim();
    if (!groupMap.has(key)) groupMap.set(key, []);
    groupMap.get(key)!.push(row);
  }

  const groups = Array.from(groupMap.keys()).sort();

  // ── Per-group metrics ──────────────────────────────────────────────────
  const groupMetrics = groups.map((group) => {
    const rows = groupMap.get(group)!;
    const targets = rows.map((r) => r[targetColumn]);
    const rate = positiveRate(targets, favorableOutcome);
    return {
      group,
      count: rows.length,
      percentage: (rows.length / data.length) * 100,
      positiveRate: rate,
      negativeRate: 1 - rate,
    };
  });

  // Identify privileged group (highest positive rate) and unprivileged (lowest)
  const sortedByRate = [...groupMetrics].sort(
    (a, b) => b.positiveRate - a.positiveRate
  );
  const privileged = sortedByRate[0];
  const unprivileged = sortedByRate[sortedByRate.length - 1];

  // ── Statistical Parity Difference ──────────────────────────────────────
  const spd = unprivileged.positiveRate - privileged.positiveRate;
  const spdFair = Math.abs(spd) <= 0.1; // within +-10%

  // ── Disparate Impact Ratio ─────────────────────────────────────────────
  const dir =
    privileged.positiveRate === 0
      ? 0
      : unprivileged.positiveRate / privileged.positiveRate;
  const dirFair = dir >= 0.8 && dir <= 1.25; // 4/5 rule

  // ── Equal Opportunity Difference ───────────────────────────────────────
  let equalOpportunity: BiasAnalysisResult["metrics"]["equalOpportunity"] =
    null;

  if (actualOutcomeColumn && actualOutcomeColumn in sampleRow) {
    // True positive rate per group: among actually-positive cases, how often
    // does the model / decision predict positive?
    const tprByGroup = new Map<string, number>();

    for (const group of groups) {
      const rows = groupMap.get(group)!;
      const actuallyPositive = rows.filter((r) =>
        isFavorable(r[actualOutcomeColumn], favorableOutcome)
      );
      if (actuallyPositive.length === 0) {
        tprByGroup.set(group, 0);
      } else {
        const tp = actuallyPositive.filter((r) =>
          isFavorable(r[targetColumn], favorableOutcome)
        );
        tprByGroup.set(group, tp.length / actuallyPositive.length);
      }
    }

    const privTPR = tprByGroup.get(privileged.group) ?? 0;
    const unprivTPR = tprByGroup.get(unprivileged.group) ?? 0;
    const eod = unprivTPR - privTPR;

    equalOpportunity = {
      value: parseFloat(eod.toFixed(4)),
      fair: Math.abs(eod) <= 0.1,
      description:
        Math.abs(eod) <= 0.1
          ? `Equal opportunity difference is ${eod.toFixed(4)}, within the acceptable range (-0.1 to 0.1). True positive rates are similar across groups.`
          : `Equal opportunity difference is ${eod.toFixed(4)}, outside the acceptable range. The "${unprivileged.group}" group has a ${eod < 0 ? "lower" : "higher"} true positive rate than "${privileged.group}".`,
    };
  }

  // ── Feature importance (correlation with protected attribute) ──────────
  const protectedBinary = data.map((r) =>
    (r[protectedAttribute] ?? "").trim() === privileged.group ? 1 : 0
  );

  const allColumns = Object.keys(sampleRow).filter(
    (c) => c !== targetColumn && c !== protectedAttribute
  );

  const featureImportance = allColumns
    .map((col) => {
      const values = data.map((r) => r[col] ?? "");
      const isNumeric = values.every(
        (v) => v !== "" && !isNaN(Number(v))
      );

      let numeric: number[];
      if (isNumeric) {
        numeric = values.map(Number);
      } else {
        numeric = encodeColumn(values);
      }

      const corr = pointBiserialCorrelation(numeric, protectedBinary);
      const absCorr = Math.abs(corr);

      return {
        feature: col,
        correlation: parseFloat(corr.toFixed(4)),
        biasContribution: (
          absCorr >= 0.4 ? "high" : absCorr >= 0.2 ? "medium" : "low"
        ) as "high" | "medium" | "low",
      };
    })
    .sort((a, b) => Math.abs(b.correlation) - Math.abs(a.correlation));

  // ── Intersectional analysis ────────────────────────────────────────────
  let intersectionalAnalysis: BiasAnalysisResult["intersectionalAnalysis"] =
    null;

  if (secondAttribute && secondAttribute in sampleRow) {
    const interMap = new Map<string, Row[]>();
    for (const row of data) {
      const key = `${(row[protectedAttribute] ?? "").trim()} & ${(row[secondAttribute] ?? "").trim()}`;
      if (!interMap.has(key)) interMap.set(key, []);
      interMap.get(key)!.push(row);
    }

    // Overall positive rate for gap calculation
    const overallRate = positiveRate(
      data.map((r) => r[targetColumn]),
      favorableOutcome
    );

    intersectionalAnalysis = Array.from(interMap.entries())
      .map(([combination, rows]) => {
        const rate = positiveRate(
          rows.map((r) => r[targetColumn]),
          favorableOutcome
        );
        return {
          combination,
          count: rows.length,
          positiveRate: parseFloat(rate.toFixed(4)),
          gap: parseFloat((rate - overallRate).toFixed(4)),
        };
      })
      .sort((a, b) => a.gap - b.gap);
  } else {
    // Auto-detect: try to find a second categorical column for intersection
    const candidateCols = allColumns.filter((col) => {
      const uniq = new Set(data.map((r) => (r[col] ?? "").trim()));
      return uniq.size >= 2 && uniq.size <= 20;
    });

    if (candidateCols.length > 0) {
      const secondCol = candidateCols[0];
      const interMap = new Map<string, Row[]>();
      for (const row of data) {
        const key = `${(row[protectedAttribute] ?? "").trim()} & ${(row[secondCol] ?? "").trim()}`;
        if (!interMap.has(key)) interMap.set(key, []);
        interMap.get(key)!.push(row);
      }

      const overallRate = positiveRate(
        data.map((r) => r[targetColumn]),
        favorableOutcome
      );

      intersectionalAnalysis = Array.from(interMap.entries())
        .map(([combination, rows]) => {
          const rate = positiveRate(
            rows.map((r) => r[targetColumn]),
            favorableOutcome
          );
          return {
            combination,
            count: rows.length,
            positiveRate: parseFloat(rate.toFixed(4)),
            gap: parseFloat((rate - overallRate).toFixed(4)),
          };
        })
        .sort((a, b) => a.gap - b.gap);
    }
  }

  // ── Distribution for charts ────────────────────────────────────────────
  const distribution = {
    labels: groups,
    positive: groups.map((g) => {
      const rows = groupMap.get(g)!;
      return rows.filter((r) =>
        isFavorable(r[targetColumn], favorableOutcome)
      ).length;
    }),
    negative: groups.map((g) => {
      const rows = groupMap.get(g)!;
      return rows.filter(
        (r) => !isFavorable(r[targetColumn], favorableOutcome)
      ).length;
    }),
  };

  // ── Overall bias score (0-100) ─────────────────────────────────────────
  // Composite of SPD and DI, weighted
  const spdScore = Math.min(Math.abs(spd) / 0.5, 1) * 100; // 0.5 = max expected
  const diScore =
    dir <= 1
      ? Math.min((1 - dir) / 0.5, 1) * 100
      : Math.min((dir - 1) / 0.5, 1) * 100;

  // Max rate gap across all groups
  const maxGap =
    sortedByRate[0].positiveRate -
    sortedByRate[sortedByRate.length - 1].positiveRate;
  const gapScore = Math.min(maxGap / 0.5, 1) * 100;

  const overallBiasScore = Math.round(
    spdScore * 0.35 + diScore * 0.35 + gapScore * 0.3
  );
  const clampedScore = Math.max(0, Math.min(100, overallBiasScore));

  // ── Recommendations ────────────────────────────────────────────────────
  const recommendations: BiasAnalysisResult["recommendations"] = [];

  if (!spdFair) {
    recommendations.push({
      severity: Math.abs(spd) >= 0.3 ? "critical" : "warning",
      title: "Statistical parity violation detected",
      description: `The "${unprivileged.group}" group has a positive outcome rate ${Math.abs(spd * 100).toFixed(1)}% ${spd < 0 ? "lower" : "higher"} than the "${privileged.group}" group. Fair range is within +/-10%.`,
      action:
        "Review the decision criteria to ensure they do not disproportionately exclude or include specific demographic groups. Consider re-weighting or re-sampling the training data.",
    });
  }

  if (!dirFair) {
    recommendations.push({
      severity: dir < 0.6 ? "critical" : "warning",
      title: "Disparate impact below the 4/5 rule threshold",
      description: `The disparate impact ratio is ${dir.toFixed(4)}. Under the EEOC's four-fifths rule, a ratio below 0.8 indicates adverse impact against the "${unprivileged.group}" group.`,
      action:
        "Audit each stage of the pipeline for potential sources of adverse impact. Consider using bias-mitigation techniques such as re-weighting, adversarial debiasing, or calibrated equalized odds.",
    });
  }

  if (equalOpportunity && !equalOpportunity.fair) {
    recommendations.push({
      severity: "warning",
      title: "Unequal true-positive rates across groups",
      description: equalOpportunity.description,
      action:
        "Apply post-processing calibration (e.g., equalized odds) to equalize true positive rates across groups without significantly sacrificing overall accuracy.",
    });
  }

  const highBiasFeatures = featureImportance.filter(
    (f) => f.biasContribution === "high"
  );
  if (highBiasFeatures.length > 0) {
    recommendations.push({
      severity: "warning",
      title: "Features highly correlated with protected attribute",
      description: `The following features are strongly correlated with "${protectedAttribute}": ${highBiasFeatures.map((f) => f.feature).join(", ")}. These may act as proxies for the protected attribute.`,
      action:
        "Consider removing or decorrelating proxy features. Use techniques like feature selection with fairness constraints or adversarial representation learning.",
    });
  }

  if (recommendations.length === 0) {
    recommendations.push({
      severity: "info",
      title: "No major fairness issues detected",
      description: `The analyzed metrics fall within generally accepted fairness thresholds for the "${protectedAttribute}" attribute.`,
      action:
        "Continue monitoring. Fairness metrics can change as data distributions shift over time. Set up regular auditing schedules.",
    });
  }

  // Always add a general best-practice recommendation
  recommendations.push({
    severity: "info",
    title: "Ongoing monitoring recommended",
    description:
      "Bias can emerge or shift over time as underlying data distributions change.",
    action:
      "Establish a recurring bias audit schedule. Track these metrics over time and set up automated alerts for threshold violations.",
  });

  // ── Counterfactual fairness note ────────────────────────────────────────
  const counterfactualFairness = {
    available: groups.length >= 2,
    description: groups.length >= 2
      ? `Counterfactual fairness testing is available for ${groups.length} groups in "${protectedAttribute}". Use the Flip Test to see whether changing only the protected attribute changes individual outcomes.`
      : `Counterfactual fairness requires at least 2 groups. Found ${groups.length} in "${protectedAttribute}".`,
  };

  // ── Assemble result ────────────────────────────────────────────────────
  return {
    summary: {
      overallBiasScore: clampedScore,
      riskLevel: riskLevel(clampedScore),
      totalRecords: data.length,
      protectedAttribute,
      targetColumn,
      groups,
    },
    metrics: {
      statisticalParity: {
        value: parseFloat(spd.toFixed(4)),
        fair: spdFair,
        description: spdFair
          ? `Statistical parity difference is ${spd.toFixed(4)}, within the acceptable range (-0.1 to 0.1). Outcome rates are roughly equal across groups.`
          : `Statistical parity difference is ${spd.toFixed(4)}, outside the acceptable range. The "${unprivileged.group}" group receives positive outcomes at a ${Math.abs(spd * 100).toFixed(1)}% ${spd < 0 ? "lower" : "higher"} rate than "${privileged.group}".`,
      },
      disparateImpact: {
        value: parseFloat(dir.toFixed(4)),
        fair: dirFair,
        description: dirFair
          ? `Disparate impact ratio is ${dir.toFixed(4)}, within the acceptable range (0.8–1.25). The four-fifths rule is satisfied.`
          : `Disparate impact ratio is ${dir.toFixed(4)}, outside the acceptable range. ${dir < 0.8 ? `This violates the EEOC four-fifths rule, indicating adverse impact against the "${unprivileged.group}" group.` : `The "${unprivileged.group}" group receives positive outcomes at a disproportionately higher rate.`}`,
      },
      equalOpportunity,
    },
    groupMetrics,
    intersectionalAnalysis,
    featureImportance,
    distribution,
    recommendations,
    counterfactualFairness,
  };
}
