import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Plus,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import {
  calculateLoanPayoffPlan,
  computeLoanApprovalPath,
  estimateInterestRate,
  predictApplicant,
  type BorrowerInput,
  type LoanPurpose,
  type ModelType,
  type TrainedCreditSuite,
} from "../ml/creditModel";

interface AiRiskBrief {
  executiveSummary: string;
  underwritingDecision: string;
  recommendedTerms: string[];
  applicantActionPlan?: string[];
  collectionsStrategy: string;
}

interface PredictorViewProps {
  suite: TrainedCreditSuite;
  modelType: ModelType;
  onModelTypeChange: (m: ModelType) => void;
  onSaveApplicant: (input: BorrowerInput, applicantName: string) => void;
  onOpenClearanceGuide: () => void;
}

const PRESETS: Array<{
  label: string;
  name: string;
  tenureYears: number;
  data: BorrowerInput;
}> = [
  {
    label: "Working Family",
    name: "Ananya Deshmukh",
    tenureYears: 5,
    data: {
      annualIncome: 84000,
      loanAmount: 18000,
      creditScore: 760,
      dtiRatio: 16,
      employmentYears: 7,
      pastDelinquencies: 0,
      creditUtilization: 22,
      loanPurpose: "Home Improvement",
    },
  },
  {
    label: "Young Graduate",
    name: "Rohan Kulkarni",
    tenureYears: 4,
    data: {
      annualIncome: 46000,
      loanAmount: 16000,
      creditScore: 660,
      dtiRatio: 30,
      employmentYears: 2,
      pastDelinquencies: 0,
      creditUtilization: 48,
      loanPurpose: "Education",
    },
  },
  {
    label: "Senior / Retiree",
    name: "Suresh Iyer",
    tenureYears: 3,
    data: {
      annualIncome: 54000,
      loanAmount: 12000,
      creditScore: 735,
      dtiRatio: 14,
      employmentYears: 12,
      pastDelinquencies: 0,
      creditUtilization: 18,
      loanPurpose: "Home Improvement",
    },
  },
  {
    label: "Needs Improvement",
    name: "Vikram Nair",
    tenureYears: 5,
    data: {
      annualIncome: 36000,
      loanAmount: 26000,
      creditScore: 550,
      dtiRatio: 46,
      employmentYears: 1,
      pastDelinquencies: 2,
      creditUtilization: 82,
      loanPurpose: "Debt Consolidation",
    },
  },
];

const PURPOSES: LoanPurpose[] = [
  "Debt Consolidation",
  "Home Improvement",
  "Small Business",
  "Education",
  "Auto Purchase",
];

const FAQS = [
  {
    q: "Does checking my loan eligibility here hurt my credit score?",
    a: "No. This is a safe educational and advisory check that estimates your approval likelihood from the numbers you enter. Nothing is sent to credit bureaus.",
  },
  {
    q: "What credit score do most banks look for?",
    a: "A score of 700 or higher usually qualifies for easy approval and lower interest rates. Between 620 and 699 is borderline—lowering credit card balances or reducing the loan amount can help you qualify.",
  },
  {
    q: "What is Debt-to-Income (DTI) in simple words?",
    a: "It is the share of your monthly income already going toward existing loan EMIs or credit card minimums. Keeping existing EMIs below 30% of your income makes loan approval and repayment much easier.",
  },
  {
    q: "How can I clear my loan faster without straining my monthly budget?",
    a: "Even adding $50 to $100 extra per month goes straight toward your principal balance, cutting months off your repayment timeline and reducing total interest.",
  },
];

export const PredictorView: React.FC<PredictorViewProps> = ({
  suite,
  modelType,
  onModelTypeChange,
  onSaveApplicant,
  onOpenClearanceGuide,
}) => {
  const [applicantName, setApplicantName] = useState(PRESETS[1].name);
  const [input, setInput] = useState<BorrowerInput>(PRESETS[1].data);
  const [tenureYears, setTenureYears] = useState<number>(PRESETS[1].tenureYears);
  const [extraMonthly, setExtraMonthly] = useState<number>(75);
  const [brief, setBrief] = useState<AiRiskBrief | null>(null);
  const [briefLoading, setBriefLoading] = useState(false);
  const [briefError, setBriefError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [familyImgFailed, setFamilyImgFailed] = useState(false);

  const prediction = useMemo(
    () => predictApplicant(suite, input, modelType),
    [suite, input, modelType]
  );

  const approvalPath = useMemo(
    () => computeLoanApprovalPath(suite, input, modelType),
    [suite, input, modelType]
  );

  const estimatedRate = useMemo(
    () => estimateInterestRate(input.creditScore),
    [input.creditScore]
  );

  const payoffPlan = useMemo(
    () =>
      calculateLoanPayoffPlan(
        input.loanAmount,
        estimatedRate,
        tenureYears,
        extraMonthly
      ),
    [input.loanAmount, estimatedRate, tenureYears, extraMonthly]
  );

  const monthlyIncome = Math.max(1, Math.round(input.annualIncome / 12));
  const newEmiSharePct = Math.round((payoffPlan.monthlyEmi / monthlyIncome) * 100);
  const totalDebtSharePct = Math.round(input.dtiRatio + newEmiSharePct);

  const handleApplyApprovalPlan = () => {
    setInput(approvalPath.simulatedInput);
    setBrief(null);
    setBriefError(null);
    setSavedNotice(false);
  };

  const updateField = <K extends keyof BorrowerInput>(
    key: K,
    value: BorrowerInput[K]
  ) => {
    setInput((prev) => ({ ...prev, [key]: value }));
    setBrief(null);
    setBriefError(null);
    setSavedNotice(false);
  };

  const applyPreset = (preset: (typeof PRESETS)[number]) => {
    setApplicantName(preset.name);
    setInput(preset.data);
    setTenureYears(preset.tenureYears);
    setBrief(null);
    setBriefError(null);
    setSavedNotice(false);
  };

  const handleGenerateBrief = async () => {
    setBriefLoading(true);
    setBriefError(null);
    try {
      const response = await fetch("/api/risk-brief", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          applicant: input,
          prediction: {
            modelLabel: prediction.modelLabel,
            probabilityPct: prediction.probabilityPct,
            riskTier: prediction.riskTier,
            topDrivers: prediction.contributions.slice(0, 5),
          },
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Unable to generate AI risk brief.");
      }
      setBrief(data as AiRiskBrief);
    } catch (err: unknown) {
      setBriefError(
        err instanceof Error ? err.message : "Failed to reach AI brief endpoint."
      );
    } finally {
      setBriefLoading(false);
    }
  };

  const handleSave = () => {
    onSaveApplicant(input, applicantName.trim() || "Walk-in Applicant");
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 3000);
  };

  const scrollToChecker = () => {
    document
      .getElementById("loan-checker")
      ?.scrollIntoView({ behavior: "smooth" });
  };

  const verdict =
    prediction.riskTier === "High Risk"
      ? {
          headline: "High Chance of Rejection",
          subtext:
            "Follow the clearance steps below before applying to qualify safely.",
          box: "bg-red-50 border-red-200 text-red-950",
          bar: "bg-red-600",
          icon: <ShieldAlert className="w-6 h-6 text-red-600 shrink-0" />,
        }
      : prediction.riskTier === "Moderate Risk"
      ? {
          headline: "Borderline — Easy Improvements Available",
          subtext:
            "You are close to standard approval. Small changes below can qualify you.",
          box: "bg-amber-50 border-amber-200 text-amber-950",
          bar: "bg-amber-500",
          icon: <AlertTriangle className="w-6 h-6 text-amber-600 shrink-0" />,
        }
      : {
          headline: "Strong Chance of Approval",
          subtext:
            "Your profile meets standard lending safety limits. Check your monthly EMI plan below.",
          box: "bg-emerald-50 border-emerald-200 text-emerald-950",
          bar: "bg-emerald-600",
          icon: <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />,
        };

  const maxAbsImpact = Math.max(
    ...prediction.contributions.map((c) => Math.abs(c.impactPct)),
    5
  );

  return (
    <div className="space-y-14">
      {/* 1. Editorial Hero Section */}
      <section className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-5 py-2">
            <p className="text-sm font-medium text-blue-700">
              Clear Loan Eligibility & Repayment Advisor
            </p>
            <h1 className="text-3xl sm:text-[2.65rem] font-bold text-slate-900 tracking-tight leading-[1.15] text-balance">
              Know if your loan will be approved, and see how to clear it smoothly.
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-xl">
              Built to be easy for every age—from first-time students and working families to retirees. Check your monthly payment, approval chances, and a step-by-step plan to pay off your loan debt-free.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-1">
              <button
                type="button"
                onClick={scrollToChecker}
                className="px-5 py-3 text-sm font-semibold bg-blue-700 text-white rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Check My Loan Now
              </button>
              <button
                type="button"
                onClick={onOpenClearanceGuide}
                className="px-4 py-3 text-sm font-medium text-slate-700 hover:text-slate-900 underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Read Debt Clearance Guide
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[280px] rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
              {!heroImgFailed ? (
                <img
                  src="/src/assets/images/hero_loan_planning_1795968843091.jpg"
                  alt="Advisor reviewing household loan eligibility and financial schedule in a sunlit office"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center p-8 bg-gradient-to-br from-slate-100 to-slate-200 text-slate-700 text-sm font-medium">
                  Loan Planning & Eligibility Assessment
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Full-Width 4-Column Capability Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
            <div className="text-xs font-semibold text-blue-700 font-mono">01.</div>
            <div className="text-sm font-semibold text-slate-900">
              Instant Approval Check
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              See your likelihood of approval in seconds without affecting your credit bureau score.
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
            <div className="text-xs font-semibold text-blue-700 font-mono">02.</div>
            <div className="text-sm font-semibold text-slate-900">
              Monthly Budget Comfort
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Know your exact monthly installment and how much of your income remains free.
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
            <div className="text-xs font-semibold text-blue-700 font-mono">03.</div>
            <div className="text-sm font-semibold text-slate-900">
              Exact Steps to Qualify
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              If your application is borderline, see the exact score or debt targets needed to pass.
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
            <div className="text-xs font-semibold text-blue-700 font-mono">04.</div>
            <div className="text-sm font-semibold text-slate-900">
              Early Loan Clearance
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Simulate small extra monthly payments to finish months earlier and save interest.
            </p>
          </div>
        </div>
      </section>

      {/* 2. Interactive Loan & EMI Checker */}
      <section id="loan-checker" className="space-y-6 scroll-mt-20">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
              Step-by-Step Loan & Repayment Checker
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Enter your details below or tap an example profile to see instant results.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-500 mr-1">
              Try an example:
            </span>
            {PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => applyPreset(preset)}
                className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-md text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Form */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-semibold text-slate-900">
                1. Your Basic Details
              </h3>
              <span className="text-xs text-slate-500 font-mono tabular-nums">
                Est. Income ${monthlyIncome.toLocaleString()}/mo
              </span>
            </div>

            <div className="space-y-4">
              <div>
                <label
                  htmlFor="applicant-name"
                  className="block text-sm font-medium text-slate-800 mb-1"
                >
                  Full Name
                </label>
                <input
                  id="applicant-name"
                  type="text"
                  value={applicantName}
                  onChange={(e) => setApplicantName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="annual-income"
                    className="block text-sm font-medium text-slate-800 mb-1"
                  >
                    Yearly Income ($)
                  </label>
                  <input
                    id="annual-income"
                    type="number"
                    min={10000}
                    max={500000}
                    step={1000}
                    value={input.annualIncome}
                    onChange={(e) =>
                      updateField(
                        "annualIncome",
                        Math.max(1000, Number(e.target.value) || 0)
                      )
                    }
                    className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                  <p className="text-xs text-slate-500 mt-1">
                    Salary, business, or pension per year
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="loan-amount"
                    className="block text-sm font-medium text-slate-800 mb-1"
                  >
                    Loan Needed ($)
                  </label>
                  <input
                    id="loan-amount"
                    type="number"
                    min={1000}
                    max={250000}
                    step={500}
                    value={input.loanAmount}
                    onChange={(e) =>
                      updateField(
                        "loanAmount",
                        Math.max(500, Number(e.target.value) || 0)
                      )
                    }
                    className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                  <p className="text-xs text-slate-500 mt-1">
                    Amount you plan to borrow
                  </p>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-sm mb-1">
                  <label htmlFor="tenure-years" className="font-medium text-slate-800">
                    Repayment Period
                  </label>
                  <span className="font-mono tabular-nums font-semibold text-slate-900">
                    {tenureYears} {tenureYears === 1 ? "Year" : "Years"} ({tenureYears * 12} months)
                  </span>
                </div>
                <input
                  id="tenure-years"
                  type="range"
                  min={1}
                  max={10}
                  step={1}
                  value={tenureYears}
                  onChange={(e) => setTenureYears(Number(e.target.value))}
                  className="w-full accent-blue-700 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-sm mb-1">
                  <label htmlFor="credit-score" className="font-medium text-slate-800">
                    Credit Score
                  </label>
                  <span className="font-mono tabular-nums font-semibold text-slate-900">
                    {input.creditScore}
                  </span>
                </div>
                <input
                  id="credit-score"
                  type="range"
                  min={350}
                  max={850}
                  step={5}
                  value={input.creditScore}
                  onChange={(e) => updateField("creditScore", Number(e.target.value))}
                  className="w-full accent-blue-700 cursor-pointer"
                />
                <p className="text-xs text-slate-500 mt-1">
                  700+ is considered strong; below 620 usually needs a few months of score repair.
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between text-sm mb-1">
                  <label htmlFor="dti-ratio" className="font-medium text-slate-800">
                    Existing Monthly Debt Payments
                  </label>
                  <span className="font-mono tabular-nums font-semibold text-slate-900">
                    {input.dtiRatio}% of income
                  </span>
                </div>
                <input
                  id="dti-ratio"
                  type="range"
                  min={2}
                  max={65}
                  step={1}
                  value={input.dtiRatio}
                  onChange={(e) => updateField("dtiRatio", Number(e.target.value))}
                  className="w-full accent-blue-700 cursor-pointer"
                />
                <p className="text-xs text-slate-500 mt-1">
                  Share of monthly income already going to rent, car loans, or card minimums.
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between text-sm mb-1">
                  <label htmlFor="credit-util" className="font-medium text-slate-800">
                    Credit Card Usage
                  </label>
                  <span className="font-mono tabular-nums font-semibold text-slate-900">
                    {input.creditUtilization}% of limit
                  </span>
                </div>
                <input
                  id="credit-util"
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={input.creditUtilization}
                  onChange={(e) =>
                    updateField("creditUtilization", Number(e.target.value))
                  }
                  className="w-full accent-blue-700 cursor-pointer"
                />
                <p className="text-xs text-slate-500 mt-1">
                  Keeping card balances below 30% helps approval significantly.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label
                    htmlFor="emp-years"
                    className="block text-xs font-medium text-slate-800 mb-1"
                  >
                    Work / Pension Yrs
                  </label>
                  <input
                    id="emp-years"
                    type="number"
                    min={0}
                    max={40}
                    step={0.5}
                    value={input.employmentYears}
                    onChange={(e) =>
                      updateField(
                        "employmentYears",
                        Math.max(0, Number(e.target.value) || 0)
                      )
                    }
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>

                <div>
                  <label
                    htmlFor="past-delinq"
                    className="block text-xs font-medium text-slate-800 mb-1"
                  >
                    Late Payments
                  </label>
                  <input
                    id="past-delinq"
                    type="number"
                    min={0}
                    max={10}
                    step={1}
                    value={input.pastDelinquencies}
                    onChange={(e) =>
                      updateField(
                        "pastDelinquencies",
                        Math.max(0, Math.round(Number(e.target.value) || 0))
                      )
                    }
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  />
                </div>

                <div>
                  <label
                    htmlFor="loan-purpose"
                    className="block text-xs font-medium text-slate-800 mb-1"
                  >
                    Loan Purpose
                  </label>
                  <select
                    id="loan-purpose"
                    value={input.loanPurpose}
                    onChange={(e) =>
                      updateField("loanPurpose", e.target.value as LoanPurpose)
                    }
                    className="w-full px-2.5 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                  >
                    {PURPOSES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Save to Screener List</span>
              </button>
              {savedNotice && (
                <span className="text-xs font-medium text-emerald-700">
                  Saved to Portfolio Screener
                </span>
              )}
            </div>
          </div>

          {/* Right Results Column */}
          <div className="lg:col-span-7 space-y-6">
            {/* Approval Verdict + Monthly EMI Summary */}
            <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    2. Your Eligibility & Monthly Payment Result
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Scored live using {prediction.modelLabel}
                  </p>
                </div>

                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
                  <button
                    type="button"
                    onClick={() => onModelTypeChange("random_forest")}
                    className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      modelType === "random_forest"
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Random Forest
                  </button>
                  <button
                    type="button"
                    onClick={() => onModelTypeChange("logistic_regression")}
                    className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      modelType === "logistic_regression"
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Logistic Regression
                  </button>
                </div>
              </div>

              <div className={`border rounded-xl p-5 ${verdict.box}`}>
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    {verdict.icon}
                    <div>
                      <div className="text-xs font-medium opacity-80">
                        {prediction.riskTier}
                      </div>
                      <div className="text-lg font-bold tracking-tight">
                        {verdict.headline}
                      </div>
                      <p className="text-xs opacity-90 mt-1 max-w-md">
                        {verdict.subtext}
                      </p>
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-xs font-medium opacity-80">
                      Default Risk Score
                    </div>
                    <div className="text-3xl font-bold font-mono tabular-nums tracking-tight">
                      {prediction.probabilityPct.toFixed(1)}%
                    </div>
                  </div>
                </div>

                <div className="mt-4 h-2 w-full bg-white/80 rounded-sm overflow-hidden">
                  <div
                    className={`h-full transition-all duration-200 ${verdict.bar}`}
                    style={{
                      width: `${Math.max(3, Math.min(100, prediction.probabilityPct))}%`,
                    }}
                  />
                </div>
              </div>

              {/* Monthly EMI & Budget Comfort Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="border border-slate-200 rounded-lg p-3.5">
                  <div className="text-xs text-slate-500">Estimated Monthly EMI</div>
                  <div className="text-xl font-semibold text-slate-900 font-mono tabular-nums mt-1">
                    ${payoffPlan.monthlyEmi.toLocaleString()}/mo
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5 font-mono tabular-nums">
                    Est. {estimatedRate.toFixed(1)}% p.a. · {tenureYears} yrs
                  </div>
                </div>
                <div className="border border-slate-200 rounded-lg p-3.5">
                  <div className="text-xs text-slate-500">Total Interest Cost</div>
                  <div className="text-xl font-semibold text-slate-900 font-mono tabular-nums mt-1">
                    ${payoffPlan.standardTotalInterest.toLocaleString()}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5 font-mono tabular-nums">
                    Total paid ${payoffPlan.standardTotalPayment.toLocaleString()}
                  </div>
                </div>
                <div className="border border-slate-200 rounded-lg p-3.5">
                  <div className="text-xs text-slate-500">Monthly Budget Load</div>
                  <div
                    className={`text-xl font-semibold font-mono tabular-nums mt-1 ${
                      totalDebtSharePct > 45
                        ? "text-red-700"
                        : totalDebtSharePct > 35
                        ? "text-amber-700"
                        : "text-emerald-700"
                    }`}
                  >
                    {totalDebtSharePct}%
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {totalDebtSharePct <= 35
                      ? "Comfortable budget fit"
                      : totalDebtSharePct <= 45
                      ? "Manageable, watch extras"
                      : "Stretched — lower loan or tenure"}
                  </div>
                </div>
              </div>

              {/* Simple Breakdown of What Helped / Hurt */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <h4 className="text-xs font-semibold text-slate-800">
                    What Influenced Your Result Most
                  </h4>
                  <span className="text-xs text-slate-500">
                    Red increases risk · Green helps approval
                  </span>
                </div>

                <div className="space-y-2.5">
                  {prediction.contributions.slice(0, 5).map((item) => {
                    const isRiskUp = item.impactPct >= 0;
                    const barPct = Math.min(
                      100,
                      (Math.abs(item.impactPct) / maxAbsImpact) * 100
                    );
                    return (
                      <div
                        key={item.key}
                        className="grid grid-cols-[155px_1fr_70px] items-center gap-3 text-xs"
                      >
                        <div className="truncate">
                          <span className="font-medium text-slate-800">
                            {item.feature}
                          </span>
                          <span className="text-slate-400 ml-1 font-mono">
                            ({item.valueLabel})
                          </span>
                        </div>

                        <div className="h-2 bg-slate-100 rounded-sm overflow-hidden flex items-center">
                          <div
                            className={`h-full rounded-sm transition-all duration-200 ${
                              isRiskUp ? "bg-red-500" : "bg-emerald-600"
                            }`}
                            style={{ width: `${Math.max(4, barPct)}%` }}
                          />
                        </div>

                        <div
                          className={`text-right font-mono tabular-nums font-medium ${
                            isRiskUp ? "text-red-700" : "text-emerald-700"
                          }`}
                        >
                          {isRiskUp ? "+" : ""}
                          {item.impactPct.toFixed(1)}%
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* 3. How to Qualify & Clear Your Loan */}
            <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    3. How to Qualify & Clear Your Loan Faster
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Actionable steps to get approved and finish paying your loan sooner.
                  </p>
                </div>

                {!approvalPath.alreadyEligible && approvalPath.steps.length > 0 && (
                  <button
                    type="button"
                    onClick={handleApplyApprovalPlan}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Apply Target Plan</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {approvalPath.alreadyEligible ? (
                <div className="border border-emerald-200 bg-emerald-50 rounded-lg p-4 text-xs text-emerald-900 flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold text-sm">
                      You already meet standard approval criteria
                    </div>
                    <p className="text-emerald-800 mt-1 leading-relaxed">
                      Your default risk ({approvalPath.currentProbabilityPct.toFixed(1)}%) is safely below the 35.0% approval threshold. Use the extra-payment simulator below to clear your balance early and save interest.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs bg-slate-50 border border-slate-200 rounded-lg px-4 py-2.5">
                    <span className="text-slate-700 font-medium">
                      If you complete these steps before applying:
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      {approvalPath.currentProbabilityPct.toFixed(1)}%{" "}
                      <span className="text-slate-400 mx-1">-&gt;</span>{" "}
                      <span
                        className={
                          approvalPath.combinedRiskTier === "Low Risk"
                            ? "text-emerald-700"
                            : "text-amber-700"
                        }
                      >
                        {approvalPath.combinedProbabilityPct.toFixed(1)}% (
                        {approvalPath.combinedRiskTier})
                      </span>
                    </span>
                  </div>

                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                    {approvalPath.steps.map((step, index) => (
                      <div
                        key={step.field}
                        className="p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                      >
                        <div className="space-y-0.5">
                          <div className="font-semibold text-slate-900 text-sm">
                            {index + 1}. {step.title}
                          </div>
                          <div className="text-slate-500 font-mono tabular-nums">
                            {step.currentLabel} -&gt; {step.targetLabel}
                          </div>
                        </div>
                        <div className="text-right font-mono tabular-nums">
                          <div className="text-emerald-700 font-semibold">
                            -{step.riskReductionPct.toFixed(1)}% risk
                          </div>
                          <div className="text-[11px] text-slate-500">
                            Projected: {step.projectedProbabilityPct.toFixed(1)}%
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Accelerated Payoff / Make Loan Clear Simulator */}
              <div className="border border-slate-200 rounded-lg p-4 bg-slate-50/70 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="extra-payoff"
                    className="text-xs font-semibold text-slate-800"
                  >
                    Clear Your Loan Faster: Add Extra Monthly Payment
                  </label>
                  <span className="text-xs font-mono tabular-nums font-semibold text-emerald-800">
                    +${extraMonthly}/month
                  </span>
                </div>

                <input
                  id="extra-payoff"
                  type="range"
                  min={0}
                  max={500}
                  step={25}
                  value={extraMonthly}
                  onChange={(e) => setExtraMonthly(Number(e.target.value))}
                  className="w-full accent-emerald-700 cursor-pointer"
                />

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-1">
                  <div>
                    <div className="text-slate-500">Standard Payoff</div>
                    <div className="font-mono tabular-nums font-semibold text-slate-900 mt-0.5">
                      {payoffPlan.standardMonths} months
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">With Extra Payment</div>
                    <div className="font-mono tabular-nums font-semibold text-emerald-800 mt-0.5">
                      {payoffPlan.acceleratedMonths} months ({payoffPlan.monthsSaved} mos earlier)
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Interest Saved</div>
                    <div className="font-mono tabular-nums font-semibold text-emerald-800 mt-0.5">
                      ${payoffPlan.interestSaved.toLocaleString()} saved
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* 4. Personalized AI Loan Advisor */}
            <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    4. Personal AI Loan & Clearance Advisor
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Get a plain-English summary, lender terms to expect, and your personal action checklist.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleGenerateBrief}
                  disabled={briefLoading}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-blue-700 text-white rounded-lg hover:bg-blue-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>
                    {briefLoading ? "Preparing Advice..." : "Get Personal AI Plan"}
                  </span>
                </button>
              </div>

              {briefLoading && (
                <div className="space-y-2.5 pt-2">
                  <div className="h-4 bg-slate-100 rounded w-3/4" />
                  <div className="h-4 bg-slate-100 rounded w-full" />
                  <div className="h-4 bg-slate-100 rounded w-5/6" />
                </div>
              )}

              {briefError && (
                <div className="border border-red-200 bg-red-50 rounded-lg p-3.5 text-xs text-red-800">
                  {briefError}
                </div>
              )}

              {!briefLoading && !brief && !briefError && (
                <div className="border border-dashed border-slate-200 rounded-lg p-4 text-xs text-slate-500">
                  Tap <strong className="text-slate-700">Get Personal AI Plan</strong> for tailored guidance on approval steps and clearing your loan comfortably.
                </div>
              )}

              {brief && !briefLoading && (
                <div className="space-y-4 pt-3 border-t border-slate-100 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-500">
                      Likely Lender Decision
                    </span>
                    <span className="px-2.5 py-1 text-xs font-semibold bg-slate-100 text-slate-900 rounded">
                      {brief.underwritingDecision}
                    </span>
                  </div>

                  <div>
                    <h4 className="text-xs font-semibold text-slate-700 mb-1">
                      What This Means For You
                    </h4>
                    <p className="text-sm text-slate-700 leading-relaxed">
                      {brief.executiveSummary}
                    </p>
                  </div>

                  {brief.applicantActionPlan && brief.applicantActionPlan.length > 0 && (
                    <div>
                      <h4 className="text-xs font-semibold text-slate-700 mb-1.5">
                        How You Can Qualify & Clear the Loan
                      </h4>
                      <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-4">
                        {brief.applicantActionPlan.map((step, i) => (
                          <li key={i}>{step}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div>
                    <h4 className="text-xs font-semibold text-slate-700 mb-1.5">
                      Lender Terms & Verification Notes
                    </h4>
                    <ul className="space-y-1 text-xs text-slate-700 list-disc pl-4">
                      {brief.recommendedTerms.map((term, i) => (
                        <li key={i}>{term}</li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <h4 className="text-xs font-semibold text-slate-700 mb-1">
                      Repayment & Monitoring Guidance
                    </h4>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {brief.collectionsStrategy}
                    </p>
                  </div>
                </div>
              )}
            </section>
          </div>
        </div>
      </section>

      {/* 3. Built for Every Age & Stage */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-5">
            <div className="h-full min-h-[260px] rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
              {!familyImgFailed ? (
                <img
                  src="/src/assets/images/family_home_planning_1795968842798.jpg"
                  alt="Multi-generational family reviewing household budget and loan repayment schedule together"
                  referrerPolicy="no-referrer"
                  onError={() => setFamilyImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center p-6 bg-slate-100 text-slate-600 text-sm">
                  Guidance for Every Household
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-7 flex flex-col justify-center space-y-5">
            <div>
              <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
                Clear guidance for every stage of life
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                No confusing banking jargon—every number is explained in plain words so anyone can plan responsibly.
              </p>
            </div>

            <div className="divide-y divide-slate-100">
              <div className="py-3.5 first:pt-0">
                <div className="text-sm font-semibold text-slate-900">
                  01. First-Time Borrowers & Students
                </div>
                <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                  Keep your requested loan proportional to expected starting income and avoid maxing out starter credit cards before applying.
                </p>
              </div>
              <div className="py-3.5">
                <div className="text-sm font-semibold text-slate-900">
                  02. Working Adults & Families
                </div>
                <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                  Check how a new home or auto installment fits alongside existing family expenses, keeping total debt under 35% of monthly income.
                </p>
              </div>
              <div className="py-3.5 last:pb-0">
                <div className="text-sm font-semibold text-slate-900">
                  03. Seniors & Retirees
                </div>
                <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                  Use shorter 2-to-4 year repayment windows with comfortable monthly EMIs so fixed retirement or pension income stays protected.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Frequently Asked Questions */}
      <section className="space-y-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
            Common Questions Answered Simply
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Quick answers to help you understand loan approval and debt clearance.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
          {FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={item.q}>
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left cursor-pointer hover:bg-slate-50/70 transition-colors"
                >
                  <span className="text-sm font-semibold text-slate-900">
                    {item.q}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-500 shrink-0 transition-transform duration-150 ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-5 pb-4 text-sm text-slate-600 leading-relaxed">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
