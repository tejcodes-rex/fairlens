"use client";

import { motion, type Variants } from "framer-motion";
import { Play, Sparkles, ArrowRight, Activity, AlertTriangle, CheckCircle } from "lucide-react";
import Link from "next/link";

const stats = [
  { value: "5+", label: "Fairness Metrics" },
  { value: "3", label: "Debiasing Strategies" },
  { value: "<60s", label: "Analysis Time" },
  { value: "3", label: "Demo Datasets" },
];

const containerVariants: Variants = {
  hidden: {},
  visible: {
    transition: { staggerChildren: 0.12 },
  },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 30 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: "easeOut" as const } },
};

function BiasVisualization() {
  const bars = [
    { label: "Gender", value: 78, color: "from-red-500 to-rose-400" },
    { label: "Age", value: 45, color: "from-amber-500 to-yellow-400" },
    { label: "Ethnicity", value: 62, color: "from-orange-500 to-amber-400" },
    { label: "Income", value: 31, color: "from-emerald-500 to-green-400" },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, x: 40 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.8, delay: 0.6 }}
      className="relative w-full max-w-md"
    >
      {/* Glow behind card */}
      <div className="absolute -inset-4 rounded-3xl bg-gradient-to-r from-indigo-500/10 via-violet-500/10 to-cyan-500/10 blur-2xl" />

      <div className="relative glass rounded-2xl p-6 space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-cyan-400" />
            <span className="text-xs font-medium text-slate-400">Bias Analysis</span>
          </div>
          <div className="flex items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5">
            <AlertTriangle className="h-3 w-3 text-amber-400" />
            <span className="text-[10px] font-medium text-amber-400">Bias Detected</span>
          </div>
        </div>

        {/* Score */}
        <div className="flex items-end gap-3">
          <motion.span
            className="text-4xl font-bold text-white"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1, duration: 0.5 }}
          >
            73
          </motion.span>
          <span className="mb-1 text-sm text-slate-500">/100 Fairness Score</span>
        </div>

        {/* Bars */}
        <div className="space-y-3 pt-2">
          {bars.map((bar, i) => (
            <div key={bar.label} className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">{bar.label}</span>
                <span className="text-slate-500">{bar.value}%</span>
              </div>
              <div className="h-1.5 rounded-full bg-white/5">
                <motion.div
                  className={`h-full rounded-full bg-gradient-to-r ${bar.color}`}
                  initial={{ width: 0 }}
                  animate={{ width: `${bar.value}%` }}
                  transition={{ duration: 1, delay: 1 + i * 0.15, ease: "easeOut" }}
                />
              </div>
            </div>
          ))}
        </div>

        {/* Recommendation */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.8 }}
          className="flex items-start gap-2 rounded-lg bg-emerald-500/5 p-3 border border-emerald-500/10"
        >
          <CheckCircle className="h-4 w-4 text-emerald-400 mt-0.5 shrink-0" />
          <p className="text-[11px] text-emerald-300/80 leading-relaxed">
            Apply reweighting to mitigate gender disparity in hiring predictions.
          </p>
        </motion.div>
      </div>
    </motion.div>
  );
}

export default function HeroSection() {
  return (
    <section className="relative min-h-screen flex items-center justify-center overflow-hidden pt-20">
      {/* Animated gradient orbs */}
      <motion.div
        className="absolute top-1/4 -left-32 h-96 w-96 rounded-full bg-indigo-600/20 blur-[120px]"
        animate={{ x: [0, 40, 0], y: [0, -30, 0], scale: [1, 1.1, 1] }}
        transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.div
        className="absolute top-1/3 right-0 h-80 w-80 rounded-full bg-violet-600/15 blur-[100px]"
        animate={{ x: [0, -30, 0], y: [0, 40, 0], scale: [1, 1.15, 1] }}
        transition={{ duration: 10, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.div
        className="absolute bottom-1/4 left-1/3 h-64 w-64 rounded-full bg-cyan-500/10 blur-[100px]"
        animate={{ x: [0, 20, 0], y: [0, -20, 0], scale: [1, 1.08, 1] }}
        transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
      />

      {/* Grid overlay */}
      <div
        className="absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)",
          backgroundSize: "60px 60px",
        }}
      />

      <div className="relative z-10 mx-auto max-w-7xl px-6 py-20">
        <div className="flex flex-col lg:flex-row items-center gap-16">
          {/* Left content */}
          <motion.div
            className="flex-1 text-center lg:text-left"
            variants={containerVariants}
            initial="hidden"
            animate="visible"
          >
            {/* Badge */}
            <motion.div variants={itemVariants} className="inline-flex items-center gap-2 rounded-full border border-indigo-500/20 bg-indigo-500/5 px-4 py-1.5 mb-8">
              <Sparkles className="h-3.5 w-3.5 text-indigo-400" />
              <span className="text-xs font-medium text-indigo-300">
                Powered by Google Gemini AI
              </span>
            </motion.div>

            {/* Headline */}
            <motion.h1
              variants={itemVariants}
              className="text-5xl sm:text-6xl lg:text-7xl font-bold leading-[1.1] tracking-tight"
            >
              <span className="bg-gradient-to-b from-white to-slate-400 bg-clip-text text-transparent">
                See Through
              </span>
              <br />
              <span className="bg-gradient-to-r from-indigo-400 via-violet-400 to-cyan-400 bg-clip-text text-transparent">
                the Bias
              </span>
            </motion.h1>

            {/* Subheadline */}
            <motion.p
              variants={itemVariants}
              className="mt-6 max-w-xl text-lg text-slate-400 leading-relaxed mx-auto lg:mx-0"
            >
              Your AI systems make life-changing decisions every day. FairLens reveals hidden discrimination in seconds — no coding required.
            </motion.p>

            {/* CTA Buttons */}
            <motion.div variants={itemVariants} className="mt-10 flex flex-col sm:flex-row gap-4 justify-center lg:justify-start">
              <Link
                href="/dashboard"
                className="group inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-indigo-500 to-violet-600 px-7 py-3.5 text-sm font-semibold text-white shadow-xl shadow-indigo-500/25 transition-all hover:shadow-indigo-500/40 hover:brightness-110"
              >
                Start Free Analysis
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
              <Link href="/dashboard/demo" className="inline-flex items-center justify-center gap-2 rounded-full border border-white/10 bg-white/5 px-7 py-3.5 text-sm font-medium text-slate-300 transition-all hover:bg-white/10 hover:border-white/20">
                <Play className="h-4 w-4" />
                Try Demo
              </Link>
            </motion.div>

            {/* Stats */}
            <motion.div
              variants={itemVariants}
              className="mt-16 grid grid-cols-2 sm:grid-cols-4 gap-6 sm:gap-8"
            >
              {stats.map((stat) => (
                <div key={stat.label} className="text-center lg:text-left">
                  <div className="text-2xl font-bold text-white">{stat.value}</div>
                  <div className="mt-1 text-xs text-slate-500">{stat.label}</div>
                </div>
              ))}
            </motion.div>
          </motion.div>

          {/* Right visualization */}
          <div className="flex-1 flex justify-center lg:justify-end w-full">
            <BiasVisualization />
          </div>
        </div>
      </div>
    </section>
  );
}
