"use client";

import { motion, useInView } from "framer-motion";
import { useRef } from "react";
import { Upload, Cpu, FileCheck } from "lucide-react";

const steps = [
  {
    icon: Upload,
    number: "1",
    title: "Upload Dataset",
    description:
      "Drop your CSV file or choose from our demo datasets. We auto-detect protected attributes.",
  },
  {
    icon: Cpu,
    number: "2",
    title: "AI Analysis",
    description:
      "Our engine computes 6+ fairness metrics while Gemini generates human-readable explanations.",
  },
  {
    icon: FileCheck,
    number: "3",
    title: "Get Report",
    description:
      "Review interactive visualizations, understand the bias, and implement recommended fixes.",
  },
];

export default function HowItWorksSection() {
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: "-100px" });

  return (
    <section id="how-it-works" className="relative py-32 px-6">
      <div ref={ref} className="relative z-10 mx-auto max-w-6xl">
        {/* Section header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.6 }}
          className="text-center mb-20"
        >
          <h2 className="text-4xl sm:text-5xl font-bold text-white">
            How It Works
          </h2>
          <div className="mt-4 mx-auto h-1 w-24 rounded-full bg-gradient-to-r from-violet-500 to-cyan-500" />
        </motion.div>

        {/* Steps */}
        <div className="relative flex flex-col lg:flex-row items-center lg:items-start gap-12 lg:gap-0">
          {/* Connecting line (desktop) */}
          <motion.div
            className="hidden lg:block absolute top-16 left-[16.67%] right-[16.67%] h-0.5"
            initial={{ scaleX: 0 }}
            animate={isInView ? { scaleX: 1 } : {}}
            transition={{ duration: 1, delay: 0.3 }}
            style={{ transformOrigin: "left" }}
          >
            <div className="h-full bg-gradient-to-r from-indigo-500 via-violet-500 to-cyan-500 rounded-full" />
          </motion.div>

          {/* Connecting line (mobile) */}
          <motion.div
            className="lg:hidden absolute top-0 bottom-0 left-1/2 w-0.5 -translate-x-1/2"
            initial={{ scaleY: 0 }}
            animate={isInView ? { scaleY: 1 } : {}}
            transition={{ duration: 1, delay: 0.3 }}
            style={{ transformOrigin: "top" }}
          >
            <div className="h-full bg-gradient-to-b from-indigo-500 via-violet-500 to-cyan-500 rounded-full" />
          </motion.div>

          {steps.map((step, i) => (
            <motion.div
              key={step.number}
              initial={{ opacity: 0, y: 30 }}
              animate={isInView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.5, delay: 0.2 + i * 0.2 }}
              className="relative flex-1 flex flex-col items-center text-center px-8"
            >
              {/* Numbered circle */}
              <div className="relative z-10 mb-6">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#06060e] p-[2px]">
                  <div className="flex h-full w-full items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 shadow-xl shadow-indigo-500/20">
                    <span className="text-lg font-bold text-white">{step.number}</span>
                  </div>
                </div>
              </div>

              {/* Icon */}
              <div className="flex h-14 w-14 items-center justify-center rounded-xl glass mb-4">
                <step.icon className="h-6 w-6 text-indigo-400" />
              </div>

              {/* Text */}
              <h3 className="text-xl font-semibold text-white">{step.title}</h3>
              <p className="mt-3 text-sm text-slate-400 leading-relaxed max-w-xs">
                {step.description}
              </p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
