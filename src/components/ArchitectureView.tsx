import React from "react";
import { Download } from "lucide-react";
import type { TrainedCreditSuite } from "../ml/creditModel";

interface ArchitectureViewProps {
  suite: TrainedCreditSuite;
}

const PIPELINE_STAGES = [
  {
    step: "01. Ingestion & Cleaning",
    detail:
      "Reads structured borrower records (CSV or live form), applies median imputation for numeric nulls, and derives Loan-to-Income ratios.",
  },
  {
    step: "02. Standardization & Split",
    detail:
      "Applies Z-score feature scaling (StandardScaler) and performs a stratified 80/20 train-test split to preserve default class ratios.",
  },
  {
    step: "03. Supervised ML Training",
    detail:
      "Fits both a Logistic Regression baseline (L2-regularized gradient descent) and a 21-tree Random Forest Ensemble with optional class balancing.",
  },
  {
    step: "04. Quantitative Evaluation",
    detail:
      "Computes holdout Accuracy, Precision, Recall, F1-Score, Confusion Matrix, and ROC-AUC alongside counterfactual borrower approval steps.",
  },
  {
    step: "05. GenAI Risk Storytelling",
    detail:
      "Sends borrower metrics and ML risk drivers to Gemini on the server to produce structured underwriting decisions and debt-clearance steps.",
  },
];

const VIVA_POINTS = [
  {
    q: "Why use Random Forest and Logistic Regression instead of Deep Learning?",
    a: "Tabular financial records have structured features where tree ensembles and linear baselines train in milliseconds, avoid overfitting on medium datasets, and remain interpretable for banking audits.",
  },
  {
    q: "Why evaluate Recall and ROC-AUC alongside Accuracy?",
    a: "In loan delinquency datasets, defaults are the minority class. Missing a risky borrower (False Negative) carries high financial loss, so Recall, F1-Score, and ROC-AUC are critical.",
  },
  {
    q: "What happens when Class Balancing is enabled in Model Evaluation?",
    a: "Higher weight is assigned to minority default samples during training (inverse class frequency), increasing Recall on risky loans at a controlled trade-off in Precision.",
  },
  {
    q: "How does Generative AI add value without replacing the ML model?",
    a: "The ML model produces deterministic probability scores and feature impacts, while Gemini translates those quantitative drivers into a plain-language underwriting memo and borrower qualification checklist.",
  },
];

export const ArchitectureView: React.FC<ArchitectureViewProps> = ({
  suite,
}) => {
  const total = suite.dataset.length;
  const defaults = suite.dataset.filter((r) => r.defaulted === 1).length;
  const nonDefaults = total - defaults;
  const rf = suite.evaluations.random_forest;
  const lr = suite.evaluations.logistic_regression;

  const handleDownloadSynopsis = () => {
    const text = `PROJECT SYNOPSIS — CSE 7th Semester Mini Project
============================================================
Title: CrediRisk — AI-Powered Credit Risk & Loan Delinquency Prediction System
Submitted by: Arif Mohammad (CSE, Semester 7)
Domain: Machine Learning, Data Analytics & Generative AI

1. PROBLEM STATEMENT
Financial institutions and everyday borrowers lack transparent tools that both predict loan default risk accurately and explain actionable steps to qualify for approval and clear debt faster.

2. OBJECTIVES
- Perform Exploratory Data Analysis (EDA) and Z-score preprocessing on structured loan records.
- Train and benchmark Logistic Regression and Random Forest models using an 80/20 stratified split.
- Provide counterfactual guidance ("How to Achieve Loan Approval") and an accelerated EMI payoff simulator.
- Generate plain-language underwriting and collections briefs using Gemini AI.

3. DATASET & PREPROCESSING SUMMARY
- Active Records: ${total} (${nonDefaults} Non-Default, ${defaults} Default)
- Train / Holdout Split: ${rf.trainCount} Training / ${rf.testCount} Testing
- Features (8): Credit Score, Debt-to-Income Ratio, Past Delinquencies, Credit Utilization, Loan-to-Income Ratio, Employment Tenure, Annual Income, Loan Amount.
- Class Balancing: ${suite.classBalanced ? "Enabled (Inverse Class Frequency Weighting)" : "Standard Unweighted"}

4. LIVE BENCHMARK RESULTS (Holdout Test Set)
- Random Forest Ensemble: Accuracy ${(rf.accuracy * 100).toFixed(1)}%, Precision ${(rf.precision * 100).toFixed(1)}%, Recall ${(rf.recall * 100).toFixed(1)}%, F1 ${(rf.f1Score * 100).toFixed(1)}%, ROC-AUC ${rf.rocAuc.toFixed(3)}
- Logistic Regression:    Accuracy ${(lr.accuracy * 100).toFixed(1)}%, Precision ${(lr.precision * 100).toFixed(1)}%, Recall ${(lr.recall * 100).toFixed(1)}%, F1 ${(lr.f1Score * 100).toFixed(1)}%, ROC-AUC ${lr.rocAuc.toFixed(3)}
`;

    const blob = new Blob([text], { type: "text/plain;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "CrediRisk_Project_Synopsis.txt";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 tracking-tight">
            Project Synopsis, Architecture & Viva Reference
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Arif Mohammad · CSE Sem 7 Mini Project · AI/ML & Financial Data Analytics
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadSynopsis}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Download Synopsis (.txt)</span>
        </button>
      </div>

      {/* Academic Abstract & Dataset Profile */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">
            Problem Statement & Objectives
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Lenders face high default losses from manual credit screening, while borrowers rarely understand why an application is rejected or how to qualify. CrediRisk solves both sides: it benchmarks supervised ML classifiers for delinquency risk and gives borrowers a transparent, step-by-step approval and debt-clearance roadmap.
          </p>
          <ul className="space-y-1 text-xs text-slate-700 list-disc pl-4">
            <li>Automated EDA, median imputation, and Z-score feature scaling</li>
            <li>Side-by-side Random Forest vs. Logistic Regression evaluation with threshold tuning</li>
            <li>Counterfactual approval solver + EMI accelerated repayment simulator</li>
            <li>Gemini-powered underwriting and borrower action brief</li>
          </ul>
        </section>

        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">
            Active Dataset Profile
          </h3>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="border border-slate-200 rounded-md p-3">
              <div className="text-slate-500">Total Records</div>
              <div className="text-lg font-semibold font-mono tabular-nums text-slate-900 mt-0.5">
                {total}
              </div>
            </div>
            <div className="border border-slate-200 rounded-md p-3">
              <div className="text-slate-500">Class Split</div>
              <div className="text-sm font-semibold font-mono tabular-nums text-slate-900 mt-1">
                {nonDefaults} Safe / {defaults} Default
              </div>
            </div>
            <div className="border border-slate-200 rounded-md p-3">
              <div className="text-slate-500">Train / Test Split</div>
              <div className="text-sm font-semibold font-mono tabular-nums text-slate-900 mt-1">
                {rf.trainCount} / {rf.testCount} (80/20)
              </div>
            </div>
            <div className="border border-slate-200 rounded-md p-3">
              <div className="text-slate-500">Input Features</div>
              <div className="text-sm font-semibold font-mono tabular-nums text-slate-900 mt-1">
                8 Numeric + Purpose
              </div>
            </div>
          </div>
        </section>
      </div>

      <section className="bg-white border border-slate-200 rounded-lg p-5">
        <h3 className="text-sm font-semibold text-slate-900 mb-4">
          Five-Stage Processing Pipeline
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          {PIPELINE_STAGES.map((stage) => (
            <div
              key={stage.step}
              className="border border-slate-200 rounded-md p-3.5 bg-slate-50/50 space-y-1.5"
            >
              <div className="text-xs font-semibold text-blue-700">
                {stage.step}
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                {stage.detail}
              </p>
            </div>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">
            CSV Input Schema (For Batch Upload)
          </h3>
          <p className="text-xs text-slate-600">
            Download the sample template in Portfolio Screener or upload any CSV with at least 10 rows containing these headers:
          </p>
          <div className="bg-slate-900 text-slate-100 rounded-md p-3.5 text-xs font-mono overflow-x-auto leading-relaxed">
            id,applicant_name,annual_income,loan_amount,credit_score,dti_ratio,employment_years,past_delinquencies,credit_utilization,loan_purpose,defaulted
          </div>
          <p className="text-xs text-slate-500">
            Required columns: <span className="font-mono">annual_income</span>,{" "}
            <span className="font-mono">loan_amount</span>,{" "}
            <span className="font-mono">credit_score</span>,{" "}
            <span className="font-mono">dti_ratio</span>.
          </p>
        </section>

        <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">
            Key Viva Defense Questions
          </h3>
          <div className="divide-y divide-slate-100">
            {VIVA_POINTS.map((item) => (
              <div key={item.q} className="py-2.5 first:pt-0 last:pb-0">
                <div className="text-xs font-semibold text-slate-900">
                  {item.q}
                </div>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  {item.a}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
