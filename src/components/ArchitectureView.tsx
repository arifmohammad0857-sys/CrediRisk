import React, { useState } from "react";
import { Download } from "lucide-react";
import type { TrainedCreditSuite } from "../ml/creditModel";
import { downloadMiniProjectReportPdf } from "../utils/generateReportPdf";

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
  const [studentName, setStudentName] = useState("");
  const [rollNo, setRollNo] = useState("");
  const [coordinatorName, setCoordinatorName] = useState("");
  const [coordinatorDesignation, setCoordinatorDesignation] = useState("");
  const [supervisorName, setSupervisorName] = useState("");
  const [institutionName, setInstitutionName] = useState("");
  const [departmentName, setDepartmentName] = useState("");
  const [reportMonthYear, setReportMonthYear] = useState("November, 2026");

  const total = suite.dataset.length;
  const defaults = suite.dataset.filter((r) => r.defaulted === 1).length;
  const nonDefaults = total - defaults;
  const rf = suite.evaluations.random_forest;

  const handleDownloadPdf = () => {
    downloadMiniProjectReportPdf(suite, {
      studentName,
      rollNo,
      coordinatorName,
      coordinatorDesignation,
      supervisorName,
      institutionName,
      departmentName,
      reportMonthYear,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 tracking-tight">
            Project Report Builder, Architecture & Viva Reference
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            End-to-end ML pipeline, dataset profile, and downloadable project report template.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadPdf}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-blue-700 text-white rounded-md hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Download Report (.pdf)</span>
        </button>
      </div>

      {/* Optional Project Report Metadata Form */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="border-b border-slate-100 pb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              AI-POWERED CREDIT RISK & LOAN DELINQUENCY PREDICTION SYSTEM
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Optional metadata fields included when exporting the PDF report
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div>
            <label htmlFor="rep-student" className="block font-medium text-slate-700 mb-1">
              Student Name
            </label>
            <input
              id="rep-student"
              type="text"
              placeholder="e.g. Student Name"
              value={studentName}
              onChange={(e) => setStudentName(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          <div>
            <label htmlFor="rep-roll" className="block font-medium text-slate-700 mb-1">
              Roll Number
            </label>
            <input
              id="rep-roll"
              type="text"
              placeholder="e.g. Roll No."
              value={rollNo}
              onChange={(e) => setRollNo(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          <div>
            <label htmlFor="rep-dept" className="block font-medium text-slate-700 mb-1">
              Department
            </label>
            <input
              id="rep-dept"
              type="text"
              placeholder="Department of CSE"
              value={departmentName}
              onChange={(e) => setDepartmentName(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          <div>
            <label htmlFor="rep-inst" className="block font-medium text-slate-700 mb-1">
              Institution / University
            </label>
            <input
              id="rep-inst"
              type="text"
              placeholder="Institution / University"
              value={institutionName}
              onChange={(e) => setInstitutionName(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          <div>
            <label htmlFor="rep-coord" className="block font-medium text-slate-700 mb-1">
              Faculty Coordinator
            </label>
            <input
              id="rep-coord"
              type="text"
              placeholder="Coordinator Name"
              value={coordinatorName}
              onChange={(e) => setCoordinatorName(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          <div>
            <label htmlFor="rep-sup" className="block font-medium text-slate-700 mb-1">
              Project Supervisor
            </label>
            <input
              id="rep-sup"
              type="text"
              placeholder="Supervisor Name"
              value={supervisorName}
              onChange={(e) => setSupervisorName(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          <div>
            <label htmlFor="rep-desig" className="block font-medium text-slate-700 mb-1">
              Designation
            </label>
            <input
              id="rep-desig"
              type="text"
              placeholder="Assistant Professor"
              value={coordinatorDesignation}
              onChange={(e) => setCoordinatorDesignation(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          <div>
            <label htmlFor="rep-date" className="block font-medium text-slate-700 mb-1">
              Month & Year
            </label>
            <input
              id="rep-date"
              type="text"
              value={reportMonthYear}
              onChange={(e) => setReportMonthYear(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>
        </div>
      </section>

      {/* Academic Abstract & Dataset Profile */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">
            Problem Statement & Objectives
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Lenders face high default losses from manual credit screening, while borrowers rarely understand why an application is rejected or how to qualify. This system solves both sides: it benchmarks supervised ML classifiers for delinquency risk and gives borrowers a transparent, step-by-step approval and debt-clearance roadmap.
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
