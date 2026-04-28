"use client";

import { motion, useInView } from "framer-motion";
import { useRef } from "react";

const impactStats = [
  {
    value: "78%",
    description: "of AI hiring tools show gender bias",
    glow: "shadow-red-500/20",
    color: "text-red-400",
    bg: "bg-red-500/5",
    border: "border-red-500/10",
  },
  {
    value: "3.2x",
    description: "more likely for minorities to be denied loans by AI",
    glow: "shadow-amber-500/20",
    color: "text-amber-400",
    bg: "bg-amber-500/5",
    border: "border-amber-500/10",
  },
  {
    value: "45%",
    description: "of healthcare AI systems show age discrimination",
    glow: "shadow-orange-500/20",
    color: "text-orange-400",
    bg: "bg-orange-500/5",
    border: "border-orange-500/10",
  },
];

export default function ImpactSection() {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: "-100px" });

  return (
    <section id="impact" className="relative py-32 px-6 overflow-hidden">
      {/* Grid pattern background */}
      <div
        className="absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage:
            "linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)",
          backgroundSize: "40px 40px",
        }}
      />
      <div className="absolute inset-0 bg-gradient-to-b from-[#06060e] via-transparent to-[#06060e]" />

      <div ref={ref} className="relative z-10 mx-auto max-w-6xl">
        {/* Section header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.6 }}
          className="text-center mb-16"
        >
          <h2 className="text-4xl sm:text-5xl font-bold text-white">
            The Impact of Biased AI
          </h2>
          <div className="mt-4 mx-auto h-1 w-24 rounded-full bg-gradient-to-r from-red-500 to-amber-500" />
        </motion.div>

        {/* Stats grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {impactStats.map((stat, i) => (
            <motion.div
              key={stat.value}
              initial={{ opacity: 0, y: 30 }}
              animate={isInView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.5, delay: i * 0.15 }}
              className={`rounded-2xl ${stat.bg} border ${stat.border} p-8 text-center shadow-2xl ${stat.glow}`}
            >
              <div className={`text-5xl sm:text-6xl font-bold ${stat.color}`}>
                {stat.value}
              </div>
              <p className="mt-4 text-sm text-slate-400 leading-relaxed">
                {stat.description}
              </p>
            </motion.div>
          ))}
        </div>

        {/* Quote */}
        <motion.blockquote
          initial={{ opacity: 0, y: 20 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.6, delay: 0.6 }}
          className="mt-20 text-center"
        >
          <p className="text-2xl sm:text-3xl font-light text-slate-300 italic leading-relaxed">
            &ldquo;No algorithm should discriminate in silence.&rdquo;
          </p>
          <footer className="mt-4 text-sm text-slate-500">
            &mdash; FairLens
          </footer>
        </motion.blockquote>
      </div>
    </section>
  );
}
