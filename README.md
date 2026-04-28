# FairLens — See Through the Bias

**AI Fairness Auditing Platform** | Google Solution Challenge 2026

FairLens is a browser-based platform that helps non-technical users detect, understand, and fix bias in datasets and AI model predictions — without writing a single line of code.

## Problem

AI systems making life-changing decisions (hiring, lending, healthcare) often discriminate against protected groups. Most bias detection tools require ML expertise. Organizations need accessible tools to audit fairness before harm occurs.

## Solution

FairLens provides a complete **Measure → Flag → Fix** pipeline:

### Measure
- **Statistical Parity Difference** — outcome rate gap across groups
- **Disparate Impact Ratio** — EEOC four-fifths rule compliance
- **Equal Opportunity** — true positive rate parity
- **Feature Proxy Detection** — finds variables that smuggle bias back in
- **Intersectional Analysis** — cross-group bias (e.g., Black Women vs White Men)

### Flag — The Flip Test
Counterfactual fairness engine that asks: *"What if we changed nothing except the protected attribute?"*
- Trains a lightweight logistic regression on your data
- Flips only the protected attribute for every record
- Shows side-by-side: same person, different outcome
- 80/20 train/test split for honest accuracy reporting

### Inspect Models — Model Audit Mode
Upload a CSV with a model's predictions alongside ground truth:
- Runs all fairness metrics on model predictions
- Computes Equal Opportunity using actual outcomes as ground truth
- No model files needed — just predictions and actuals

### Fix — Automated Debiasing
Three strategies with downloadable corrected datasets:
- **Resampling** — balances group outcome rates via over/undersampling
- **Reweighting** — adds sample weights for fair training
- **Label Flipping** — flips minimum labels to equalize rates (with ethical warning)
- Before/after bias score comparison
- Verify by re-analyzing debiased data

### Explain — Gemini AI Integration
- Plain-English bias explanations
- Personalized debiasing recommendations
- Flip Test narrative generation
- Strategy pros/cons guide
- Interactive Q&A chat about results

## Tech Stack

- **Frontend:** Next.js 16, React 19, TypeScript, Tailwind CSS 4
- **AI:** Google Gemini 2.0 Flash via `@google/generative-ai`
- **Visualization:** Recharts, Framer Motion
- **UI Components:** Radix UI primitives
- **Analysis:** Pure TypeScript — no Python, no sklearn, no external ML libraries

## Getting Started

```bash
# Install dependencies
npm install

# Set up Gemini API key (optional — app works without it)
cp .env.local.example .env.local
# Edit .env.local and add your key from https://aistudio.google.com/apikey

# Run development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

## Project Structure

```
src/
├── app/                    # Next.js App Router pages
│   ├── page.tsx           # Landing page
│   └── dashboard/         # Main application
│       ├── analyze/       # 3-step analysis wizard
│       ├── demo/          # Demo dataset selector
│       └── learn/         # Educational content
├── components/
│   ├── landing/           # Landing page sections
│   ├── dashboard/         # Dashboard layout & sidebar
│   └── ui/               # Reusable UI components (Radix-based)
└── lib/
    ├── fairness.ts        # Core bias analysis engine
    ├── counterfactual.ts  # Flip Test — counterfactual fairness
    ├── debiasing.ts       # 3 debiasing strategies
    ├── gemini.ts          # Gemini AI integration (5 modes)
    └── sample-data.ts     # 3 demo datasets
```

## Google Technologies Used

- **Google Gemini 2.0 Flash** — AI-powered explanations, recommendations, and interactive Q&A across 5 integration points

## License

MIT
