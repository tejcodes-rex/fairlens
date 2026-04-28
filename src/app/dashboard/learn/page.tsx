"use client";

import React from "react";
import { motion } from "framer-motion";
import { BookOpen } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import {
  Accordion,
  AccordionItem,
  AccordionTrigger,
  AccordionContent,
} from "@/components/ui/accordion";

const container = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.06 } },
};

const item = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 0.35 } },
};

export default function LearnPage() {
  return (
    <motion.div
      variants={container}
      initial="hidden"
      animate="show"
      className="max-w-3xl mx-auto space-y-8"
    >
      {/* Header */}
      <motion.div variants={item} className="flex items-center gap-4">
        <div className="flex items-center justify-center w-12 h-12 rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-600 shadow-lg shadow-cyan-500/25">
          <BookOpen className="w-6 h-6 text-white" />
        </div>
        <div>
          <h2 className="text-2xl font-bold text-white">
            Understanding AI Bias
          </h2>
          <p className="text-white/50 text-sm mt-0.5">
            Learn about fairness in machine learning and how FairLens helps
          </p>
        </div>
      </motion.div>

      <motion.div variants={item}>
        <Card>
          <CardContent className="p-6 sm:p-8">
            <Accordion type="single" collapsible className="w-full">
              {/* 1 */}
              <AccordionItem value="what-is-bias">
                <AccordionTrigger className="text-base">
                  What is AI Bias?
                </AccordionTrigger>
                <AccordionContent>
                  <div className="space-y-3 text-white/60 leading-relaxed">
                    <p>
                      AI bias refers to systematic and unfair discrimination that
                      occurs when an artificial intelligence system produces
                      results that favor or disadvantage particular groups of
                      people based on characteristics such as race, gender, age,
                      or socioeconomic status.
                    </p>
                    <p>
                      Bias can enter AI systems at many stages: through biased
                      training data, flawed feature selection, inappropriate
                      model choices, or biased interpretation of results. Even
                      well-intentioned systems can perpetuate or amplify existing
                      societal inequalities.
                    </p>
                    <p>
                      It is important to understand that AI systems do not create
                      bias from nothing. They learn patterns from historical
                      data, which often reflects decades of human decision-making
                      that may have been discriminatory. The danger is that AI
                      systems can scale these biases to affect millions of
                      decisions quickly and without human oversight.
                    </p>
                  </div>
                </AccordionContent>
              </AccordionItem>

              {/* 2 */}
              <AccordionItem value="types">
                <AccordionTrigger className="text-base">
                  Types of Bias in Machine Learning
                </AccordionTrigger>
                <AccordionContent>
                  <div className="space-y-4 text-white/60 leading-relaxed">
                    <div>
                      <h4 className="text-white font-medium mb-1">
                        Selection Bias
                      </h4>
                      <p>
                        Occurs when the training data does not accurately
                        represent the population the model will serve. For
                        example, a hiring model trained only on data from one
                        region may not perform fairly for applicants from other
                        backgrounds.
                      </p>
                    </div>
                    <div>
                      <h4 className="text-white font-medium mb-1">
                        Measurement Bias
                      </h4>
                      <p>
                        Arises when the features or labels used for training are
                        measured differently across groups. For example, using
                        arrest records as a proxy for criminal behavior
                        introduces bias because policing practices vary by
                        neighborhood.
                      </p>
                    </div>
                    <div>
                      <h4 className="text-white font-medium mb-1">
                        Aggregation Bias
                      </h4>
                      <p>
                        Happens when a single model is used for groups that
                        actually have different underlying data patterns. A model
                        averaging across groups may perform well overall but
                        poorly for each individual group.
                      </p>
                    </div>
                    <div>
                      <h4 className="text-white font-medium mb-1">
                        Representation Bias
                      </h4>
                      <p>
                        Occurs when certain groups are under- or
                        over-represented in the training data, leading the model
                        to learn skewed patterns that disadvantage
                        underrepresented groups.
                      </p>
                    </div>
                    <div>
                      <h4 className="text-white font-medium mb-1">
                        Historical Bias
                      </h4>
                      <p>
                        Exists when the training data accurately reflects the
                        real world, but the real world itself contains
                        discrimination. The model then learns and perpetuates
                        these historical inequities.
                      </p>
                    </div>
                    <div>
                      <h4 className="text-white font-medium mb-1">
                        Proxy Discrimination
                      </h4>
                      <p>
                        Occurs when seemingly neutral features (such as zip
                        code or university attended) are strongly correlated with
                        protected attributes and effectively serve as proxies
                        for discrimination.
                      </p>
                    </div>
                  </div>
                </AccordionContent>
              </AccordionItem>

              {/* 3 */}
              <AccordionItem value="metrics">
                <AccordionTrigger className="text-base">
                  Understanding Fairness Metrics
                </AccordionTrigger>
                <AccordionContent>
                  <div className="space-y-4 text-white/60 leading-relaxed">
                    <div>
                      <h4 className="text-white font-medium mb-1">
                        Statistical Parity Difference (SPD)
                      </h4>
                      <p>
                        Measures the difference in positive outcome rates between
                        the least and most favored groups. A value of 0 means
                        perfect parity. The generally accepted fair range is
                        -0.1 to +0.1. FairLens computes this as the difference
                        between the unprivileged and privileged group positive
                        rates.
                      </p>
                    </div>
                    <div>
                      <h4 className="text-white font-medium mb-1">
                        Disparate Impact Ratio (DIR)
                      </h4>
                      <p>
                        The ratio of the positive outcome rate of the unprivileged
                        group to the privileged group. Under the EEOC
                        four-fifths rule, a ratio below 0.8 indicates adverse
                        impact. The fair range is 0.8 to 1.25.
                      </p>
                    </div>
                    <div>
                      <h4 className="text-white font-medium mb-1">
                        Equal Opportunity Difference
                      </h4>
                      <p>
                        Compares the true positive rates across groups. It
                        measures whether qualified individuals from different
                        groups have the same chance of receiving a positive
                        outcome. This metric requires a ground-truth column
                        and is displayed as N/A when unavailable.
                      </p>
                    </div>
                    <div>
                      <h4 className="text-white font-medium mb-1">
                        Overall Bias Score
                      </h4>
                      <p>
                        FairLens computes a composite score from 0 to 100 by
                        combining the SPD, DIR, and maximum group gap, weighted
                        at 35%, 35%, and 30% respectively. Scores are categorized
                        as Low (0-25), Medium (26-50), High (51-75), or
                        Critical (76-100).
                      </p>
                    </div>
                  </div>
                </AccordionContent>
              </AccordionItem>

              {/* 4 */}
              <AccordionItem value="impact">
                <AccordionTrigger className="text-base">
                  Real-World Impact of Biased AI
                </AccordionTrigger>
                <AccordionContent>
                  <div className="space-y-4 text-white/60 leading-relaxed">
                    <div>
                      <h4 className="text-white font-medium mb-1">
                        Hiring and Recruitment
                      </h4>
                      <p>
                        Amazon developed an AI recruiting tool that
                        systematically downgraded resumes containing the word
                        &quot;women&apos;s&quot; because it was trained on
                        historically male-dominated hiring data. The project was
                        ultimately scrapped.
                      </p>
                    </div>
                    <div>
                      <h4 className="text-white font-medium mb-1">
                        Criminal Justice
                      </h4>
                      <p>
                        The COMPAS recidivism prediction system was found to
                        produce significantly higher false positive rates for
                        Black defendants compared to white defendants, meaning
                        Black individuals were more likely to be incorrectly
                        flagged as high risk.
                      </p>
                    </div>
                    <div>
                      <h4 className="text-white font-medium mb-1">
                        Healthcare
                      </h4>
                      <p>
                        A widely used healthcare algorithm was found to
                        systematically underestimate the health needs of Black
                        patients. The algorithm used healthcare spending as a
                        proxy for health needs, but because Black patients had
                        less access to care, their spending was lower even when
                        they were equally or more sick.
                      </p>
                    </div>
                    <div>
                      <h4 className="text-white font-medium mb-1">
                        Lending and Finance
                      </h4>
                      <p>
                        Studies have shown that algorithmic lending systems can
                        charge higher interest rates to minority borrowers even
                        when controlling for creditworthiness, perpetuating
                        wealth inequality.
                      </p>
                    </div>
                  </div>
                </AccordionContent>
              </AccordionItem>

              {/* 5 */}
              <AccordionItem value="mitigate">
                <AccordionTrigger className="text-base">
                  How to Mitigate AI Bias
                </AccordionTrigger>
                <AccordionContent>
                  <div className="space-y-4 text-white/60 leading-relaxed">
                    <div>
                      <h4 className="text-white font-medium mb-1">
                        1. Audit Your Data
                      </h4>
                      <p>
                        Examine your training data for representation gaps,
                        label quality, and proxy features. Use tools like
                        FairLens to quantify disparities before building models.
                      </p>
                    </div>
                    <div>
                      <h4 className="text-white font-medium mb-1">
                        2. Use Pre-processing Techniques
                      </h4>
                      <p>
                        Apply re-sampling, re-weighting, or data augmentation to
                        balance representation. Remove or transform proxy
                        features that are highly correlated with protected
                        attributes.
                      </p>
                    </div>
                    <div>
                      <h4 className="text-white font-medium mb-1">
                        3. In-processing Constraints
                      </h4>
                      <p>
                        Incorporate fairness constraints directly into the
                        training objective. Techniques like adversarial debiasing
                        train the model to be accurate while preventing it from
                        relying on protected attributes.
                      </p>
                    </div>
                    <div>
                      <h4 className="text-white font-medium mb-1">
                        4. Post-processing Calibration
                      </h4>
                      <p>
                        After training, adjust decision thresholds per group to
                        equalize outcomes. Methods like calibrated equalized odds
                        can balance true positive and false positive rates across
                        groups.
                      </p>
                    </div>
                    <div>
                      <h4 className="text-white font-medium mb-1">
                        5. Continuous Monitoring
                      </h4>
                      <p>
                        Bias can emerge or shift as data distributions change
                        over time. Establish regular audit schedules, set up
                        automated fairness alerts, and maintain human oversight
                        in high-stakes decisions.
                      </p>
                    </div>
                    <div>
                      <h4 className="text-white font-medium mb-1">
                        6. Diverse Teams and Stakeholders
                      </h4>
                      <p>
                        Include diverse perspectives in the development,
                        evaluation, and deployment process. Engage affected
                        communities and domain experts to identify potential
                        harms that technical metrics alone may miss.
                      </p>
                    </div>
                  </div>
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </CardContent>
        </Card>
      </motion.div>
    </motion.div>
  );
}
