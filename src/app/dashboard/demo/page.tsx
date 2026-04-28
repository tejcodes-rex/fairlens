"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Briefcase, Building, Heart, ArrowRight, Rows3, Columns3 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SAMPLE_DATASETS } from "@/lib/sample-data";

const DEMO_META: Record<
  string,
  {
    icon: React.ElementType;
    gradient: string;
    shadow: string;
    biasNote: string;
    columns: string[];
  }
> = {
  hiring: {
    icon: Briefcase,
    gradient: "from-indigo-500 to-violet-600",
    shadow: "shadow-indigo-500/25",
    biasNote:
      "Contains intentional gender and age bias in hiring decisions. Male applicants have ~65% hire rate vs ~40% for female applicants.",
    columns: [
      "name",
      "gender",
      "age_group",
      "ethnicity",
      "education",
      "years_experience",
      "interview_score",
      "hired",
    ],
  },
  loan: {
    icon: Building,
    gradient: "from-violet-500 to-purple-600",
    shadow: "shadow-violet-500/25",
    biasNote:
      "Contains intentional racial bias in loan approvals. White applicants have ~72% approval vs ~45% for Black applicants.",
    columns: [
      "applicant_id",
      "race",
      "gender",
      "income_bracket",
      "credit_score_range",
      "loan_amount",
      "approved",
    ],
  },
  healthcare: {
    icon: Heart,
    gradient: "from-cyan-500 to-blue-600",
    shadow: "shadow-cyan-500/25",
    biasNote:
      "Contains intentional insurance-type bias in care delivery. Private insurance patients receive care at ~85% vs ~35% for uninsured.",
    columns: [
      "patient_id",
      "age_group",
      "gender",
      "insurance_type",
      "condition_severity",
      "zip_code_income",
      "priority_score",
      "received_care",
    ],
  },
};

const container = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.1 } },
};

const item = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0, transition: { duration: 0.4 } },
};

export default function DemoPage() {
  const router = useRouter();

  return (
    <motion.div
      variants={container}
      initial="hidden"
      animate="show"
      className="max-w-4xl mx-auto space-y-6"
    >
      <motion.div variants={item}>
        <h2 className="text-2xl font-bold text-white">Demo Datasets</h2>
        <p className="text-white/50 mt-1">
          Explore pre-built datasets with known biases to understand how FairLens
          works.
        </p>
      </motion.div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {(
          Object.entries(SAMPLE_DATASETS) as [
            keyof typeof SAMPLE_DATASETS,
            (typeof SAMPLE_DATASETS)[keyof typeof SAMPLE_DATASETS]
          ][]
        ).map(([key, ds]) => {
          const meta = DEMO_META[key];
          const Icon = meta.icon;

          return (
            <motion.div key={key} variants={item}>
              <Card className="group relative overflow-hidden hover:border-white/20 transition-all duration-300 h-full flex flex-col">
                <CardContent className="p-6 flex-1 flex flex-col">
                  {/* Icon */}
                  <div
                    className={`flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br ${meta.gradient} shadow-lg ${meta.shadow} mb-5 transition-transform duration-300 group-hover:scale-110`}
                  >
                    <Icon className="w-7 h-7 text-white" />
                  </div>

                  {/* Title & description */}
                  <h3 className="text-lg font-semibold text-white mb-2">
                    {ds.name}
                  </h3>
                  <p className="text-sm text-white/50 mb-4 flex-1">
                    {ds.description}
                  </p>

                  {/* Stats */}
                  <div className="flex items-center gap-3 mb-4">
                    <div className="flex items-center gap-1.5 text-xs text-white/40">
                      <Rows3 className="w-3.5 h-3.5" />
                      200 rows
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-white/40">
                      <Columns3 className="w-3.5 h-3.5" />
                      {meta.columns.length} columns
                    </div>
                  </div>

                  {/* Columns preview */}
                  <div className="flex flex-wrap gap-1.5 mb-4">
                    {meta.columns.slice(0, 5).map((col) => (
                      <Badge key={col} variant="secondary" className="text-[10px]">
                        {col}
                      </Badge>
                    ))}
                    {meta.columns.length > 5 && (
                      <Badge variant="secondary" className="text-[10px]">
                        +{meta.columns.length - 5} more
                      </Badge>
                    )}
                  </div>

                  {/* Bias note */}
                  <div className="rounded-xl bg-amber-500/10 border border-amber-400/20 p-3 mb-5">
                    <p className="text-xs text-amber-300/80 leading-relaxed">
                      {meta.biasNote}
                    </p>
                  </div>

                  {/* CTA */}
                  <Button
                    variant="gradient"
                    className="w-full"
                    onClick={() =>
                      router.push(`/dashboard/analyze?demo=${key}`)
                    }
                  >
                    Analyze
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </Button>
                </CardContent>

                {/* Hover glow */}
                <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none bg-gradient-to-br from-white/5 to-transparent" />
              </Card>
            </motion.div>
          );
        })}
      </div>
    </motion.div>
  );
}
