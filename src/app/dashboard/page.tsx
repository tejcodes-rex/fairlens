"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Upload,
  Database,
  BookOpen,
  BarChart3,
  AlertTriangle,
  FileText,
  Inbox,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

const container = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.08 },
  },
};

const item = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0, transition: { duration: 0.4 } },
};

const quickActions = [
  {
    title: "New Analysis",
    description: "Upload a CSV dataset",
    icon: Upload,
    href: "/dashboard/analyze",
    gradient: "from-indigo-500 to-violet-600",
    shadow: "shadow-indigo-500/25",
  },
  {
    title: "Demo Datasets",
    description: "Try pre-built examples",
    icon: Database,
    href: "/dashboard/demo",
    gradient: "from-violet-500 to-purple-600",
    shadow: "shadow-violet-500/25",
  },
  {
    title: "Learn More",
    description: "Understanding AI bias",
    icon: BookOpen,
    href: "/dashboard/learn",
    gradient: "from-cyan-500 to-blue-600",
    shadow: "shadow-cyan-500/25",
  },
];

const stats = [
  {
    label: "Total Analyses",
    value: 0,
    icon: BarChart3,
    color: "text-indigo-400",
  },
  {
    label: "Bias Detected",
    value: 0,
    icon: AlertTriangle,
    color: "text-amber-400",
  },
  {
    label: "Reports Generated",
    value: 0,
    icon: FileText,
    color: "text-cyan-400",
  },
];

export default function DashboardPage() {
  return (
    <motion.div
      variants={container}
      initial="hidden"
      animate="show"
      className="max-w-6xl mx-auto space-y-8"
    >
      {/* Welcome */}
      <motion.div variants={item}>
        <h2 className="text-3xl font-bold text-white">
          Welcome to{" "}
          <span className="bg-gradient-to-r from-indigo-400 via-violet-400 to-cyan-400 bg-clip-text text-transparent">
            FairLens
          </span>
        </h2>
        <p className="mt-2 text-white/50 max-w-xl">
          Detect, understand, and mitigate bias in your AI and ML systems.
          Upload a dataset or try one of our demo examples to get started.
        </p>
      </motion.div>

      {/* Quick Actions */}
      <motion.div variants={item} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {quickActions.map((action) => (
          <Link key={action.href} href={action.href}>
            <Card className="group relative overflow-hidden hover:border-white/20 transition-all duration-300 cursor-pointer h-full">
              <CardContent className="p-6 flex flex-col items-start gap-4">
                <div
                  className={`flex items-center justify-center w-12 h-12 rounded-xl bg-gradient-to-br ${action.gradient} shadow-lg ${action.shadow} transition-transform duration-300 group-hover:scale-110`}
                >
                  <action.icon className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-white">
                    {action.title}
                  </h3>
                  <p className="text-sm text-white/50 mt-1">
                    {action.description}
                  </p>
                </div>
              </CardContent>
              {/* Hover glow */}
              <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none bg-gradient-to-br from-white/5 to-transparent" />
            </Card>
          </Link>
        ))}
      </motion.div>

      {/* Stats */}
      <motion.div variants={item} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {stats.map((stat) => (
          <Card key={stat.label}>
            <CardContent className="p-6 flex items-center gap-4">
              <stat.icon className={`w-8 h-8 ${stat.color}`} />
              <div>
                <p className="text-2xl font-bold text-white">{stat.value}</p>
                <p className="text-sm text-white/50">{stat.label}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </motion.div>

      {/* Recent Analyses empty state */}
      <motion.div variants={item}>
        <h3 className="text-lg font-semibold text-white mb-4">
          Recent Analyses
        </h3>
        <Card>
          <CardContent className="p-12 flex flex-col items-center justify-center text-center">
            <div className="flex items-center justify-center w-16 h-16 rounded-full bg-white/5 mb-4">
              <Inbox className="w-8 h-8 text-white/20" />
            </div>
            <p className="text-white/40 text-sm">
              No analyses yet. Upload a dataset or try a demo to get started.
            </p>
            <Link
              href="/dashboard/analyze"
              className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-indigo-400 hover:text-indigo-300 transition-colors"
            >
              <Upload className="w-4 h-4" />
              Start your first analysis
            </Link>
          </CardContent>
        </Card>
      </motion.div>
    </motion.div>
  );
}
