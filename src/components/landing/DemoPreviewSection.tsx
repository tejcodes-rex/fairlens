"use client";

import { motion, useInView, useMotionValue, useTransform, animate } from "framer-motion";
import { useRef, useEffect, useState } from "react";
import { ArrowRight, BarChart3, AlertTriangle, CheckCircle, TrendingUp } from "lucide-react";
import Link from "next/link";

function AnimatedNumber({ target, inView }: { target: number; inView: boolean }) {
  const [display, setDisplay] = useState(0);
  const count = useMotionValue(0);
  const rounded = useTransform(count, (latest) => Math.round(latest));

  useEffect(() => {
    if (inView) {
      const controls = animate(count, target, { duration: 2, ease: "easeOut" });
      const unsubscribe = rounded.on("change", (v) => setDisplay(v));
      return () => {
        controls.stop();
        unsubscribe();
      };
    }
  }, [inView, target, count, rounded]);

  return <span>{display}</span>;
}

export default function DemoPreviewSection() {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: "-100px" });

  const mockBars = [
    { group: "Male", value: 82, color: "bg-indigo-500" },
    { group: "Female", value: 64, color: "bg-violet-500" },
    { group: "Non-Binary", value: 71, color: "bg-cyan-500" },
    { group: "Age 18-30", value: 88, color: "bg-blue-500" },
    { group: "Age 31-50", value: 75, color: "bg-indigo-400" },
    { group: "Age 51+", value: 58, color: "bg-purple-500" },
  ];

  return (
    <section id="demo" className="relative py-32 px-6">
      <div ref={ref} className="relative z-10 mx-auto max-w-6xl">
        {/* Section header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.6 }}
          className="text-center mb-16"
        >
          <h2 className="text-4xl sm:text-5xl font-bold text-white">
            See FairLens in Action
          </h2>
          <div className="mt-4 mx-auto h-1 w-24 rounded-full bg-gradient-to-r from-cyan-500 to-indigo-500" />
        </motion.div>

        {/* Mock dashboard */}
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.8, delay: 0.2 }}
          className="relative"
        >
          {/* Glow */}
          <div className="absolute -inset-4 rounded-3xl bg-gradient-to-r from-indigo-500/5 via-violet-500/5 to-cyan-500/5 blur-2xl" />

          <div className="relative glass rounded-2xl overflow-hidden">
            {/* Mock header */}
            <div className="flex items-center gap-4 border-b border-white/5 px-6 py-3">
              <div className="flex gap-1.5">
                <div className="h-3 w-3 rounded-full bg-red-500/60" />
                <div className="h-3 w-3 rounded-full bg-amber-500/60" />
                <div className="h-3 w-3 rounded-full bg-emerald-500/60" />
              </div>
              <div className="flex gap-1">
                {["Overview", "Metrics", "Report"].map((tab, i) => (
                  <div
                    key={tab}
                    className={`rounded-md px-3 py-1 text-xs font-medium ${
                      i === 0
                        ? "bg-indigo-500/10 text-indigo-400"
                        : "text-slate-500 hover:text-slate-400"
                    }`}
                  >
                    {tab}
                  </div>
                ))}
              </div>
            </div>

            {/* Dashboard content */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 p-6">
              {/* Bias Score Gauge */}
              <div className="rounded-xl bg-white/[0.02] border border-white/5 p-6">
                <div className="flex items-center gap-2 mb-4">
                  <TrendingUp className="h-4 w-4 text-indigo-400" />
                  <span className="text-sm font-medium text-slate-300">Fairness Score</span>
                </div>
                <div className="flex items-end gap-2">
                  <span className="text-5xl font-bold text-white">
                    <AnimatedNumber target={73} inView={isInView} />
                  </span>
                  <span className="mb-2 text-sm text-slate-500">/100</span>
                </div>
                <div className="mt-4 h-2 rounded-full bg-white/5">
                  <motion.div
                    className="h-full rounded-full bg-gradient-to-r from-amber-500 to-indigo-500"
                    initial={{ width: 0 }}
                    animate={isInView ? { width: "73%" } : {}}
                    transition={{ duration: 1.5, delay: 0.5 }}
                  />
                </div>
                <div className="mt-3 flex items-center gap-1">
                  <AlertTriangle className="h-3 w-3 text-amber-400" />
                  <span className="text-xs text-amber-400">Moderate bias detected</span>
                </div>
              </div>

              {/* Bar chart */}
              <div className="rounded-xl bg-white/[0.02] border border-white/5 p-6">
                <div className="flex items-center gap-2 mb-4">
                  <BarChart3 className="h-4 w-4 text-cyan-400" />
                  <span className="text-sm font-medium text-slate-300">Group Disparities</span>
                </div>
                <div className="space-y-2.5">
                  {mockBars.map((bar, i) => (
                    <div key={bar.group} className="flex items-center gap-3">
                      <span className="text-[10px] text-slate-500 w-16 text-right shrink-0">
                        {bar.group}
                      </span>
                      <div className="flex-1 h-3 rounded-full bg-white/5 overflow-hidden">
                        <motion.div
                          className={`h-full rounded-full ${bar.color}`}
                          initial={{ width: 0 }}
                          animate={isInView ? { width: `${bar.value}%` } : {}}
                          transition={{ duration: 1, delay: 0.6 + i * 0.1 }}
                        />
                      </div>
                      <span className="text-[10px] text-slate-500 w-8">
                        {bar.value}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Recommendations */}
              <div className="rounded-xl bg-white/[0.02] border border-white/5 p-6">
                <div className="flex items-center gap-2 mb-4">
                  <CheckCircle className="h-4 w-4 text-emerald-400" />
                  <span className="text-sm font-medium text-slate-300">Recommendations</span>
                </div>
                <div className="space-y-3">
                  {[
                    "Apply reweighting to balance gender representation in training data.",
                    "Adjust decision threshold for Age 51+ group to improve equal opportunity.",
                    "Monitor ethnicity-based outcomes with quarterly audits.",
                  ].map((rec, i) => (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, x: 10 }}
                      animate={isInView ? { opacity: 1, x: 0 } : {}}
                      transition={{ duration: 0.4, delay: 1.2 + i * 0.15 }}
                      className="flex gap-2 rounded-lg bg-emerald-500/5 border border-emerald-500/10 p-3"
                    >
                      <CheckCircle className="h-3.5 w-3.5 text-emerald-400 mt-0.5 shrink-0" />
                      <p className="text-[11px] text-emerald-300/80 leading-relaxed">{rec}</p>
                    </motion.div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </motion.div>

        {/* CTA */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.6, delay: 0.8 }}
          className="mt-12 text-center"
        >
          <Link
            href="/dashboard"
            className="group inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-indigo-500 to-violet-600 px-8 py-4 text-sm font-semibold text-white shadow-xl shadow-indigo-500/25 transition-all hover:shadow-indigo-500/40 hover:brightness-110"
          >
            Try it yourself
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </motion.div>
      </div>
    </section>
  );
}
