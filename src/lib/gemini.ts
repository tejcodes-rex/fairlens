import { GoogleGenerativeAI } from "@google/generative-ai";
import { BiasAnalysisResult } from "./fairness";
import type { FlipTestResult } from "./counterfactual";

function getApiKey(): string {
  // 1. Check localStorage (user-configured in Settings)
  if (typeof window !== "undefined") {
    const stored = localStorage.getItem("fairlens_gemini_key");
    if (stored && stored.trim()) return stored.trim();
  }
  // 2. Fall back to environment variable
  return process.env.NEXT_PUBLIC_GEMINI_API_KEY || "";
}

const MODEL_FALLBACK_CHAIN = [
  "gemini-2.0-flash",
  "gemini-2.0-flash-lite",
  "gemini-1.5-flash",
];

async function generateWithFallback(prompt: string): Promise<string | null> {
  const key = getApiKey();
  if (!key) return null;

  const genAI = new GoogleGenerativeAI(key);

  for (const modelName of MODEL_FALLBACK_CHAIN) {
    try {
      const model = genAI.getGenerativeModel({ model: modelName });
      const result = await model.generateContent(prompt);
      return result.response.text();
    } catch (error: unknown) {
      const is429 = error instanceof Error && error.message.includes("429");
      if (is429) {
        // Try next model in chain
        continue;
      }
      // Non-rate-limit error, don't retry
      console.error(`Gemini API error (${modelName}):`, error);
      return null;
    }
  }

  // All models exhausted
  return null;
}

// ---------------------------------------------------------------------------
// Fallback messages when the API key is not configured
// ---------------------------------------------------------------------------

function fallbackExplanation(analysis: BiasAnalysisResult): string {
  const { summary, metrics } = analysis;
  const lines: string[] = [];

  lines.push(`## Bias Analysis Summary\n`);
  lines.push(
    `The dataset contains **${summary.totalRecords}** records analyzed across the **"${summary.protectedAttribute}"** attribute (groups: ${summary.groups.join(", ")}) with **"${summary.targetColumn}"** as the outcome.\n`
  );
  lines.push(
    `**Overall bias score: ${summary.overallBiasScore}/100 (${summary.riskLevel} risk)**\n`
  );

  lines.push(`### Key Metrics\n`);
  lines.push(
    `- **Statistical Parity Difference:** ${metrics.statisticalParity.value} — ${metrics.statisticalParity.fair ? "FAIR" : "UNFAIR"}`
  );
  lines.push(
    `- **Disparate Impact Ratio:** ${metrics.disparateImpact.value} — ${metrics.disparateImpact.fair ? "FAIR" : "UNFAIR"}`
  );
  if (metrics.equalOpportunity) {
    lines.push(
      `- **Equal Opportunity Difference:** ${metrics.equalOpportunity.value} — ${metrics.equalOpportunity.fair ? "FAIR" : "UNFAIR"}`
    );
  }

  lines.push(`\n### Group Breakdown\n`);
  for (const g of analysis.groupMetrics) {
    lines.push(
      `- **${g.group}**: ${g.count} records (${g.percentage.toFixed(1)}%), positive rate ${(g.positiveRate * 100).toFixed(1)}%`
    );
  }

  lines.push(`\n### Recommendations\n`);
  for (const r of analysis.recommendations) {
    lines.push(`- **[${r.severity.toUpperCase()}] ${r.title}**: ${r.description} *Action: ${r.action}*`);
  }

  lines.push(
    `\n> *Connect a Gemini API key in Settings for richer, plain-English explanations.*`
  );

  return lines.join("\n");
}

function fallbackDebiasing(analysis: BiasAnalysisResult): string {
  const lines: string[] = [];
  lines.push(`## Debiasing Suggestions\n`);

  for (const rec of analysis.recommendations) {
    lines.push(`### ${rec.title}\n`);
    lines.push(`${rec.description}\n`);
    lines.push(`**Suggested action:** ${rec.action}\n`);
  }

  const highBias = analysis.featureImportance.filter(
    (f) => f.biasContribution === "high"
  );
  if (highBias.length > 0) {
    lines.push(`### Proxy Feature Warning\n`);
    lines.push(
      `The following features are highly correlated with the protected attribute and may serve as proxies: **${highBias.map((f) => f.feature).join(", ")}**. Consider removing or transforming them.\n`
    );
  }

  lines.push(
    `\n> *Connect a Gemini API key for more detailed, context-aware debiasing strategies.*`
  );

  return lines.join("\n");
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Generate a plain-English explanation of bias findings.
 * Designed to be understandable by non-technical users such as HR managers
 * or loan officers.
 */
export async function generateBiasExplanation(
  analysis: BiasAnalysisResult
): Promise<string> {
  const prompt = `You are an AI fairness expert writing for a non-technical audience (HR managers, loan officers, healthcare administrators). Given the following bias analysis results in JSON, produce a clear, empathetic, and actionable plain-English explanation. Structure it with these sections:

1. **What We Found** — summarize the key findings in simple language.
2. **Why It Matters** — explain the real-world impact on affected groups.
3. **Who Is Affected** — identify specific groups and the magnitude of disparity.
4. **What To Do Next** — concrete steps to investigate and mitigate bias.

Use markdown formatting. Avoid jargon; when you must use a technical term, define it in parentheses. Be balanced — acknowledge uncertainty where appropriate.

Analysis results:
${JSON.stringify(analysis, null, 2)}`;

  const result = await generateWithFallback(prompt);
  return result ?? fallbackExplanation(analysis);
}

/**
 * Generate specific, actionable debiasing recommendations tailored to the
 * dataset and findings.
 */
export async function generateDebiasingSuggestions(
  analysis: BiasAnalysisResult
): Promise<string> {
  const prompt = `You are an AI fairness and machine learning expert. Given the following bias analysis results, generate specific and actionable debiasing strategies. For each recommendation:

1. Explain **what** to change and **why**.
2. Describe the **technique** (e.g., re-weighting, re-sampling, adversarial debiasing, calibrated equalized odds, feature removal).
3. Discuss **trade-offs** (accuracy vs. fairness).
4. Provide a **priority** level (critical / high / medium / low).

Also suggest data-collection improvements and process changes beyond the model itself. Use markdown formatting.

Analysis results:
${JSON.stringify(analysis, null, 2)}`;

  const result = await generateWithFallback(prompt);
  return result ?? fallbackDebiasing(analysis);
}

/**
 * Generate a plain-English explanation of the Flip Test results.
 * Highlights the most shocking individual examples for maximum demo impact.
 */
export async function generateFlipTestExplanation(
  flipResult: FlipTestResult,
  protectedAttribute: string
): Promise<string> {
  const prompt = `You are an AI fairness expert. A "Flip Test" was run on a dataset: for each record, ONLY the protected attribute ("${protectedAttribute}") was changed while keeping everything else identical, and a model's prediction was compared.

Results:
- ${flipResult.totalTested} counterfactual pairs tested
- ${flipResult.totalChanged} decisions CHANGED (${(flipResult.changeRate * 100).toFixed(1)}% flip rate)
- Model accuracy: ${(flipResult.modelAccuracy * 100).toFixed(1)}%
- Group flip rates: ${JSON.stringify(flipResult.groupFlipRates)}
- Worst examples (most egregious flips): ${JSON.stringify(flipResult.worstExamples.slice(0, 3))}

Write a compelling, clear explanation for a non-technical audience (2-3 paragraphs). Structure:
1. **What the Flip Test Reveals** — explain in simple terms what happened. Use concrete language like "Same income, same credit score, same everything — only the ${protectedAttribute} changed."
2. **The Numbers** — highlight the flip rate and worst transitions.
3. **What This Means** — explain real-world implications. Be direct and impactful.

Use markdown. Keep it under 250 words. Be visceral — this is meant to make the audience gasp.`;

  const result = await generateWithFallback(prompt);
  return result ?? fallbackFlipTest(flipResult, protectedAttribute);
}

function fallbackFlipTest(
  flipResult: FlipTestResult,
  protectedAttribute: string
): string {
  const lines: string[] = [];
  lines.push(`## Flip Test Results\n`);
  lines.push(
    `We tested **${flipResult.totalTested.toLocaleString()}** counterfactual pairs by changing only the **"${protectedAttribute}"** attribute while keeping everything else identical.\n`
  );
  lines.push(
    `**${flipResult.totalChanged.toLocaleString()} decisions changed** — a **${(flipResult.changeRate * 100).toFixed(1)}%** flip rate. This means that in ${(flipResult.changeRate * 100).toFixed(1)}% of cases, the outcome depends on ${protectedAttribute} alone.\n`
  );

  if (flipResult.groupFlipRates.length > 0) {
    lines.push(`### Highest Flip Rates\n`);
    for (const g of flipResult.groupFlipRates.slice(0, 3)) {
      lines.push(
        `- **${g.fromGroup} \u2192 ${g.toGroup}**: ${(g.changeRate * 100).toFixed(1)}% of decisions flipped (${g.changed}/${g.tested})`
      );
    }
  }

  lines.push(
    `\nModel accuracy: ${(flipResult.modelAccuracy * 100).toFixed(1)}%`
  );
  return lines.join("\n");
}

/**
 * Generate Gemini-powered explanation of debiasing strategy pros/cons.
 */
export async function generateStrategyExplanation(
  strategy: "reweight" | "resample" | "flip",
  analysis: BiasAnalysisResult
): Promise<string> {
  const strategyNames = {
    reweight: "Reweighting (assigning sample weights)",
    resample: "Resampling (over/undersampling groups)",
    flip: "Label Flipping (changing minimum labels for fairness)",
  };

  const prompt = `You are an AI fairness expert. A user has bias analysis results and is about to apply the "${strategyNames[strategy]}" debiasing strategy.

Analysis context:
- Bias score: ${analysis.summary.overallBiasScore}/100 (${analysis.summary.riskLevel})
- Protected attribute: ${analysis.summary.protectedAttribute}
- Groups: ${analysis.summary.groups.join(", ")}
- Group rates: ${JSON.stringify(analysis.groupMetrics.map((g) => ({ group: g.group, rate: (g.positiveRate * 100).toFixed(1) + "%" })))}

Write a concise explanation (3-4 bullet points) covering:
1. **How it works** — one sentence
2. **Best for** — when to use this strategy
3. **Trade-off** — what you lose
4. **Caution** — one key thing to watch out for

Use markdown bullet points. Keep it under 100 words. Be practical and honest.`;

  const result = await generateWithFallback(prompt);
  return result ?? fallbackStrategyExplanation(strategy);
}

function fallbackStrategyExplanation(
  strategy: "reweight" | "resample" | "flip"
): string {
  const explanations = {
    reweight:
      "- **How it works:** Assigns a weight to each row so that every group has equal expected positive outcome probability.\n- **Best for:** When you want to keep the original data intact and your downstream model supports sample weights.\n- **Trade-off:** Doesn't change the data itself — only works if your pipeline respects weights.\n- **Caution:** Extreme weights can cause instability in model training.",
    resample:
      "- **How it works:** Duplicates underrepresented positive examples and reduces overrepresented ones to equalize outcome rates across groups.\n- **Best for:** When you need a concrete, balanced dataset for any model.\n- **Trade-off:** Changes dataset size and may introduce duplicate rows.\n- **Caution:** Oversampling can lead to overfitting on minority examples.",
    flip:
      "- **How it works:** Finds the minimum number of labels to change so every group has the same positive outcome rate.\n- **Best for:** When you want the smallest possible change to achieve fairness.\n- **Trade-off:** Changes actual outcome labels, which may not reflect ground truth.\n- **Caution:** Only corrects label bias — doesn't fix feature-level disparities.",
  };
  return explanations[strategy];
}

/**
 * Allow users to ask free-form questions about their analysis results.
 * The analysis context is provided so the model can give specific answers.
 */
export async function chatWithAnalysis(
  analysis: BiasAnalysisResult,
  userQuestion: string
): Promise<string> {
  const prompt = `You are a helpful AI fairness assistant. A user has uploaded a dataset and received the following bias analysis. They are now asking a follow-up question. Answer clearly and specifically, referencing the actual numbers from the analysis. If the question is outside the scope of the analysis, say so politely.

Analysis results:
${JSON.stringify(analysis, null, 2)}

User question: ${userQuestion}`;

  const result = await generateWithFallback(prompt);
  return result ?? fallbackChat(analysis, userQuestion);
}

function fallbackChat(analysis: BiasAnalysisResult, question: string): string {
  const q = question.toLowerCase();
  const { summary, metrics, groupMetrics } = analysis;

  if (q.includes("bias") || q.includes("score") || q.includes("fair")) {
    return `The overall bias score is **${summary.overallBiasScore}/100** (${summary.riskLevel} risk). Statistical Parity Difference is ${metrics.statisticalParity.value} (${metrics.statisticalParity.fair ? "fair" : "unfair"}) and Disparate Impact Ratio is ${metrics.disparateImpact.value} (${metrics.disparateImpact.fair ? "fair" : "unfair"}).`;
  }

  if (q.includes("group") || q.includes("rate") || q.includes("who")) {
    const lines = groupMetrics.map(
      (g) => `- **${g.group}**: ${g.count} records (${g.percentage.toFixed(1)}%), positive rate ${(g.positiveRate * 100).toFixed(1)}%`
    );
    return `Here are the group breakdowns:\n\n${lines.join("\n")}`;
  }

  if (q.includes("recommend") || q.includes("fix") || q.includes("what should")) {
    const recs = analysis.recommendations.map(
      (r) => `- **[${r.severity.toUpperCase()}] ${r.title}**: ${r.action}`
    );
    return `Here are the recommendations:\n\n${recs.join("\n")}`;
  }

  return `Based on the analysis of ${summary.totalRecords} records across the "${summary.protectedAttribute}" attribute:\n\n- **Bias Score:** ${summary.overallBiasScore}/100 (${summary.riskLevel} risk)\n- **Statistical Parity:** ${metrics.statisticalParity.value} (${metrics.statisticalParity.fair ? "fair" : "unfair"})\n- **Disparate Impact:** ${metrics.disparateImpact.value} (${metrics.disparateImpact.fair ? "fair" : "unfair"})\n\nGroups analyzed: ${summary.groups.join(", ")}. Try asking about specific groups, recommendations, or fairness metrics for more details.`;
}
