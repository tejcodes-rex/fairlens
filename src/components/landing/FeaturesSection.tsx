"use client";

import { motion, useInView } from "framer-motion";
import { useRef } from "react";
import { Shield, Brain, BarChart3, Zap, Lock, GitBranch } from "lucide-react";

const features = [
  {
    icon: Shield,
    title: "Comprehensive Bias Detection",
    description:
      "Analyze statistical parity, disparate impact, and equal opportunity across all protected attributes.",
    gradient: "from-indigo-500 to-blue-500",
  },
  {
    icon: Brain,
    title: "Gemini AI Explanations",
    description:
      "Get plain-English reports anyone can understand — from HR managers to hospital admins.",
    gradient: "from-violet-500 to-purple-500",
  },
  {
    icon: BarChart3,
    title: "Interactive Visualizations",
    description:
      "See bias patterns through beautiful, interactive charts and demographic breakdowns.",
    gradient: "from-cyan-500 to-teal-500",
  },
  {
    icon: Zap,
    title: "Instant Analysis",
    description:
      "Upload a CSV and get results in under 60 seconds. No setup, no coding, no complexity.",
    gradient: "from-amber-500 to-orange-500",
  },
  {
    icon: Lock,
    title: "Privacy-Focused",
    description:
      "Your raw data stays in your browser. AI explanations (optional) send only aggregated metrics to Gemini — never your raw dataset.",
    gradient: "from-emerald-500 to-green-500",
  },
  {
    icon: GitBranch,
    title: "Actionable Fixes",
    description:
      "Don't just find bias — fix it. Get specific, implementable debiasing recommendations.",
    gradient: "from-rose-500 to-pink-500",
  },
];

export default function FeaturesSection() {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: "-100px" });

  return (
    <section id="features" className="relative py-32 px-6">
      {/* Background gradient */}
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-indigo-950/5 to-transparent" />

      <div ref={ref} className="relative z-10 mx-auto max-w-7xl">
        {/* Section header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.6 }}
          className="text-center mb-20"
        >
          <h2 className="text-4xl sm:text-5xl font-bold text-white">
            Why FairLens?
          </h2>
          <div className="mt-4 mx-auto h-1 w-24 rounded-full bg-gradient-to-r from-indigo-500 to-cyan-500" />
          <p className="mt-6 text-lg text-slate-400 max-w-2xl mx-auto">
            Everything you need to detect, understand, and eliminate bias in your AI systems.
          </p>
        </motion.div>

        {/* Cards grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {features.map((feature, i) => (
            <motion.div
              key={feature.title}
              initial={{ opacity: 0, y: 30 }}
              animate={isInView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.5, delay: i * 0.1 }}
              whileHover={{ y: -6, transition: { duration: 0.2 } }}
              className="group glass rounded-2xl p-8 transition-colors hover:border-indigo-500/20"
            >
              {/* Icon */}
              <div
                className={`inline-flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br ${feature.gradient} shadow-lg`}
              >
                <feature.icon className="h-6 w-6 text-white" />
              </div>

              {/* Text */}
              <h3 className="mt-6 text-lg font-semibold text-white">
                {feature.title}
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-slate-400">
                {feature.description}
              </p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
