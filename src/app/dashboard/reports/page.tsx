"use client";

import React from "react";
import { motion } from "framer-motion";
import { FileText, Clock, ArrowRight } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import Link from "next/link";

export default function ReportsPage() {
  return (
    <div className="space-y-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <h1 className="text-3xl font-bold text-white mb-2">Reports</h1>
        <p className="text-slate-400">
          View and download your past bias analysis reports.
        </p>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
      >
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-20 text-center">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-500/20 to-violet-500/20 flex items-center justify-center mb-6">
              <FileText className="w-8 h-8 text-indigo-400" />
            </div>
            <h3 className="text-xl font-semibold text-white mb-2">
              No reports yet
            </h3>
            <p className="text-slate-400 max-w-md mb-6">
              Run your first bias analysis to generate a report. Reports are
              created automatically when you complete an analysis.
            </p>
            <div className="flex gap-3">
              <Link href="/dashboard/analyze">
                <Button variant="gradient">
                  New Analysis <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </Link>
              <Link href="/dashboard/demo">
                <Button variant="outline">Try Demo Dataset</Button>
              </Link>
            </div>
            <div className="flex items-center gap-2 mt-8 text-sm text-slate-500">
              <Clock className="w-4 h-4" />
              <span>Reports are stored locally in your browser</span>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
