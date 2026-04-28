"use client";

import React, { Suspense, useState, useCallback, useRef, useEffect, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import Papa from "papaparse";
import {
  Upload,
  Database,
  ArrowRight,
  ArrowLeft,
  Play,
  Download,
  CheckCircle2,
  AlertTriangle,
  Info,
  Loader2,
  Send,
  Sparkles,
  X,
  Repeat2,
  Wrench,
  Scale,
  Shuffle,
  RotateCcw,
  Eye,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { analyzeBias, type BiasAnalysisResult } from "@/lib/fairness";
import {
  generateBiasExplanation,
  generateDebiasingSuggestions,
  generateFlipTestExplanation,
  generateStrategyExplanation,
  chatWithAnalysis,
} from "@/lib/gemini";
import { SAMPLE_DATASETS } from "@/lib/sample-data";
import { runFlipTest, type FlipTestResult } from "@/lib/counterfactual";
import {
  reweight,
  resample,
  flipLabels,
  generateCSV,
  computeDebiasMetrics,
  type DebiasMetrics,
} from "@/lib/debiasing";

// ── Constants ────────────────────────────────────────────────────────────────

const COMMON_PROTECTED = [
  "gender",
  "sex",
  "race",
  "ethnicity",
  "age",
  "age_group",
  "religion",
  "disability",
  "insurance_type",
  "nationality",
];
const COMMON_TARGET = [
  "hired",
  "approved",
  "accepted",
  "received_care",
  "outcome",
  "result",
  "decision",
  "label",
  "target",
  "class",
];
const COMMON_PREDICTION = [
  "prediction",
  "predicted",
  "model_prediction",
  "pred",
  "y_pred",
  "score",
  "model_output",
  "predicted_outcome",
];
const CHART_COLORS = [
  "#818cf8",
  "#a78bfa",
  "#22d3ee",
  "#34d399",
  "#fbbf24",
  "#fb923c",
  "#f87171",
  "#e879f9",
];

type Row = Record<string, string>;

// ── Helpers ──────────────────────────────────────────────────────────────────

function scoreColor(score: number) {
  if (score <= 25) return { ring: "text-emerald-400", bg: "bg-emerald-500/20", label: "Low Bias" };
  if (score <= 50) return { ring: "text-amber-400", bg: "bg-amber-500/20", label: "Medium Bias" };
  if (score <= 75) return { ring: "text-orange-400", bg: "bg-orange-500/20", label: "High Bias" };
  return { ring: "text-red-400", bg: "bg-red-500/20", label: "Critical Bias" };
}

function riskBadgeVariant(level: string): "success" | "warning" | "destructive" | "default" {
  switch (level) {
    case "low": return "success";
    case "medium": return "warning";
    case "high": return "destructive";
    case "critical": return "destructive";
    default: return "default";
  }
}

function severityBadgeVariant(s: string): "destructive" | "warning" | "default" {
  switch (s) {
    case "critical": return "destructive";
    case "warning": return "warning";
    default: return "default";
  }
}

// ── Main Component ───────────────────────────────────────────────────────────

export default function AnalyzePage() {
  return (
    <Suspense fallback={<div className="flex items-center justify-center py-20"><div className="w-8 h-8 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin" /></div>}>
      <AnalyzePageInner />
    </Suspense>
  );
}

function AnalyzePageInner() {
  const searchParams = useSearchParams();

  // Step management: 1=upload, 2=configure, 3=results
  const [step, setStep] = useState(1);

  // Data state
  const [fileName, setFileName] = useState("");
  const [rawData, setRawData] = useState<Row[]>([]);
  const [columns, setColumns] = useState<string[]>([]);

  // Config state
  const [protectedAttr, setProtectedAttr] = useState("");
  const [targetCol, setTargetCol] = useState("");
  const [favorableOutcome, setFavorableOutcome] = useState("");
  const [secondAttr, setSecondAttr] = useState("");
  // Model Audit: optional column containing model predictions
  const [modelPredictionCol, setModelPredictionCol] = useState("");

  // Analysis state
  const [analysisResult, setAnalysisResult] = useState<BiasAnalysisResult | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisProgress, setAnalysisProgress] = useState(0);

  // AI state
  const [explanation, setExplanation] = useState("");
  const [explanationLoading, setExplanationLoading] = useState(false);
  const [suggestions, setSuggestions] = useState("");
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);
  const [chatMessages, setChatMessages] = useState<Array<{ role: "user" | "ai"; text: string }>>([]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);

  // Flip Test state
  const [flipTestResult, setFlipTestResult] = useState<FlipTestResult | null>(null);
  const [flipTestLoading, setFlipTestLoading] = useState(false);
  const [flipTestError, setFlipTestError] = useState("");
  const [flipTestExplanation, setFlipTestExplanation] = useState("");
  const [flipTestExplanationLoading, setFlipTestExplanationLoading] = useState(false);

  // Debiasing state
  const [debiasStrategy, setDebiasStrategy] = useState<"reweight" | "resample" | "flip">("resample");
  const [debiasedData, setDebiasedData] = useState<Row[] | null>(null);
  const [debiasMetrics, setDebiasMetrics] = useState<{
    beforeScore: number;
    afterScore: number;
    groupMetrics: DebiasMetrics[];
  } | null>(null);
  const [debiasing, setDebiasing] = useState(false);
  const [debiasError, setDebiasError] = useState("");
  const [strategyExplanation, setStrategyExplanation] = useState("");
  const [strategyExplanationLoading, setStrategyExplanationLoading] = useState(false);

  // Demo dialog
  const [demoOpen, setDemoOpen] = useState(false);

  // File input ref
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Unique values for target column
  const targetValues = useMemo(() => {
    if (!targetCol || rawData.length === 0) return [];
    return Array.from(new Set(rawData.map((r) => r[targetCol]?.trim()).filter(Boolean)));
  }, [rawData, targetCol]);

  // Auto-detect columns on data load
  useEffect(() => {
    if (columns.length === 0) return;
    const lower = columns.map((c) => c.toLowerCase());

    if (!protectedAttr) {
      const found = COMMON_PROTECTED.find((p) => lower.includes(p));
      if (found) setProtectedAttr(columns[lower.indexOf(found)]);
    }
    if (!targetCol) {
      const found = COMMON_TARGET.find((t) => lower.includes(t));
      if (found) setTargetCol(columns[lower.indexOf(found)]);
    }
    if (!modelPredictionCol) {
      const found = COMMON_PREDICTION.find((p) => lower.includes(p));
      if (found) setModelPredictionCol(columns[lower.indexOf(found)]);
    }
  }, [columns, protectedAttr, targetCol, modelPredictionCol]);

  // Auto-select favorable outcome
  useEffect(() => {
    if (targetValues.length > 0 && !favorableOutcome) {
      const preferred = ["yes", "1", "true", "approved", "accepted", "hired"];
      const match = targetValues.find((v) => preferred.includes(v.toLowerCase()));
      if (match) setFavorableOutcome(match);
    }
  }, [targetValues, favorableOutcome]);

  // Handle demo from URL params
  useEffect(() => {
    const demo = searchParams.get("demo");
    if (demo && demo in SAMPLE_DATASETS) {
      loadDemo(demo as keyof typeof SAMPLE_DATASETS);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  // ── Data loading ────────────────────────────────────────────────────────

  const handleFileUpload = useCallback(
    (file: File) => {
      if (file.size > 10 * 1024 * 1024) {
        alert("File too large. Maximum size is 10MB.");
        return;
      }
      setFileName(file.name);
      Papa.parse(file, {
        header: true,
        skipEmptyLines: true,
        complete: (results) => {
          const data = results.data as Row[];
          if (data.length === 0) {
            alert("No data found in CSV.");
            return;
          }
          setRawData(data);
          setColumns(Object.keys(data[0]));
          setProtectedAttr("");
          setTargetCol("");
          setFavorableOutcome("");
          setSecondAttr("");
          setModelPredictionCol("");
          setStep(2);
        },
        error: () => {
          alert("Failed to parse CSV file.");
        },
      });
    },
    []
  );

  const loadDemo = useCallback(
    (key: keyof typeof SAMPLE_DATASETS) => {
      const ds = SAMPLE_DATASETS[key];
      const data = ds.getData() as unknown as Row[];
      setRawData(data);
      setColumns(Object.keys(data[0]));
      setFileName(`${ds.name} (Demo)`);
      setProtectedAttr(ds.protectedAttribute);
      setTargetCol(ds.targetColumn);
      setFavorableOutcome("");
      setSecondAttr("");
      setModelPredictionCol("");
      setDemoOpen(false);
      setStep(2);
    },
    []
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      const file = e.dataTransfer.files?.[0];
      if (file && file.name.endsWith(".csv")) {
        handleFileUpload(file);
      }
    },
    [handleFileUpload]
  );

  // ── Run analysis ───────────────────────────────────────────────────────

  const runAnalysis = useCallback(async () => {
    if (!protectedAttr || !targetCol) return;
    setAnalyzing(true);
    setAnalysisProgress(0);

    // Simulate progress
    const interval = setInterval(() => {
      setAnalysisProgress((p) => Math.min(p + Math.random() * 15, 85));
    }, 200);

    // Run analysis (synchronous but we wrap for UX)
    await new Promise((resolve) => setTimeout(resolve, 600));

    try {
      // In Model Audit mode, analyze the model's predictions as the target
      // and pass the actual outcome column for Equal Opportunity calculation
      const predCol = modelPredictionCol && modelPredictionCol !== "__none__" ? modelPredictionCol : "";
      const effectiveTarget = predCol || targetCol;
      const actualOutcome = predCol ? targetCol : undefined;

      const result = analyzeBias(
        rawData,
        effectiveTarget,
        protectedAttr,
        favorableOutcome || undefined,
        secondAttr && secondAttr !== "__none__" ? secondAttr : undefined,
        actualOutcome
      );
      setAnalysisResult(result);
      setAnalysisProgress(100);

      clearInterval(interval);

      setTimeout(() => {
        setAnalyzing(false);
        setStep(3);
        // Reset AI state
        setExplanation("");
        setSuggestions("");
        setChatMessages([]);
        // Reset Flip Test & Debiasing
        setFlipTestResult(null);
        setFlipTestError("");
        setFlipTestExplanation("");
        setDebiasedData(null);
        setDebiasMetrics(null);
        setDebiasError("");
        setStrategyExplanation("");
      }, 400);
    } catch (err: unknown) {
      clearInterval(interval);
      setAnalyzing(false);
      const msg = err instanceof Error ? err.message : "Analysis failed";
      alert(msg);
    }
  }, [rawData, protectedAttr, targetCol, favorableOutcome, secondAttr, modelPredictionCol]);

  // ── AI actions ──────────────────────────────────────────────────────────

  const loadExplanation = useCallback(async () => {
    if (!analysisResult || explanationLoading) return;
    setExplanationLoading(true);
    try {
      const text = await generateBiasExplanation(analysisResult);
      setExplanation(text);
    } catch {
      setExplanation("Failed to generate explanation. Please try again.");
    }
    setExplanationLoading(false);
  }, [analysisResult, explanationLoading]);

  const loadSuggestions = useCallback(async () => {
    if (!analysisResult || suggestionsLoading) return;
    setSuggestionsLoading(true);
    try {
      const text = await generateDebiasingSuggestions(analysisResult);
      setSuggestions(text);
    } catch {
      setSuggestions("Failed to generate suggestions. Please try again.");
    }
    setSuggestionsLoading(false);
  }, [analysisResult, suggestionsLoading]);

  const sendChat = useCallback(async () => {
    if (!analysisResult || !chatInput.trim() || chatLoading) return;
    const question = chatInput.trim();
    setChatInput("");
    setChatMessages((prev) => [...prev, { role: "user", text: question }]);
    setChatLoading(true);
    try {
      const reply = await chatWithAnalysis(analysisResult, question);
      setChatMessages((prev) => [...prev, { role: "ai", text: reply }]);
    } catch {
      setChatMessages((prev) => [
        ...prev,
        { role: "ai", text: "Sorry, something went wrong. Please try again." },
      ]);
    }
    setChatLoading(false);
  }, [analysisResult, chatInput, chatLoading]);

  // ── Flip Test ──────────────────────────────────────────────────────────

  const runFlipTestAnalysis = useCallback(async () => {
    if (!rawData.length || !protectedAttr || !targetCol || flipTestLoading) return;
    setFlipTestLoading(true);
    setFlipTestError("");
    setFlipTestExplanation("");

    await new Promise((resolve) => setTimeout(resolve, 50));

    try {
      const predCol = modelPredictionCol && modelPredictionCol !== "__none__" ? modelPredictionCol : "";
      const effectiveTarget = predCol || targetCol;
      const result = runFlipTest(
        rawData,
        protectedAttr,
        effectiveTarget,
        favorableOutcome || undefined
      );
      setFlipTestResult(result);

      // Auto-generate Gemini explanation
      setFlipTestExplanationLoading(true);
      generateFlipTestExplanation(result, protectedAttr)
        .then((text) => setFlipTestExplanation(text))
        .catch(() => {})
        .finally(() => setFlipTestExplanationLoading(false));
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Flip test failed. Please check your data and try again.";
      setFlipTestError(msg);
    }
    setFlipTestLoading(false);
  }, [rawData, protectedAttr, targetCol, favorableOutcome, flipTestLoading, modelPredictionCol]);

  // ── Debiasing ─────────────────────────────────────────────────────────

  const runDebiasing = useCallback(async () => {
    if (!rawData.length || !protectedAttr || !targetCol || debiasing) return;
    setDebiasing(true);
    setDebiasError("");

    await new Promise((resolve) => setTimeout(resolve, 50));

    try {
      const predCol = modelPredictionCol && modelPredictionCol !== "__none__" ? modelPredictionCol : "";
      const effectiveTarget = predCol || targetCol;
      let result: Row[];

      switch (debiasStrategy) {
        case "reweight":
          result = reweight(rawData, protectedAttr, effectiveTarget, favorableOutcome || undefined);
          break;
        case "resample":
          result = resample(rawData, protectedAttr, effectiveTarget, favorableOutcome || undefined);
          break;
        case "flip":
          result = flipLabels(rawData, protectedAttr, effectiveTarget, favorableOutcome || undefined);
          break;
        default:
          result = resample(rawData, protectedAttr, effectiveTarget, favorableOutcome || undefined);
      }

      setDebiasedData(result);

      const metrics = computeDebiasMetrics(
        rawData,
        result,
        protectedAttr,
        effectiveTarget,
        favorableOutcome || undefined
      );
      setDebiasMetrics(metrics);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Debiasing failed. Please check your data and try again.";
      setDebiasError(msg);
    }
    setDebiasing(false);
  }, [rawData, protectedAttr, targetCol, favorableOutcome, debiasStrategy, debiasing, modelPredictionCol]);

  const loadStrategyExplanation = useCallback(async () => {
    if (!analysisResult || strategyExplanationLoading) return;
    setStrategyExplanationLoading(true);
    try {
      const text = await generateStrategyExplanation(debiasStrategy, analysisResult);
      setStrategyExplanation(text);
    } catch {
      setStrategyExplanation("");
    }
    setStrategyExplanationLoading(false);
  }, [analysisResult, debiasStrategy, strategyExplanationLoading]);

  const downloadDebiasedCSV = useCallback(() => {
    if (!debiasedData) return;
    const csv = generateCSV(debiasedData);
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `fairlens-debiased-${debiasStrategy}-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }, [debiasedData, debiasStrategy]);

  // ── Export ──────────────────────────────────────────────────────────────

  const exportJSON = useCallback(() => {
    if (!analysisResult) return;
    const blob = new Blob([JSON.stringify(analysisResult, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `fairlens-report-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [analysisResult]);

  // ── Render ─────────────────────────────────────────────────────────────

  return (
    <div className="max-w-6xl mx-auto">
      {/* Step indicator */}
      <div className="flex items-center gap-3 mb-8">
        {[
          { n: 1, label: "Upload" },
          { n: 2, label: "Configure" },
          { n: 3, label: "Results" },
        ].map((s, i) => (
          <React.Fragment key={s.n}>
            {i > 0 && <div className="flex-1 h-px bg-white/10" />}
            <button
              onClick={() => {
                if (s.n < step) setStep(s.n);
              }}
              disabled={s.n > step}
              className={cn(
                "flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all cursor-pointer",
                s.n === step
                  ? "bg-indigo-500/20 text-indigo-300 border border-indigo-400/20"
                  : s.n < step
                  ? "bg-white/5 text-white/70 hover:bg-white/10"
                  : "bg-white/5 text-white/30 cursor-not-allowed"
              )}
            >
              <span
                className={cn(
                  "flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold",
                  s.n === step
                    ? "bg-indigo-500 text-white"
                    : s.n < step
                    ? "bg-emerald-500 text-white"
                    : "bg-white/10 text-white/30"
                )}
              >
                {s.n < step ? <CheckCircle2 className="w-4 h-4" /> : s.n}
              </span>
              <span className="hidden sm:inline">{s.label}</span>
            </button>
          </React.Fragment>
        ))}
      </div>

      <AnimatePresence mode="wait">
        {/* ── STEP 1: Upload ──────────────────────────────────────────── */}
        {step === 1 && (
          <motion.div
            key="step-1"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
            transition={{ duration: 0.3 }}
            className="space-y-6"
          >
            {/* Drop zone */}
            <div
              onDrop={handleDrop}
              onDragOver={(e) => e.preventDefault()}
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-white/15 rounded-2xl p-12 text-center hover:border-indigo-400/40 hover:bg-white/[0.02] transition-all duration-300 cursor-pointer group"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFileUpload(file);
                }}
              />
              <div className="flex items-center justify-center w-16 h-16 mx-auto mb-4 rounded-2xl bg-indigo-500/10 group-hover:bg-indigo-500/20 transition-colors">
                <Upload className="w-8 h-8 text-indigo-400" />
              </div>
              <p className="text-lg font-medium text-white">
                Drop your CSV file here
              </p>
              <p className="text-sm text-white/40 mt-1">
                or click to browse
              </p>
              <p className="text-xs text-white/25 mt-3">
                Maximum file size: 10MB
              </p>
            </div>

            {/* Or demo */}
            <div className="flex items-center gap-4">
              <div className="flex-1 h-px bg-white/10" />
              <span className="text-sm text-white/30">OR</span>
              <div className="flex-1 h-px bg-white/10" />
            </div>

            <div className="text-center">
              <Button
                variant="secondary"
                size="lg"
                onClick={() => setDemoOpen(true)}
              >
                <Database className="w-5 h-5 mr-2" />
                Choose a demo dataset
              </Button>
            </div>

            {/* Demo dialog */}
            <Dialog open={demoOpen} onOpenChange={setDemoOpen}>
              <DialogContent className="max-w-2xl">
                <DialogHeader>
                  <DialogTitle>Demo Datasets</DialogTitle>
                  <DialogDescription>
                    Choose a pre-built dataset to explore FairLens capabilities.
                  </DialogDescription>
                </DialogHeader>
                <div className="grid gap-3 mt-4">
                  {(
                    Object.entries(SAMPLE_DATASETS) as [
                      keyof typeof SAMPLE_DATASETS,
                      (typeof SAMPLE_DATASETS)[keyof typeof SAMPLE_DATASETS]
                    ][]
                  ).map(([key, ds]) => (
                    <Card
                      key={key}
                      className="cursor-pointer hover:border-white/20 transition-all"
                      onClick={() => loadDemo(key)}
                    >
                      <CardContent className="p-4 flex items-center justify-between">
                        <div>
                          <p className="font-semibold text-white">
                            {ds.name}
                          </p>
                          <p className="text-sm text-white/50 mt-1">
                            {ds.description}
                          </p>
                          <div className="flex gap-2 mt-2">
                            <Badge variant="secondary">200 rows</Badge>
                            <Badge variant="secondary">
                              Target: {ds.targetColumn}
                            </Badge>
                          </div>
                        </div>
                        <ArrowRight className="w-5 h-5 text-white/30 shrink-0" />
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </DialogContent>
            </Dialog>
          </motion.div>
        )}

        {/* ── STEP 2: Configure ───────────────────────────────────────── */}
        {step === 2 && (
          <motion.div
            key="step-2"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
            transition={{ duration: 0.3 }}
            className="space-y-6"
          >
            {/* File info */}
            <Card>
              <CardContent className="p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                  <div>
                    <p className="text-sm font-medium text-white">
                      {fileName}
                    </p>
                    <p className="text-xs text-white/40">
                      {rawData.length} rows, {columns.length} columns
                    </p>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setStep(1);
                    setRawData([]);
                    setColumns([]);
                    setFileName("");
                    setProtectedAttr("");
                    setTargetCol("");
                    setFavorableOutcome("");
                    setModelPredictionCol("");
                  }}
                >
                  <X className="w-4 h-4 mr-1" />
                  Change
                </Button>
              </CardContent>
            </Card>

            {/* Preview table */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Data Preview</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-white/10">
                        {columns.map((col) => (
                          <th
                            key={col}
                            className="text-left px-3 py-2 text-white/60 font-medium whitespace-nowrap"
                          >
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {rawData.slice(0, 5).map((row, i) => (
                        <tr
                          key={i}
                          className="border-b border-white/5 hover:bg-white/[0.02]"
                        >
                          {columns.map((col) => (
                            <td
                              key={col}
                              className="px-3 py-2 text-white/80 whitespace-nowrap"
                            >
                              {row[col]}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="flex gap-2 flex-wrap mt-4">
                  {columns.map((col) => (
                    <Badge key={col} variant="secondary">
                      {col}
                    </Badge>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Configuration */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Analysis Configuration</CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                {/* Protected Attribute */}
                <div className="space-y-2">
                  <label className="text-sm font-medium text-white/70">
                    Protected Attribute *
                  </label>
                  <Select value={protectedAttr} onValueChange={setProtectedAttr}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select protected attribute..." />
                    </SelectTrigger>
                    <SelectContent>
                      {columns.map((col) => (
                        <SelectItem key={col} value={col}>
                          {col}
                          {COMMON_PROTECTED.includes(col.toLowerCase()) && (
                            <span className="ml-2 text-xs text-indigo-400">
                              (suggested)
                            </span>
                          )}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-white/30">
                    The demographic attribute to test for bias (e.g., gender,
                    race)
                  </p>
                </div>

                {/* Target Column */}
                <div className="space-y-2">
                  <label className="text-sm font-medium text-white/70">
                    Target / Outcome Column *
                  </label>
                  <Select value={targetCol} onValueChange={(v) => { setTargetCol(v); setFavorableOutcome(""); }}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select target column..." />
                    </SelectTrigger>
                    <SelectContent>
                      {columns.map((col) => (
                        <SelectItem key={col} value={col}>
                          {col}
                          {COMMON_TARGET.includes(col.toLowerCase()) && (
                            <span className="ml-2 text-xs text-indigo-400">
                              (suggested)
                            </span>
                          )}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-white/30">
                    The column containing the decision or outcome
                  </p>
                </div>

                {/* Favorable Outcome */}
                {targetValues.length > 0 && (
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-white/70">
                      Favorable Outcome Value *
                    </label>
                    <Select
                      value={favorableOutcome}
                      onValueChange={setFavorableOutcome}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select favorable outcome..." />
                      </SelectTrigger>
                      <SelectContent>
                        {targetValues.map((val) => (
                          <SelectItem key={val} value={val}>
                            {val}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-white/30">
                      The value that represents a positive outcome
                    </p>
                  </div>
                )}

                {/* Optional: Model Prediction Column (Model Audit Mode) */}
                <div className="space-y-2">
                  <label className="text-sm font-medium text-white/70 flex items-center gap-2">
                    <Eye className="w-4 h-4 text-violet-400" />
                    Model Prediction Column (optional — enables Model Audit)
                  </label>
                  <Select value={modelPredictionCol} onValueChange={setModelPredictionCol}>
                    <SelectTrigger>
                      <SelectValue placeholder="None — analyze dataset only" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">None — analyze dataset only</SelectItem>
                      {columns
                        .filter((c) => c !== protectedAttr && c !== targetCol)
                        .map((col) => (
                          <SelectItem key={col} value={col}>
                            {col}
                            {["prediction", "predicted", "model_prediction", "pred", "y_pred", "score"].includes(col.toLowerCase()) && (
                              <span className="ml-2 text-xs text-violet-400">
                                (suggested)
                              </span>
                            )}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-white/30">
                    If your CSV includes a model&apos;s predictions alongside actual outcomes, select the prediction column to audit the model for fairness. The target column above becomes the ground truth.
                  </p>
                  {modelPredictionCol && modelPredictionCol !== "__none__" && (
                    <div className="rounded-lg border border-violet-400/20 bg-violet-500/10 p-3 flex items-start gap-2">
                      <Eye className="w-4 h-4 text-violet-400 shrink-0 mt-0.5" />
                      <div className="text-xs text-violet-300">
                        <strong>Model Audit Mode active.</strong> Analysis will measure fairness of the model&apos;s predictions (<span className="text-white">{modelPredictionCol}</span>) using <span className="text-white">{targetCol}</span> as ground truth for Equal Opportunity.
                      </div>
                    </div>
                  )}
                </div>

                {/* Optional: Second Attribute */}
                <div className="space-y-2">
                  <label className="text-sm font-medium text-white/70">
                    Second Attribute (optional, for intersectional analysis)
                  </label>
                  <Select value={secondAttr} onValueChange={setSecondAttr}>
                    <SelectTrigger>
                      <SelectValue placeholder="None" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">None</SelectItem>
                      {columns
                        .filter((c) => c !== protectedAttr && c !== targetCol)
                        .map((col) => (
                          <SelectItem key={col} value={col}>
                            {col}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>

            {/* Action buttons */}
            <div className="flex items-center justify-between">
              <Button variant="ghost" onClick={() => setStep(1)}>
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back
              </Button>
              <Button
                variant="gradient"
                size="lg"
                disabled={!protectedAttr || !targetCol || !favorableOutcome || analyzing}
                onClick={runAnalysis}
              >
                {analyzing ? (
                  <>
                    <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                    Analyzing...
                  </>
                ) : (
                  <>
                    <Play className="w-5 h-5 mr-2" />
                    Run Analysis
                  </>
                )}
              </Button>
            </div>

            {/* Progress bar */}
            {analyzing && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
              >
                <Card>
                  <CardContent className="p-6 space-y-3">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-white/70">Analyzing dataset...</span>
                      <span className="text-white/50">
                        {Math.round(analysisProgress)}%
                      </span>
                    </div>
                    <Progress value={analysisProgress} />
                  </CardContent>
                </Card>
              </motion.div>
            )}
          </motion.div>
        )}

        {/* ── STEP 3: Results ─────────────────────────────────────────── */}
        {step === 3 && analysisResult && (
          <motion.div
            key="step-3"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
            transition={{ duration: 0.3 }}
            className="space-y-6"
          >
            {/* Top row: back + export */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Button variant="ghost" onClick={() => setStep(2)}>
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Reconfigure
                </Button>
                {modelPredictionCol && modelPredictionCol !== "__none__" && (
                  <Badge variant="default" className="bg-violet-500/20 text-violet-300 border-violet-400/30">
                    <Eye className="w-3 h-3 mr-1" />
                    Model Audit Mode
                  </Badge>
                )}
              </div>
              <Button variant="secondary" onClick={exportJSON}>
                <Download className="w-4 h-4 mr-2" />
                Export JSON
              </Button>
            </div>

            {/* ── Bias Score Gauge ─────────────────────────────────────── */}
            <BiasGauge
              score={analysisResult.summary.overallBiasScore}
              riskLevel={analysisResult.summary.riskLevel}
              totalRecords={analysisResult.summary.totalRecords}
              protectedAttribute={analysisResult.summary.protectedAttribute}
              targetColumn={analysisResult.summary.targetColumn}
            />

            {/* ── Metrics Cards ───────────────────────────────────────── */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <MetricCard
                title="Statistical Parity"
                metric={analysisResult.metrics.statisticalParity}
              />
              <MetricCard
                title="Disparate Impact"
                metric={analysisResult.metrics.disparateImpact}
              />
              <MetricCard
                title="Equal Opportunity"
                metric={
                  analysisResult.metrics.equalOpportunity ?? {
                    value: 0,
                    fair: true,
                    description: "Not applicable — no ground-truth column available.",
                  }
                }
                na={!analysisResult.metrics.equalOpportunity}
              />
            </div>

            {/* ── Tabs ────────────────────────────────────────────────── */}
            <Tabs defaultValue="groups" className="space-y-4">
              <TabsList className="flex flex-wrap gap-1">
                <TabsTrigger value="groups">Group Breakdown</TabsTrigger>
                <TabsTrigger value="distribution">Distribution</TabsTrigger>
                <TabsTrigger value="explanation" onClick={() => { if (!explanation && !explanationLoading) loadExplanation(); }}>
                  AI Explanation
                </TabsTrigger>
                <TabsTrigger value="features">Features</TabsTrigger>
                <TabsTrigger value="recommendations">Recommendations</TabsTrigger>
                {analysisResult.intersectionalAnalysis && (
                  <TabsTrigger value="intersectional">
                    Intersectional
                  </TabsTrigger>
                )}
                <TabsTrigger value="fliptest" onClick={() => { if (!flipTestResult && !flipTestLoading) runFlipTestAnalysis(); }}>
                  <Repeat2 className="w-4 h-4 mr-1" />
                  Flip Test
                </TabsTrigger>
                <TabsTrigger value="fixit">
                  <Wrench className="w-4 h-4 mr-1" />
                  Fix It
                </TabsTrigger>
              </TabsList>

              {/* Tab: Group Breakdown */}
              <TabsContent value="groups">
                <Card>
                  <CardContent className="p-6 space-y-6">
                    <div className="h-72">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={analysisResult.groupMetrics}>
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                          <XAxis
                            dataKey="group"
                            stroke="rgba(255,255,255,0.3)"
                            tick={{ fill: "rgba(255,255,255,0.6)", fontSize: 12 }}
                          />
                          <YAxis
                            stroke="rgba(255,255,255,0.3)"
                            tick={{ fill: "rgba(255,255,255,0.6)", fontSize: 12 }}
                            tickFormatter={(v: number) => `${(v * 100).toFixed(0)}%`}
                          />
                          <RechartsTooltip
                            contentStyle={{
                              backgroundColor: "rgba(15,15,30,0.95)",
                              border: "1px solid rgba(255,255,255,0.1)",
                              borderRadius: "12px",
                              color: "#fff",
                            }}
                            formatter={(value) => [
                              `${(Number(value) * 100).toFixed(1)}%`,
                              "Positive Rate",
                            ]}
                          />
                          <Bar
                            dataKey="positiveRate"
                            radius={[6, 6, 0, 0]}
                            fill="#818cf8"
                          >
                            {analysisResult.groupMetrics.map((_, i) => {
                              const avg =
                                analysisResult.groupMetrics.reduce(
                                  (s, g) => s + g.positiveRate,
                                  0
                                ) / analysisResult.groupMetrics.length;
                              const g = analysisResult.groupMetrics[i];
                              return (
                                <Cell
                                  key={i}
                                  fill={
                                    g.positiveRate >= avg
                                      ? "#34d399"
                                      : "#f87171"
                                  }
                                />
                              );
                            })}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>

                    {/* Table */}
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-white/10 text-left">
                            <th className="px-3 py-2 text-white/60 font-medium">Group</th>
                            <th className="px-3 py-2 text-white/60 font-medium">Count</th>
                            <th className="px-3 py-2 text-white/60 font-medium">%</th>
                            <th className="px-3 py-2 text-white/60 font-medium">Positive Rate</th>
                            <th className="px-3 py-2 text-white/60 font-medium">Negative Rate</th>
                          </tr>
                        </thead>
                        <tbody>
                          {analysisResult.groupMetrics.map((g) => (
                            <tr
                              key={g.group}
                              className="border-b border-white/5 hover:bg-white/[0.02]"
                            >
                              <td className="px-3 py-2 text-white font-medium">
                                {g.group}
                              </td>
                              <td className="px-3 py-2 text-white/70">
                                {g.count}
                              </td>
                              <td className="px-3 py-2 text-white/70">
                                {g.percentage.toFixed(1)}%
                              </td>
                              <td className="px-3 py-2">
                                <span className="text-emerald-400">
                                  {(g.positiveRate * 100).toFixed(1)}%
                                </span>
                              </td>
                              <td className="px-3 py-2">
                                <span className="text-red-400">
                                  {(g.negativeRate * 100).toFixed(1)}%
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* Tab: Distribution */}
              <TabsContent value="distribution">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">
                        Positive / Negative Distribution
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="h-72">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={analysisResult.distribution.labels.map(
                              (label, i) => ({
                                group: label,
                                Positive: analysisResult.distribution.positive[i],
                                Negative: analysisResult.distribution.negative[i],
                              })
                            )}
                          >
                            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                            <XAxis
                              dataKey="group"
                              stroke="rgba(255,255,255,0.3)"
                              tick={{ fill: "rgba(255,255,255,0.6)", fontSize: 12 }}
                            />
                            <YAxis
                              stroke="rgba(255,255,255,0.3)"
                              tick={{ fill: "rgba(255,255,255,0.6)", fontSize: 12 }}
                            />
                            <RechartsTooltip
                              contentStyle={{
                                backgroundColor: "rgba(15,15,30,0.95)",
                                border: "1px solid rgba(255,255,255,0.1)",
                                borderRadius: "12px",
                                color: "#fff",
                              }}
                            />
                            <Legend
                              wrapperStyle={{ color: "rgba(255,255,255,0.6)" }}
                            />
                            <Bar
                              dataKey="Positive"
                              stackId="a"
                              fill="#34d399"
                              radius={[0, 0, 0, 0]}
                            />
                            <Bar
                              dataKey="Negative"
                              stackId="a"
                              fill="#f87171"
                              radius={[6, 6, 0, 0]}
                            />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">
                        Group Representation
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="h-72">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={analysisResult.groupMetrics.map((g) => ({
                                name: g.group,
                                value: g.count,
                              }))}
                              cx="50%"
                              cy="50%"
                              innerRadius={60}
                              outerRadius={100}
                              paddingAngle={3}
                              dataKey="value"
                            >
                              {analysisResult.groupMetrics.map((_, i) => (
                                <Cell
                                  key={i}
                                  fill={CHART_COLORS[i % CHART_COLORS.length]}
                                />
                              ))}
                            </Pie>
                            <RechartsTooltip
                              contentStyle={{
                                backgroundColor: "rgba(15,15,30,0.95)",
                                border: "1px solid rgba(255,255,255,0.1)",
                                borderRadius: "12px",
                                color: "#fff",
                              }}
                            />
                            <Legend
                              wrapperStyle={{ color: "rgba(255,255,255,0.6)" }}
                            />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </TabsContent>

              {/* Tab: Feature Importance */}
              <TabsContent value="features">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">
                      Feature Correlation with Protected Attribute
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <p className="text-sm text-white/50">
                      Features highly correlated with <span className="text-cyan-400 font-medium">{protectedAttr}</span> may act as proxies, allowing bias to persist even if the protected attribute is removed.
                    </p>

                    {/* Chart */}
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={analysisResult.featureImportance.slice(0, 10)}
                          layout="vertical"
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                          <XAxis
                            type="number"
                            stroke="rgba(255,255,255,0.3)"
                            tick={{ fill: "rgba(255,255,255,0.6)", fontSize: 12 }}
                            domain={[-1, 1]}
                          />
                          <YAxis
                            type="category"
                            dataKey="feature"
                            stroke="rgba(255,255,255,0.3)"
                            tick={{ fill: "rgba(255,255,255,0.6)", fontSize: 11 }}
                            width={120}
                          />
                          <RechartsTooltip
                            contentStyle={{
                              backgroundColor: "rgba(15,15,30,0.95)",
                              border: "1px solid rgba(255,255,255,0.1)",
                              borderRadius: "12px",
                              color: "#fff",
                            }}
                            formatter={(value) => [Number(value).toFixed(4), "Correlation"]}
                          />
                          <Bar dataKey="correlation" radius={[0, 6, 6, 0]}>
                            {analysisResult.featureImportance.slice(0, 10).map((f, i) => (
                              <Cell
                                key={i}
                                fill={
                                  f.biasContribution === "high"
                                    ? "#f87171"
                                    : f.biasContribution === "medium"
                                    ? "#fbbf24"
                                    : "#34d399"
                                }
                              />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>

                    {/* Table */}
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b border-white/10 text-left">
                            <th className="px-3 py-2 text-white/60 font-medium">Feature</th>
                            <th className="px-3 py-2 text-white/60 font-medium">Correlation</th>
                            <th className="px-3 py-2 text-white/60 font-medium">Bias Risk</th>
                          </tr>
                        </thead>
                        <tbody>
                          {analysisResult.featureImportance.map((f) => (
                            <tr key={f.feature} className="border-b border-white/5 hover:bg-white/[0.02]">
                              <td className="px-3 py-2 text-white font-medium">{f.feature}</td>
                              <td className="px-3 py-2 text-white/70">{f.correlation.toFixed(4)}</td>
                              <td className="px-3 py-2">
                                <Badge
                                  variant={
                                    f.biasContribution === "high"
                                      ? "destructive"
                                      : f.biasContribution === "medium"
                                      ? "warning"
                                      : "success"
                                  }
                                >
                                  {f.biasContribution}
                                </Badge>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* Tab: AI Explanation */}
              <TabsContent value="explanation">
                <Card>
                  <CardContent className="p-6 space-y-6">
                    {explanationLoading ? (
                      <div className="flex flex-col items-center py-12">
                        <Loader2 className="w-8 h-8 text-indigo-400 animate-spin mb-4" />
                        <p className="text-white/50 text-sm">
                          Generating AI explanation...
                        </p>
                      </div>
                    ) : explanation ? (
                      <div className="prose prose-invert prose-sm max-w-none text-white/80 [&_h2]:text-white [&_h3]:text-white/90 [&_strong]:text-white [&_li]:text-white/70">
                        <div
                          dangerouslySetInnerHTML={{
                            __html: renderMarkdown(explanation),
                          }}
                        />
                      </div>
                    ) : (
                      <div className="text-center py-12">
                        <Sparkles className="w-8 h-8 text-indigo-400 mx-auto mb-4" />
                        <p className="text-white/50 text-sm mb-4">
                          Get an AI-powered explanation of your analysis results
                        </p>
                        <Button variant="secondary" onClick={loadExplanation}>
                          Generate Explanation
                        </Button>
                      </div>
                    )}

                    {/* Chat */}
                    {explanation && (
                      <div className="border-t border-white/10 pt-6 space-y-4">
                        <p className="text-sm font-medium text-white/70">
                          Ask a follow-up question
                        </p>
                        {chatMessages.length > 0 && (
                          <div className="space-y-3 max-h-60 overflow-y-auto">
                            {chatMessages.map((msg, i) => (
                              <div
                                key={i}
                                className={cn(
                                  "p-3 rounded-xl text-sm",
                                  msg.role === "user"
                                    ? "bg-indigo-500/10 text-white ml-8"
                                    : "bg-white/5 text-white/80 mr-8"
                                )}
                              >
                                <div
                                  dangerouslySetInnerHTML={{
                                    __html: renderMarkdown(msg.text),
                                  }}
                                />
                              </div>
                            ))}
                            {chatLoading && (
                              <div className="flex items-center gap-2 text-white/40 text-sm p-3">
                                <Loader2 className="w-4 h-4 animate-spin" />
                                Thinking...
                              </div>
                            )}
                          </div>
                        )}
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={chatInput}
                            onChange={(e) => setChatInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") sendChat();
                            }}
                            placeholder="Ask about the analysis..."
                            className="flex-1 h-10 px-4 rounded-xl bg-white/5 border border-white/10 text-white text-sm placeholder:text-white/30 focus:outline-none focus:ring-2 focus:ring-cyan-400/50"
                          />
                          <Button
                            variant="default"
                            size="icon"
                            onClick={sendChat}
                            disabled={chatLoading || !chatInput.trim()}
                          >
                            <Send className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              {/* Tab: Recommendations */}
              <TabsContent value="recommendations">
                <div className="space-y-4">
                  {!suggestions && !suggestionsLoading && (
                    <div className="text-center mb-4">
                      <Button variant="secondary" onClick={loadSuggestions}>
                        <Sparkles className="w-4 h-4 mr-2" />
                        Get AI-Powered Suggestions
                      </Button>
                    </div>
                  )}

                  {analysisResult.recommendations.map((rec, i) => (
                    <Card key={i}>
                      <CardContent className="p-5">
                        <div className="flex items-start gap-4">
                          <div
                            className={cn(
                              "flex items-center justify-center w-10 h-10 rounded-xl shrink-0",
                              rec.severity === "critical"
                                ? "bg-red-500/20"
                                : rec.severity === "warning"
                                ? "bg-amber-500/20"
                                : "bg-indigo-500/20"
                            )}
                          >
                            {rec.severity === "critical" ? (
                              <AlertTriangle className="w-5 h-5 text-red-400" />
                            ) : rec.severity === "warning" ? (
                              <AlertTriangle className="w-5 h-5 text-amber-400" />
                            ) : (
                              <Info className="w-5 h-5 text-indigo-400" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <h4 className="font-semibold text-white text-sm">
                                {rec.title}
                              </h4>
                              <Badge variant={severityBadgeVariant(rec.severity)}>
                                {rec.severity}
                              </Badge>
                            </div>
                            <p className="text-sm text-white/60 mb-2">
                              {rec.description}
                            </p>
                            <p className="text-xs text-white/40">
                              <span className="text-white/60 font-medium">
                                Action:
                              </span>{" "}
                              {rec.action}
                            </p>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}

                  {suggestionsLoading && (
                    <Card>
                      <CardContent className="p-6 flex flex-col items-center">
                        <Loader2 className="w-6 h-6 text-indigo-400 animate-spin mb-3" />
                        <p className="text-sm text-white/50">
                          Generating AI suggestions...
                        </p>
                      </CardContent>
                    </Card>
                  )}

                  {suggestions && (
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-base flex items-center gap-2">
                          <Sparkles className="w-4 h-4 text-indigo-400" />
                          AI-Powered Debiasing Suggestions
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="prose prose-invert prose-sm max-w-none text-white/80 [&_h2]:text-white [&_h3]:text-white/90 [&_strong]:text-white [&_li]:text-white/70">
                          <div
                            dangerouslySetInnerHTML={{
                              __html: renderMarkdown(suggestions),
                            }}
                          />
                        </div>
                      </CardContent>
                    </Card>
                  )}
                </div>
              </TabsContent>

              {/* Tab: Flip Test — Counterfactual Fairness */}
              <TabsContent value="fliptest">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base flex items-center gap-2">
                      <Repeat2 className="w-5 h-5 text-cyan-400" />
                      The Flip Test — Counterfactual Fairness
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    {flipTestLoading ? (
                      <div className="flex flex-col items-center py-12">
                        <Loader2 className="w-8 h-8 text-cyan-400 animate-spin mb-4" />
                        <p className="text-white/50 text-sm">
                          Training model &amp; running counterfactual analysis...
                        </p>
                      </div>
                    ) : flipTestError ? (
                      <div className="text-center py-12">
                        <AlertTriangle className="w-8 h-8 text-red-400 mx-auto mb-4" />
                        <p className="text-red-400 text-sm mb-4">{flipTestError}</p>
                        <Button variant="secondary" onClick={() => { setFlipTestError(""); runFlipTestAnalysis(); }}>
                          Try Again
                        </Button>
                      </div>
                    ) : flipTestResult ? (
                      <>
                        {/* Summary stats */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                          <div className="rounded-xl border border-white/10 bg-white/5 p-4 text-center">
                            <p className="text-xs text-white/40 mb-1">Decisions Tested</p>
                            <p className="text-2xl font-bold text-white">{flipTestResult.totalTested.toLocaleString()}</p>
                          </div>
                          <div className="rounded-xl border border-red-400/20 bg-red-500/10 p-4 text-center">
                            <p className="text-xs text-white/40 mb-1">Outcomes Changed</p>
                            <p className="text-2xl font-bold text-red-400">{flipTestResult.totalChanged.toLocaleString()}</p>
                          </div>
                          <div className="rounded-xl border border-amber-400/20 bg-amber-500/10 p-4 text-center">
                            <p className="text-xs text-white/40 mb-1">Flip Rate</p>
                            <p className="text-2xl font-bold text-amber-400">{(flipTestResult.changeRate * 100).toFixed(1)}%</p>
                          </div>
                        </div>

                        <p className="text-sm text-white/50">
                          Model accuracy on {flipTestResult.accuracyIsTest ? "held-out test" : "training"} data: <span className="text-white font-medium">{(flipTestResult.modelAccuracy * 100).toFixed(1)}%</span>.
                          When only the <span className="text-cyan-400 font-medium">{protectedAttr}</span> was changed, <span className="text-red-400 font-medium">{(flipTestResult.changeRate * 100).toFixed(1)}%</span> of decisions flipped.
                        </p>

                        {/* AI Explanation */}
                        {flipTestExplanationLoading ? (
                          <div className="flex items-center gap-2 text-white/40 text-sm p-3">
                            <Loader2 className="w-4 h-4 animate-spin" />
                            Generating AI analysis...
                          </div>
                        ) : flipTestExplanation ? (
                          <div className="rounded-xl border border-cyan-400/20 bg-cyan-500/5 p-4">
                            <div className="flex items-center gap-2 mb-2">
                              <Sparkles className="w-4 h-4 text-cyan-400" />
                              <span className="text-xs font-medium text-cyan-400">AI Analysis</span>
                            </div>
                            <div className="prose prose-invert prose-sm max-w-none text-white/80 [&_h2]:text-white [&_h3]:text-white/90 [&_strong]:text-white [&_li]:text-white/70">
                              <div dangerouslySetInnerHTML={{ __html: renderMarkdown(flipTestExplanation) }} />
                            </div>
                          </div>
                        ) : null}

                        {/* Group flip rates */}
                        {flipTestResult.groupFlipRates.length > 0 && (
                          <div>
                            <h4 className="text-sm font-medium text-white/70 mb-3">Flip Rates by Group Transition</h4>
                            <div className="h-56">
                              <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={flipTestResult.groupFlipRates}>
                                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                                  <XAxis
                                    dataKey={(d: { fromGroup: string; toGroup: string }) => `${d.fromGroup} \u2192 ${d.toGroup}`}
                                    stroke="rgba(255,255,255,0.3)"
                                    tick={{ fill: "rgba(255,255,255,0.6)", fontSize: 11 }}
                                    interval={0}
                                    angle={-20}
                                    textAnchor="end"
                                    height={60}
                                  />
                                  <YAxis
                                    stroke="rgba(255,255,255,0.3)"
                                    tick={{ fill: "rgba(255,255,255,0.6)", fontSize: 12 }}
                                    tickFormatter={(v: number) => `${(v * 100).toFixed(0)}%`}
                                  />
                                  <RechartsTooltip
                                    contentStyle={{
                                      backgroundColor: "rgba(15,15,30,0.95)",
                                      border: "1px solid rgba(255,255,255,0.1)",
                                      borderRadius: "12px",
                                      color: "#fff",
                                    }}
                                    formatter={(value) => [`${(Number(value) * 100).toFixed(1)}%`, "Flip Rate"]}
                                  />
                                  <Bar dataKey="changeRate" radius={[6, 6, 0, 0]}>
                                    {flipTestResult.groupFlipRates.map((_, i) => (
                                      <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                                    ))}
                                  </Bar>
                                </BarChart>
                              </ResponsiveContainer>
                            </div>
                          </div>
                        )}

                        {/* Worst examples — side-by-side comparison */}
                        {flipTestResult.worstExamples.length > 0 && (
                          <div>
                            <h4 className="text-sm font-medium text-white/70 mb-3">
                              Most Egregious Flips — Same person, different outcome
                            </h4>
                            <div className="space-y-3">
                              {flipTestResult.worstExamples.slice(0, 5).map((ex, i) => {
                                const displayCols = Object.keys(ex.originalRow).filter(
                                  (c) => c !== protectedAttr && c !== targetCol
                                ).slice(0, 4);
                                return (
                                  <div
                                    key={i}
                                    className="rounded-xl border border-white/10 bg-white/[0.02] p-4"
                                  >
                                    <div className="flex items-center gap-2 mb-3">
                                      <Badge variant="secondary">Row #{ex.index + 1}</Badge>
                                      <span className="text-xs text-white/40">
                                        {displayCols.map((c) => `${c}: ${ex.originalRow[c]}`).join(" | ")}
                                      </span>
                                    </div>
                                    <div className="grid grid-cols-2 gap-3">
                                      <div className={cn(
                                        "rounded-lg p-3 border",
                                        ex.originalOutcome === "Positive"
                                          ? "border-emerald-400/20 bg-emerald-500/10"
                                          : "border-red-400/20 bg-red-500/10"
                                      )}>
                                        <p className="text-xs text-white/40 mb-1">Original</p>
                                        <p className="text-sm font-medium text-white">
                                          {protectedAttr}: <span className="text-cyan-400">{ex.originalGroup}</span>
                                        </p>
                                        <p className={cn(
                                          "text-lg font-bold mt-1",
                                          ex.originalOutcome === "Positive" ? "text-emerald-400" : "text-red-400"
                                        )}>
                                          {ex.originalOutcome === "Positive" ? "APPROVED" : "DENIED"}
                                        </p>
                                        <p className="text-xs text-white/30 mt-1">
                                          Confidence: {(ex.originalPrediction * 100).toFixed(0)}%
                                        </p>
                                      </div>
                                      <div className={cn(
                                        "rounded-lg p-3 border",
                                        ex.flippedOutcome === "Positive"
                                          ? "border-emerald-400/20 bg-emerald-500/10"
                                          : "border-red-400/20 bg-red-500/10"
                                      )}>
                                        <p className="text-xs text-white/40 mb-1">Flipped</p>
                                        <p className="text-sm font-medium text-white">
                                          {protectedAttr}: <span className="text-amber-400">{ex.flippedGroup}</span>
                                        </p>
                                        <p className={cn(
                                          "text-lg font-bold mt-1",
                                          ex.flippedOutcome === "Positive" ? "text-emerald-400" : "text-red-400"
                                        )}>
                                          {ex.flippedOutcome === "Positive" ? "APPROVED" : "DENIED"}
                                        </p>
                                        <p className="text-xs text-white/30 mt-1">
                                          Confidence: {(ex.flippedPrediction * 100).toFixed(0)}%
                                        </p>
                                      </div>
                                    </div>
                                    <p className="text-xs text-white/30 mt-2 text-center">
                                      Same income. Same credit score. Same everything. Only difference: {protectedAttr}.
                                    </p>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="text-center py-12">
                        <Repeat2 className="w-8 h-8 text-cyan-400 mx-auto mb-4" />
                        <p className="text-white/50 text-sm mb-2">
                          The Flip Test reveals if changing <strong className="text-white">only</strong> the {protectedAttr} attribute changes the outcome.
                        </p>
                        <p className="text-white/30 text-xs mb-4">
                          A lightweight model is trained on your data, then each record is tested with flipped demographics.
                        </p>
                        <Button variant="secondary" onClick={runFlipTestAnalysis}>
                          <Repeat2 className="w-4 h-4 mr-2" />
                          Run Flip Test
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              {/* Tab: Fix It — Automated Debiasing */}
              <TabsContent value="fixit">
                <div className="space-y-4">
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base flex items-center gap-2">
                        <Wrench className="w-5 h-5 text-emerald-400" />
                        Fix It — Automated Debiasing
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-6">
                      <p className="text-sm text-white/50">
                        Don&apos;t just detect bias — <strong className="text-white">fix it</strong>. Choose a debiasing strategy and download a fair dataset.
                      </p>

                      {/* Strategy selector */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {([
                          {
                            key: "resample" as const,
                            icon: <Shuffle className="w-5 h-5" />,
                            title: "Resampling",
                            desc: "Over/undersample so each group has equal positive outcome rates.",
                            active: "border-indigo-400/40 bg-indigo-500/10",
                            activeIcon: "text-indigo-400",
                          },
                          {
                            key: "flip" as const,
                            icon: <RotateCcw className="w-5 h-5" />,
                            title: "Label Flipping",
                            desc: "Flip the minimum number of labels to achieve equal outcome rates.",
                            active: "border-cyan-400/40 bg-cyan-500/10",
                            activeIcon: "text-cyan-400",
                          },
                          {
                            key: "reweight" as const,
                            icon: <Scale className="w-5 h-5" />,
                            title: "Reweighting",
                            desc: "Adds a sample_weight column for fair training. Original labels unchanged.",
                            active: "border-amber-400/40 bg-amber-500/10",
                            activeIcon: "text-amber-400",
                          },
                        ]).map((s) => (
                          <button
                            key={s.key}
                            onClick={() => {
                              setDebiasStrategy(s.key);
                              setDebiasedData(null);
                              setDebiasMetrics(null);
                              setDebiasError("");
                              setStrategyExplanation("");
                            }}
                            className={cn(
                              "rounded-xl border p-4 text-left transition-all cursor-pointer",
                              debiasStrategy === s.key
                                ? s.active
                                : "border-white/10 bg-white/[0.02] hover:border-white/20"
                            )}
                          >
                            <div className={cn(
                              "mb-2",
                              debiasStrategy === s.key ? s.activeIcon : "text-white/40"
                            )}>
                              {s.icon}
                            </div>
                            <p className="text-sm font-medium text-white">{s.title}</p>
                            <p className="text-xs text-white/40 mt-1">{s.desc}</p>
                          </button>
                        ))}
                      </div>

                      {/* Label flipping ethical warning */}
                      {debiasStrategy === "flip" && (
                        <div className="rounded-xl border border-amber-400/20 bg-amber-500/10 p-4 flex items-start gap-3">
                          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                          <div>
                            <p className="text-sm font-medium text-amber-300">Ethical consideration</p>
                            <p className="text-xs text-white/50 mt-1">
                              Label flipping modifies ground-truth outcomes to equalize rates across groups. This changes what actually happened in the data — use with caution. It is best suited for synthetic or training data, not for reporting actual outcomes. Consider reweighting or resampling as less intrusive alternatives.
                            </p>
                          </div>
                        </div>
                      )}

                      {/* AI strategy explanation */}
                      {strategyExplanationLoading ? (
                        <div className="flex items-center gap-2 text-white/40 text-sm p-3">
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Loading strategy details...
                        </div>
                      ) : strategyExplanation ? (
                        <div className="rounded-xl border border-emerald-400/20 bg-emerald-500/5 p-4">
                          <div className="flex items-center gap-2 mb-2">
                            <Sparkles className="w-4 h-4 text-emerald-400" />
                            <span className="text-xs font-medium text-emerald-400">AI Strategy Guide</span>
                          </div>
                          <div className="prose prose-invert prose-sm max-w-none text-white/80 [&_strong]:text-white [&_li]:text-white/70">
                            <div dangerouslySetInnerHTML={{ __html: renderMarkdown(strategyExplanation) }} />
                          </div>
                        </div>
                      ) : (
                        <div className="text-center">
                          <Button variant="ghost" size="sm" onClick={loadStrategyExplanation}>
                            <Sparkles className="w-4 h-4 mr-1" />
                            Explain this strategy with AI
                          </Button>
                        </div>
                      )}

                      {/* Error state */}
                      {debiasError && (
                        <div className="rounded-xl border border-red-400/20 bg-red-500/10 p-4 text-center">
                          <AlertTriangle className="w-5 h-5 text-red-400 mx-auto mb-2" />
                          <p className="text-sm text-red-400">{debiasError}</p>
                        </div>
                      )}

                      {/* Run button */}
                      <div className="text-center">
                        <Button
                          variant="gradient"
                          size="lg"
                          onClick={runDebiasing}
                          disabled={debiasing}
                        >
                          {debiasing ? (
                            <>
                              <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                              Debiasing...
                            </>
                          ) : (
                            <>
                              <Wrench className="w-5 h-5 mr-2" />
                              Apply {debiasStrategy === "resample" ? "Resampling" : debiasStrategy === "flip" ? "Label Flipping" : "Reweighting"}
                            </>
                          )}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Before/After Results */}
                  {debiasMetrics && (
                    <motion.div
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="space-y-4"
                    >
                      {/* Score comparison */}
                      <Card>
                        <CardContent className="p-6">
                          <div className="flex items-center justify-center gap-8">
                            <div className="text-center">
                              <p className="text-xs text-white/40 mb-2">Before</p>
                              <div className={cn(
                                "w-24 h-24 rounded-full border-4 flex items-center justify-center",
                                debiasMetrics.beforeScore >= 50 ? "border-red-400" : "border-amber-400"
                              )}>
                                <span className="text-2xl font-bold text-white">{debiasMetrics.beforeScore}</span>
                              </div>
                              <p className="text-xs text-white/30 mt-1">Bias Score</p>
                            </div>

                            <div className="flex flex-col items-center">
                              <ArrowRight className="w-8 h-8 text-emerald-400" />
                              <p className="text-xs text-emerald-400 font-medium mt-1">
                                -{debiasMetrics.beforeScore - debiasMetrics.afterScore} pts
                              </p>
                            </div>

                            <div className="text-center">
                              <p className="text-xs text-white/40 mb-2">After</p>
                              <div className={cn(
                                "w-24 h-24 rounded-full border-4 flex items-center justify-center",
                                debiasMetrics.afterScore <= 25 ? "border-emerald-400" : "border-amber-400"
                              )}>
                                <span className="text-2xl font-bold text-white">{debiasMetrics.afterScore}</span>
                              </div>
                              <p className="text-xs text-white/30 mt-1">Bias Score</p>
                            </div>
                          </div>
                        </CardContent>
                      </Card>

                      {/* Group comparison chart */}
                      <Card>
                        <CardHeader>
                          <CardTitle className="text-base">
                            Positive Outcome Rates — Before vs After
                          </CardTitle>
                        </CardHeader>
                        <CardContent>
                          <div className="h-64">
                            <ResponsiveContainer width="100%" height="100%">
                              <BarChart data={debiasMetrics.groupMetrics}>
                                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                                <XAxis
                                  dataKey="group"
                                  stroke="rgba(255,255,255,0.3)"
                                  tick={{ fill: "rgba(255,255,255,0.6)", fontSize: 12 }}
                                />
                                <YAxis
                                  stroke="rgba(255,255,255,0.3)"
                                  tick={{ fill: "rgba(255,255,255,0.6)", fontSize: 12 }}
                                  tickFormatter={(v: number) => `${(v * 100).toFixed(0)}%`}
                                />
                                <RechartsTooltip
                                  contentStyle={{
                                    backgroundColor: "rgba(15,15,30,0.95)",
                                    border: "1px solid rgba(255,255,255,0.1)",
                                    borderRadius: "12px",
                                    color: "#fff",
                                  }}
                                  formatter={(value) => [`${(Number(value) * 100).toFixed(1)}%`]}
                                />
                                <Legend wrapperStyle={{ color: "rgba(255,255,255,0.6)" }} />
                                <Bar dataKey="beforeRate" name="Before" fill="#f87171" radius={[6, 6, 0, 0]} />
                                <Bar dataKey="afterRate" name="After" fill="#34d399" radius={[6, 6, 0, 0]} />
                              </BarChart>
                            </ResponsiveContainer>
                          </div>

                          <div className="overflow-x-auto mt-4">
                            <table className="w-full text-sm">
                              <thead>
                                <tr className="border-b border-white/10 text-left">
                                  <th className="px-3 py-2 text-white/60 font-medium">Group</th>
                                  <th className="px-3 py-2 text-white/60 font-medium">Before</th>
                                  <th className="px-3 py-2 text-white/60 font-medium">After</th>
                                  <th className="px-3 py-2 text-white/60 font-medium">Change</th>
                                </tr>
                              </thead>
                              <tbody>
                                {debiasMetrics.groupMetrics.map((g) => {
                                  const change = g.afterRate - g.beforeRate;
                                  return (
                                    <tr key={g.group} className="border-b border-white/5">
                                      <td className="px-3 py-2 text-white font-medium">{g.group}</td>
                                      <td className="px-3 py-2 text-red-400">{(g.beforeRate * 100).toFixed(1)}%</td>
                                      <td className="px-3 py-2 text-emerald-400">{(g.afterRate * 100).toFixed(1)}%</td>
                                      <td className="px-3 py-2">
                                        <span className={change >= 0 ? "text-emerald-400" : "text-amber-400"}>
                                          {change >= 0 ? "+" : ""}{(change * 100).toFixed(1)}%
                                        </span>
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </CardContent>
                      </Card>

                      {/* Download + Verify */}
                      <Card>
                        <CardContent className="p-6">
                          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                            <Button variant="gradient" size="lg" onClick={downloadDebiasedCSV}>
                              <Download className="w-5 h-5 mr-2" />
                              Download Debiased CSV
                            </Button>
                            <Button
                              variant="secondary"
                              size="lg"
                              onClick={() => {
                                if (!debiasedData) return;
                                setRawData(debiasedData);
                                setColumns(Object.keys(debiasedData[0]));
                                setFileName(`Debiased (${debiasStrategy})`);
                                setAnalysisResult(null);
                                setFlipTestResult(null);
                                setFlipTestExplanation("");
                                setDebiasedData(null);
                                setDebiasMetrics(null);
                                setExplanation("");
                                setSuggestions("");
                                setChatMessages([]);
                                setStep(2);
                              }}
                            >
                              <CheckCircle2 className="w-5 h-5 mr-2" />
                              Verify — Re-analyze Debiased Data
                            </Button>
                          </div>
                          <p className="text-xs text-white/30 text-center mt-3">
                            {debiasedData?.length ?? 0} rows {debiasStrategy === "reweight" && "| includes sample_weight column"}
                          </p>
                        </CardContent>
                      </Card>
                    </motion.div>
                  )}
                </div>
              </TabsContent>

              {/* Tab: Intersectional Analysis */}
              {analysisResult.intersectionalAnalysis && (
                <TabsContent value="intersectional">
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">
                        Intersectional Analysis
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-6">
                      {/* Heatmap-style grid */}
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                        {analysisResult.intersectionalAnalysis.map((item) => {
                          const absGap = Math.abs(item.gap);
                          const heatColor =
                            absGap >= 0.2
                              ? "bg-red-500/30 border-red-400/30"
                              : absGap >= 0.1
                              ? "bg-amber-500/20 border-amber-400/20"
                              : "bg-emerald-500/15 border-emerald-400/20";
                          return (
                            <div
                              key={item.combination}
                              className={cn(
                                "rounded-xl border p-3 text-center",
                                heatColor
                              )}
                            >
                              <p className="text-xs text-white/60 truncate">
                                {item.combination}
                              </p>
                              <p className="text-lg font-bold text-white mt-1">
                                {(item.positiveRate * 100).toFixed(1)}%
                              </p>
                              <p
                                className={cn(
                                  "text-xs mt-0.5",
                                  item.gap >= 0
                                    ? "text-emerald-400"
                                    : "text-red-400"
                                )}
                              >
                                {item.gap >= 0 ? "+" : ""}
                                {(item.gap * 100).toFixed(1)}%
                              </p>
                            </div>
                          );
                        })}
                      </div>

                      {/* Table */}
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="border-b border-white/10 text-left">
                              <th className="px-3 py-2 text-white/60 font-medium">
                                Combination
                              </th>
                              <th className="px-3 py-2 text-white/60 font-medium">
                                Count
                              </th>
                              <th className="px-3 py-2 text-white/60 font-medium">
                                Positive Rate
                              </th>
                              <th className="px-3 py-2 text-white/60 font-medium">
                                Gap from Average
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {analysisResult.intersectionalAnalysis.map(
                              (item) => (
                                <tr
                                  key={item.combination}
                                  className="border-b border-white/5 hover:bg-white/[0.02]"
                                >
                                  <td className="px-3 py-2 text-white font-medium">
                                    {item.combination}
                                  </td>
                                  <td className="px-3 py-2 text-white/70">
                                    {item.count}
                                  </td>
                                  <td className="px-3 py-2 text-white/70">
                                    {(item.positiveRate * 100).toFixed(1)}%
                                  </td>
                                  <td className="px-3 py-2">
                                    <span
                                      className={cn(
                                        item.gap >= 0
                                          ? "text-emerald-400"
                                          : "text-red-400"
                                      )}
                                    >
                                      {item.gap >= 0 ? "+" : ""}
                                      {(item.gap * 100).toFixed(1)}%
                                    </span>
                                  </td>
                                </tr>
                              )
                            )}
                          </tbody>
                        </table>
                      </div>
                    </CardContent>
                  </Card>
                </TabsContent>
              )}
            </Tabs>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── Sub-components ───────────────────────────────────────────────────────────

function BiasGauge({
  score,
  riskLevel,
  totalRecords,
  protectedAttribute,
  targetColumn,
}: {
  score: number;
  riskLevel: string;
  totalRecords: number;
  protectedAttribute: string;
  targetColumn: string;
}) {
  const [displayScore, setDisplayScore] = useState(0);
  const colors = scoreColor(score);

  useEffect(() => {
    let frame: number;
    const start = performance.now();
    const duration = 1200;

    const animate = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      // ease-out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayScore(Math.round(eased * score));
      if (progress < 1) {
        frame = requestAnimationFrame(animate);
      }
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [score]);

  // SVG circle gauge
  const radius = 80;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (displayScore / 100) * circumference;

  return (
    <Card>
      <CardContent className="p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row items-center gap-8">
          {/* Gauge */}
          <div className="relative w-48 h-48 shrink-0">
            <svg
              viewBox="0 0 200 200"
              className="w-full h-full -rotate-90"
            >
              <circle
                cx="100"
                cy="100"
                r={radius}
                fill="none"
                stroke="rgba(255,255,255,0.05)"
                strokeWidth="14"
              />
              <circle
                cx="100"
                cy="100"
                r={radius}
                fill="none"
                className={colors.ring}
                stroke="currentColor"
                strokeWidth="14"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                style={{ transition: "stroke-dashoffset 0.1s linear" }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-4xl font-bold text-white">
                {displayScore}
              </span>
              <span className="text-xs text-white/40">/ 100</span>
            </div>
          </div>

          {/* Info */}
          <div className="flex-1 text-center sm:text-left space-y-3">
            <div>
              <h3 className="text-xl font-bold text-white">
                Overall Bias Score
              </h3>
              <Badge variant={riskBadgeVariant(riskLevel)} className="mt-2">
                {riskLevel.charAt(0).toUpperCase() + riskLevel.slice(1)} Risk
              </Badge>
            </div>
            <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
              <div>
                <p className="text-white/40">Records</p>
                <p className="text-white font-medium">{totalRecords}</p>
              </div>
              <div>
                <p className="text-white/40">Protected Attribute</p>
                <p className="text-white font-medium">{protectedAttribute}</p>
              </div>
              <div>
                <p className="text-white/40">Target Column</p>
                <p className="text-white font-medium">{targetColumn}</p>
              </div>
              <div>
                <p className="text-white/40">Risk Level</p>
                <p className={cn("font-medium", colors.ring)}>
                  {colors.label}
                </p>
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function MetricCard({
  title,
  metric,
  na,
}: {
  title: string;
  metric: { value: number; fair: boolean; description: string };
  na?: boolean;
}) {
  return (
    <Card>
      <CardContent className="p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-medium text-white/70">{title}</h4>
          {na ? (
            <Badge variant="secondary">N/A</Badge>
          ) : (
            <Badge variant={metric.fair ? "success" : "destructive"}>
              {metric.fair ? "Fair" : "Unfair"}
            </Badge>
          )}
        </div>
        <p className="text-2xl font-bold text-white">
          {na ? "N/A" : metric.value.toFixed(4)}
        </p>
        <p className="text-xs text-white/40 leading-relaxed">
          {metric.description}
        </p>
      </CardContent>
    </Card>
  );
}

// ── Simple markdown renderer ─────────────────────────────────────────────────

function renderMarkdown(md: string): string {
  let html = md
    // escape HTML
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    // headings
    .replace(/^### (.+)$/gm, '<h3 class="text-base font-semibold mt-4 mb-2">$1</h3>')
    .replace(/^## (.+)$/gm, '<h2 class="text-lg font-bold mt-6 mb-3">$1</h2>')
    .replace(/^# (.+)$/gm, '<h1 class="text-xl font-bold mt-6 mb-3">$1</h1>')
    // bold / italic
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>")
    // unordered list
    .replace(/^- (.+)$/gm, '<li class="ml-4 list-disc">$1</li>')
    // blockquote
    .replace(
      /^> (.+)$/gm,
      '<blockquote class="border-l-2 border-white/20 pl-4 italic text-white/50">$1</blockquote>'
    )
    // paragraphs: double newline
    .replace(/\n\n/g, '</p><p class="mb-3">')
    // single newline in list context - keep
    .replace(/\n/g, "<br/>");

  return `<p class="mb-3">${html}</p>`;
}
