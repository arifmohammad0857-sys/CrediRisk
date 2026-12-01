import React, { useEffect, useMemo, useRef, useState } from "react";
import * as d3 from "d3";
import {
  AlertTriangle,
  ArrowUpDown,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  Info,
  Layers,
  Search,
  ShieldAlert,
} from "lucide-react";
import type {
  BankMatchResult,
  BankMatcherApplicantInput,
  BankProfile,
  EligibilityClassification,
  EmploymentType,
  IndividualBankCheckResponse,
  LoanCategory,
  MlAssessmentContext,
  MultiBankComparisonResponse,
  SmartRecommendationSummary,
} from "../../shared/bankMatcherTypes";
import {
  predictApplicant,
  type BorrowerInput,
  type LoanPurpose,
  type ModelType,
  type TrainedCreditSuite,
} from "../ml/creditModel";
import { downloadBankMatcherReportPdf } from "../utils/generateBankMatcherPdf";

interface BankMatcherViewProps {
  suite: TrainedCreditSuite;
  modelType: ModelType;
  onModelTypeChange: (m: ModelType) => void;
}

type MatcherSubmodule = "individual" | "compare";
type StatusFilter = "ALL" | EligibilityClassification;
type SortMode = "rank" | "score_desc" | "emi_asc" | "eligible_desc";
type ChartMetricMode = "score" | "eligible" | "emi";

const LOAN_CATEGORIES: LoanCategory[] = [
  "Personal Loan",
  "Education Loan",
  "Home Loan",
  "Vehicle Loan",
];

const EMPLOYMENT_TYPES: EmploymentType[] = [
  "Salaried",
  "Self-Employed",
  "Student (with Co-Applicant)",
  "Pensioner / Retiree",
];

const CATEGORY_TO_ML_PURPOSE: Record<LoanCategory, LoanPurpose> = {
  "Personal Loan": "Debt Consolidation",
  "Education Loan": "Education",
  "Home Loan": "Home Improvement",
  "Vehicle Loan": "Auto Purchase",
};

const SAMPLE_PROFILES: Array<{
  label: string;
  data: BankMatcherApplicantInput;
}> = [
  {
    label: "Salaried Applicant",
    data: {
      fullName: "",
      age: 29,
      monthlyIncome: 65000,
      employmentType: "Salaried",
      employmentExperienceYears: 4,
      creditScore: 745,
      existingMonthlyEmi: 8000,
      requestedLoanAmount: 500000,
      preferredTenureMonths: 48,
      loanCategory: "Personal Loan",
      selectedBankId: "sbi",
      simulateSampleRates: true,
    },
  },
  {
    label: "Student (Education)",
    data: {
      fullName: "",
      age: 21,
      monthlyIncome: 30000,
      employmentType: "Student (with Co-Applicant)",
      employmentExperienceYears: 0,
      creditScore: 685,
      existingMonthlyEmi: 0,
      requestedLoanAmount: 800000,
      preferredTenureMonths: 84,
      loanCategory: "Education Loan",
      selectedBankId: "sbi",
      simulateSampleRates: true,
    },
  },
  {
    label: "Missing Credit Score",
    data: {
      fullName: "",
      age: 34,
      monthlyIncome: 52000,
      employmentType: "Salaried",
      employmentExperienceYears: 5,
      creditScore: null,
      existingMonthlyEmi: 6000,
      requestedLoanAmount: 400000,
      preferredTenureMonths: 36,
      loanCategory: "Personal Loan",
      selectedBankId: "hdfc",
      simulateSampleRates: true,
    },
  },
  {
    label: "High Debt / Low Score",
    data: {
      fullName: "",
      age: 27,
      monthlyIncome: 24000,
      employmentType: "Self-Employed",
      employmentExperienceYears: 1,
      creditScore: 615,
      existingMonthlyEmi: 13000,
      requestedLoanAmount: 600000,
      preferredTenureMonths: 48,
      loanCategory: "Personal Loan",
      selectedBankId: "hdfc",
      simulateSampleRates: true,
    },
  },
];

function formatInr(amount: number | null): string {
  if (amount === null || !Number.isFinite(amount)) return "Not available";
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

function statusBadgeStyle(status: EligibilityClassification): string {
  if (status === "MEETS CRITERIA") {
    return "text-blue-800 bg-blue-50 border-blue-200";
  }
  if (status === "NEEDS REVIEW") {
    return "text-amber-800 bg-amber-50 border-amber-200";
  }
  return "text-red-800 bg-red-50 border-red-200";
}

function statusIcon(status: EligibilityClassification) {
  if (status === "MEETS CRITERIA") {
    return <CheckCircle2 className="w-4 h-4 text-blue-700 shrink-0" />;
  }
  if (status === "NEEDS REVIEW") {
    return <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />;
  }
  return <ShieldAlert className="w-4 h-4 text-red-600 shrink-0" />;
}

export const BankMatcherView: React.FC<BankMatcherViewProps> = ({
  suite,
  modelType,
  onModelTypeChange,
}) => {
  const [submodule, setSubmodule] = useState<MatcherSubmodule>("individual");
  const [banks, setBanks] = useState<BankProfile[]>([]);
  const [banksLoading, setBanksLoading] = useState(true);
  const [banksError, setBanksError] = useState<string | null>(null);

  const [form, setForm] = useState<BankMatcherApplicantInput>(
    SAMPLE_PROFILES[0].data
  );

  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);

  const [individualResp, setIndividualResp] =
    useState<IndividualBankCheckResponse | null>(null);
  const [compareResp, setCompareResp] =
    useState<MultiBankComparisonResponse | null>(null);

  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [sortMode, setSortMode] = useState<SortMode>("rank");
  const [chartMetric, setChartMetric] = useState<ChartMetricMode>("score");
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedBankId, setExpandedBankId] = useState<string | null>(null);
  const [savedLookupId, setSavedLookupId] = useState<string | null>(null);

  const chartSvgRef = useRef<SVGSVGElement>(null);

  // Load supported banks & sample catalog from backend SQLite store
  useEffect(() => {
    let cancelled = false;
    async function loadBanks() {
      setBanksLoading(true);
      setBanksError(null);
      try {
        const res = await fetch("/api/bank-matcher/banks");
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to load bank catalog.");
        }
        if (!cancelled) {
          setBanks(data.banks || []);
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setBanksError(
            err instanceof Error ? err.message : "Unable to fetch banks."
          );
        }
      } finally {
        if (!cancelled) setBanksLoading(false);
      }
    }
    loadBanks();
    return () => {
      cancelled = true;
    };
  }, []);

  // Re-use existing CrediRisk ML models (separate from bank eligibility rules)
  const mlAssessment: MlAssessmentContext | null = useMemo(() => {
    if (
      form.monthlyIncome === null ||
      form.monthlyIncome <= 0 ||
      form.creditScore === null ||
      form.requestedLoanAmount === null
    ) {
      return null;
    }

    // Currency-normalize INR to the baseline ML dataset's USD scale (~83 INR = 1 USD)
    // while keeping creditScore, DTI ratio, employmentYears, and loan-to-income ratio exact.
    const INR_PER_USD = 83;
    const annualIncomeUsd = Math.max(
      12000,
      Math.round((form.monthlyIncome * 12) / INR_PER_USD)
    );
    const loanAmountUsd = Math.max(
      2000,
      Math.round(form.requestedLoanAmount / INR_PER_USD)
    );
    const dtiRatio =
      form.existingMonthlyEmi !== null
        ? Math.min(
            75,
            Number(((form.existingMonthlyEmi / form.monthlyIncome) * 100).toFixed(1))
          )
        : 20;

    const borrower: BorrowerInput = {
      annualIncome: annualIncomeUsd,
      loanAmount: loanAmountUsd,
      creditScore: form.creditScore,
      dtiRatio,
      employmentYears: form.employmentExperienceYears ?? 1,
      pastDelinquencies: 0,
      creditUtilization: form.creditScore >= 720 ? 25 : form.creditScore >= 660 ? 45 : 68,
      loanPurpose: CATEGORY_TO_ML_PURPOSE[form.loanCategory],
    };

    const pred = predictApplicant(suite, borrower, modelType);
    return {
      modelLabel: pred.modelLabel,
      probabilityPct: pred.probabilityPct,
      riskTier: pred.riskTier,
    };
  }, [form, suite, modelType]);

  const validateClientForm = (requireBank: boolean): string[] => {
    const errs: string[] = [];
    if (form.age !== null && (form.age < 18 || form.age > 100)) {
      errs.push("Applicant age must be between 18 and 100.");
    }
    if (form.monthlyIncome !== null && form.monthlyIncome < 0) {
      errs.push("Monthly income cannot be negative.");
    }
    if (form.existingMonthlyEmi !== null && form.existingMonthlyEmi < 0) {
      errs.push("Existing monthly EMI cannot be negative.");
    }
    if (
      form.employmentExperienceYears !== null &&
      form.employmentExperienceYears < 0
    ) {
      errs.push("Employment experience cannot be negative.");
    }
    if (
      form.creditScore !== null &&
      (form.creditScore < 300 || form.creditScore > 900)
    ) {
      errs.push("Credit score must be between 300 and 900 when provided.");
    }
    if (form.requestedLoanAmount !== null && form.requestedLoanAmount < 1000) {
      errs.push("Requested loan amount must be at least ₹1,000.");
    }
    if (
      form.preferredTenureMonths !== null &&
      (form.preferredTenureMonths < 3 || form.preferredTenureMonths > 480)
    ) {
      errs.push("Preferred tenure must be between 3 and 480 months.");
    }
    if (requireBank && !form.selectedBankId) {
      errs.push("Please select a bank card below.");
    }
    return errs;
  };

  const handleCheckIndividual = async (overrideBankId?: string) => {
    const selectedBankId = overrideBankId ?? form.selectedBankId;
    const payloadForm = { ...form, selectedBankId };
    const errs = validateClientForm(true);
    setValidationErrors(errs);
    if (errs.length > 0) return;

    setActionLoading(true);
    setActionError(null);
    try {
      const { fullName: _omitName, ...sanitizedApplicant } = payloadForm;
      const res = await fetch("/api/bank-matcher/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          applicant: sanitizedApplicant,
          mlAssessment,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Individual bank check failed.");
      }
      setIndividualResp(data as IndividualBankCheckResponse);
      setSavedLookupId(data.resultId);
    } catch (err: unknown) {
      setActionError(
        err instanceof Error ? err.message : "Failed to evaluate bank eligibility."
      );
    } finally {
      setActionLoading(false);
    }
  };

  const handleCompareAll = async (overrideCategory?: LoanCategory) => {
    const activeForm = overrideCategory
      ? { ...form, loanCategory: overrideCategory }
      : form;
    if (overrideCategory) {
      setForm(activeForm);
    }

    const errs = validateClientForm(false);
    setValidationErrors(errs);
    if (errs.length > 0) return;

    setActionLoading(true);
    setActionError(null);
    try {
      const { fullName: _omitName, ...sanitizedApplicant } = activeForm;
      const res = await fetch("/api/bank-matcher/compare", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          applicant: sanitizedApplicant,
          mlAssessment,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Multi-bank comparison failed.");
      }
      setCompareResp(data as MultiBankComparisonResponse);
      setSavedLookupId(data.resultId);
      setSubmodule("compare");
    } catch (err: unknown) {
      setActionError(
        err instanceof Error ? err.message : "Failed to compare all banks."
      );
    } finally {
      setActionLoading(false);
    }
  };

  const updateNumberField = (
    key:
      | "age"
      | "monthlyIncome"
      | "employmentExperienceYears"
      | "creditScore"
      | "existingMonthlyEmi"
      | "requestedLoanAmount"
      | "preferredTenureMonths",
    rawVal: string
  ) => {
    const nextVal = rawVal.trim() === "" ? null : Number(rawVal);
    setForm((prev) => ({
      ...prev,
      [key]: nextVal !== null && Number.isNaN(nextVal) ? null : nextVal,
    }));
  };

  const filteredResults = useMemo(() => {
    const rawList = compareResp?.results ?? [];
    const q = searchQuery.trim().toLowerCase();

    const filtered = rawList.filter((item) => {
      if (statusFilter !== "ALL" && item.eligibilityStatus !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.bankName.toLowerCase().includes(q) ||
        item.bankCode.toLowerCase().includes(q) ||
        item.reasonsSummary.toLowerCase().includes(q)
      );
    });

    return [...filtered].sort((a, b) => {
      if (sortMode === "score_desc") {
        return b.compatibilityScore - a.compatibilityScore;
      }
      if (sortMode === "emi_asc") {
        const ea = a.estimatedMonthlyEmi ?? Number.MAX_SAFE_INTEGER;
        const eb = b.estimatedMonthlyEmi ?? Number.MAX_SAFE_INTEGER;
        return ea - eb;
      }
      if (sortMode === "eligible_desc") {
        const ea = a.estimatedEligibleAmount ?? -1;
        const eb = b.estimatedEligibleAmount ?? -1;
        return eb - ea;
      }
      return 0; // "rank" keeps server ranking (MEETS CRITERIA -> NEEDS REVIEW -> DOES NOT MEET CRITERIA)
    });
  }, [compareResp, statusFilter, sortMode, searchQuery]);

  // D3 Horizontal Bar Chart for Compatibility Score, Eligible Loan Amount, or Monthly EMI
  useEffect(() => {
    const svgEl = chartSvgRef.current;
    if (!svgEl || filteredResults.length === 0) return;

    const width = 580;
    const barHeight = 28;
    const margin = { top: 14, right: 86, bottom: 26, left: 160 };
    const innerH = filteredResults.length * barHeight;
    const height = innerH + margin.top + margin.bottom;
    const innerW = width - margin.left - margin.right;

    const svg = d3.select(svgEl);
    svg.selectAll("*").remove();

    const g = svg
      .attr("viewBox", `0 0 ${width} ${height}`)
      .append("g")
      .attr("transform", `translate(${margin.left}, ${margin.top})`);

    const getMetricValue = (r: BankMatchResult): number => {
      if (chartMetric === "score") return r.compatibilityScore;
      if (chartMetric === "eligible") return r.estimatedEligibleAmount ?? 0;
      return r.estimatedMonthlyEmi ?? 0;
    };

    const maxMetric =
      chartMetric === "score"
        ? 100
        : Math.max(100, d3.max(filteredResults, getMetricValue) ?? 100);

    const x = d3
      .scaleLinear()
      .domain([0, maxMetric])
      .nice(chartMetric === "score" ? undefined : 4)
      .range([0, innerW]);

    const y = d3
      .scaleBand<string>()
      .domain(filteredResults.map((r) => r.bankCode))
      .range([0, innerH])
      .padding(0.28);

    // Grid lines
    const ticks = chartMetric === "score" ? [0, 25, 50, 75, 100] : x.ticks(4);
    g.selectAll("line.grid-x")
      .data(ticks)
      .enter()
      .append("line")
      .attr("x1", (d) => x(d))
      .attr("x2", (d) => x(d))
      .attr("y1", 0)
      .attr("y2", innerH)
      .attr("stroke", "#e2e8f0")
      .attr("stroke-width", 1);

    // Bars
    g.selectAll("rect.score-bar")
      .data(filteredResults)
      .enter()
      .append("rect")
      .attr("x", 0)
      .attr("y", (d) => y(d.bankCode) ?? 0)
      .attr("height", y.bandwidth())
      .attr("width", (d) => {
        const val = getMetricValue(d);
        return val > 0 ? Math.max(3, x(val)) : 2;
      })
      .attr("rx", 3)
      .attr("fill", (d) => {
        if (d.eligibilityStatus === "MEETS CRITERIA") return "#1d4ed8";
        if (d.eligibilityStatus === "NEEDS REVIEW") return "#d97706";
        return "#dc2626";
      })
      .attr("opacity", (d) => (getMetricValue(d) > 0 ? 0.88 : 0.3));

    // Value labels
    g.selectAll("text.val")
      .data(filteredResults)
      .enter()
      .append("text")
      .attr("x", (d) => x(getMetricValue(d)) + 6)
      .attr("y", (d) => (y(d.bankCode) ?? 0) + y.bandwidth() / 2 + 3.5)
      .attr("class", "fill-slate-800 text-[10px] font-mono font-semibold")
      .text((d) => {
        if (chartMetric === "score") return `${d.compatibilityScore}`;
        if (chartMetric === "eligible") {
          return d.estimatedEligibleAmount !== null
            ? formatInr(d.estimatedEligibleAmount)
            : "N/A";
        }
        return d.estimatedMonthlyEmi !== null
          ? `${formatInr(d.estimatedMonthlyEmi)}/mo`
          : "N/A";
      });

    // Bank Y Labels
    g.selectAll("text.bank-label")
      .data(filteredResults)
      .enter()
      .append("text")
      .attr("x", -8)
      .attr("y", (d) => (y(d.bankCode) ?? 0) + y.bandwidth() / 2 + 3.5)
      .attr("text-anchor", "end")
      .attr("class", "fill-slate-700 text-[10.5px] font-medium")
      .text((d) => d.bankName.replace(" (SBI)", "").replace(" (PNB)", ""));

    const xAxis = d3
      .axisBottom(x)
      .tickValues(ticks)
      .tickFormat((d) => {
        const n = Number(d);
        if (chartMetric === "score") return `${n}`;
        if (n >= 100000) return `₹${(n / 100000).toFixed(1)}L`;
        if (n >= 1000) return `₹${Math.round(n / 1000)}k`;
        return `₹${n}`;
      });
    const xAxisG = g
      .append("g")
      .attr("transform", `translate(0, ${innerH})`)
      .call(xAxis);
    xAxisG.selectAll("path, line").attr("stroke", "#cbd5e1");
    xAxisG
      .selectAll("text")
      .attr("class", "fill-slate-500 text-[10px] font-mono");
  }, [filteredResults, chartMetric]);

  const activeRecommendations: SmartRecommendationSummary | null =
    submodule === "compare"
      ? compareResp?.recommendations ?? null
      : individualResp?.recommendations ?? null;

  const selectedBankObj = banks.find((b) => b.bankId === form.selectedBankId);
  const selectedProductObj = selectedBankObj?.products.find(
    (p) => p.loanCategory === form.loanCategory
  );

  const handleDownloadPdf = () => {
    downloadBankMatcherReportPdf({
      resultId: savedLookupId,
      checkedAt:
        submodule === "compare"
          ? compareResp?.checkedAt ?? null
          : individualResp?.checkedAt ?? null,
      applicant: form,
      mlAssessment,
      individualResult: individualResp?.result ?? null,
      comparisonResults: compareResp?.results ?? [],
      recommendations: activeRecommendations,
    });
  };

  return (
    <div className="space-y-8">
      {/* Header + Submodule Switcher */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold text-blue-700">
            Multi-Bank Eligibility & Comparison Engine
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight mt-1">
            Smart Bank Loan Matcher
          </h1>
          <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
            Evaluate your loan eligibility against a specific bank or compare all supported banks side by side. Uses clearly labeled development sample bank criteria alongside CrediRisk&apos;s independent ML risk assessment.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setSubmodule("individual")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                submodule === "individual"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>Individual Bank Checker</span>
            </button>
            <button
              type="button"
              onClick={() => setSubmodule("compare")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                submodule === "compare"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Compare All Banks</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={!individualResp && !compareResp}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-45 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download PDF Report</span>
          </button>
        </div>
      </div>

      {/* Honest Sample Data & Privacy Notice */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-600">
        <div className="flex items-start gap-2.5">
          <Info className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
          <div>
            <span className="font-semibold text-slate-900">
              Sample Bank Policy Catalog Active:
            </span>{" "}
            Bank eligibility cutoffs and rate ranges are clearly labeled{" "}
            <span className="font-medium text-slate-900">Sample Data</span> for development and demonstration—never real-time bank feeds or approval guarantees. We never ask for bank passwords, PINs, OTPs, or account numbers.
          </div>
        </div>
        {savedLookupId && (
          <div className="font-mono tabular-nums text-[11px] text-slate-500 shrink-0">
            Saved Ref: {savedLookupId}
          </div>
        )}
      </div>

      {/* Main Split: Left Profile Form + Right Results / Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Applicant Profile Form */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                1. Applicant Financial Profile
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Leave uncertain fields blank to test &quot;NEEDS REVIEW&quot; handling
              </p>
            </div>
          </div>

          {/* Preset Profiles */}
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-slate-500">
              Try a preset profile:
            </div>
            <div className="flex flex-wrap gap-1.5">
              {SAMPLE_PROFILES.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setForm(preset.data);
                    setValidationErrors([]);
                    setActionError(null);
                  }}
                  className="px-2.5 py-1.5 text-xs font-medium bg-slate-50 border border-slate-200 rounded-md text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            {/* Optional Full Name (kept client-side only, never stored in DB) */}
            <div>
              <label
                htmlFor="bm-fullname"
                className="block text-xs font-medium text-slate-800 mb-1"
              >
                Full Name (Optional — stays in browser only)
              </label>
              <input
                id="bm-fullname"
                type="text"
                placeholder="Optional display name"
                value={form.fullName ?? ""}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, fullName: e.target.value }))
                }
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            {/* Loan Category & Employment Type */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="bm-category"
                  className="block text-xs font-medium text-slate-800 mb-1"
                >
                  Loan Category
                </label>
                <select
                  id="bm-category"
                  value={form.loanCategory}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      loanCategory: e.target.value as LoanCategory,
                    }))
                  }
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                >
                  {LOAN_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="bm-employment"
                  className="block text-xs font-medium text-slate-800 mb-1"
                >
                  Employment Type
                </label>
                <select
                  id="bm-employment"
                  value={form.employmentType}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      employmentType: e.target.value as EmploymentType | "",
                    }))
                  }
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                >
                  <option value="">-- Select (or leave blank) --</option>
                  {EMPLOYMENT_TYPES.map((emp) => (
                    <option key={emp} value={emp}>
                      {emp}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Age, Experience, Credit Score */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label
                  htmlFor="bm-age"
                  className="block text-xs font-medium text-slate-800 mb-1"
                >
                  Age (Years)
                </label>
                <input
                  id="bm-age"
                  type="number"
                  min={18}
                  max={100}
                  placeholder="e.g. 29"
                  value={form.age ?? ""}
                  onChange={(e) => updateNumberField("age", e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>

              <div>
                <label
                  htmlFor="bm-exp"
                  className="block text-xs font-medium text-slate-800 mb-1"
                >
                  Experience (Yrs)
                </label>
                <input
                  id="bm-exp"
                  type="number"
                  min={0}
                  max={60}
                  step={0.5}
                  placeholder="e.g. 3"
                  value={form.employmentExperienceYears ?? ""}
                  onChange={(e) =>
                    updateNumberField(
                      "employmentExperienceYears",
                      e.target.value
                    )
                  }
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>

              <div>
                <label
                  htmlFor="bm-score"
                  className="block text-xs font-medium text-slate-800 mb-1"
                >
                  Credit Score
                </label>
                <input
                  id="bm-score"
                  type="number"
                  min={300}
                  max={900}
                  placeholder="300–900"
                  value={form.creditScore ?? ""}
                  onChange={(e) =>
                    updateNumberField("creditScore", e.target.value)
                  }
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
            </div>

            {/* Monthly Income & Existing EMI */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="bm-income"
                  className="block text-xs font-medium text-slate-800 mb-1"
                >
                  Monthly Income (₹)
                </label>
                <input
                  id="bm-income"
                  type="number"
                  min={0}
                  step={1000}
                  placeholder="e.g. 60000"
                  value={form.monthlyIncome ?? ""}
                  onChange={(e) =>
                    updateNumberField("monthlyIncome", e.target.value)
                  }
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>

              <div>
                <label
                  htmlFor="bm-emi"
                  className="block text-xs font-medium text-slate-800 mb-1"
                >
                  Existing Monthly EMI (₹)
                </label>
                <input
                  id="bm-emi"
                  type="number"
                  min={0}
                  step={500}
                  placeholder="e.g. 8000"
                  value={form.existingMonthlyEmi ?? ""}
                  onChange={(e) =>
                    updateNumberField("existingMonthlyEmi", e.target.value)
                  }
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
            </div>

            {/* Requested Loan Amount & Tenure */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="bm-amount"
                  className="block text-xs font-medium text-slate-800 mb-1"
                >
                  Requested Loan Amount (₹)
                </label>
                <input
                  id="bm-amount"
                  type="number"
                  min={1000}
                  step={10000}
                  placeholder="e.g. 500000"
                  value={form.requestedLoanAmount ?? ""}
                  onChange={(e) =>
                    updateNumberField("requestedLoanAmount", e.target.value)
                  }
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>

              <div>
                <label
                  htmlFor="bm-tenure"
                  className="block text-xs font-medium text-slate-800 mb-1"
                >
                  Preferred Tenure (Months)
                </label>
                <input
                  id="bm-tenure"
                  type="number"
                  min={3}
                  max={480}
                  step={6}
                  placeholder="e.g. 48"
                  value={form.preferredTenureMonths ?? ""}
                  onChange={(e) =>
                    updateNumberField("preferredTenureMonths", e.target.value)
                  }
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                />
              </div>
            </div>

            {/* Selected Bank Dropdown (mirrored with interactive bank cards) */}
            {submodule === "individual" && (
              <div>
                <label
                  htmlFor="bm-bank-select"
                  className="block text-xs font-medium text-slate-800 mb-1"
                >
                  Selected Bank
                </label>
                <select
                  id="bm-bank-select"
                  value={form.selectedBankId ?? ""}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      selectedBankId: e.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                >
                  {banks.map((b) => (
                    <option key={b.bankId} value={b.bankId}>
                      {b.bankName}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Toggle for Sample EMI Simulation */}
            <label className="flex items-start gap-2.5 p-3 rounded-lg border border-slate-200 bg-slate-50/70 cursor-pointer text-xs">
              <input
                type="checkbox"
                checked={Boolean(form.simulateSampleRates)}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    simulateSampleRates: e.target.checked,
                  }))
                }
                className="mt-0.5 accent-blue-700 cursor-pointer"
              />
              <span className="text-slate-700 leading-relaxed">
                <strong className="text-slate-900">
                  Simulate EMI using sample interest rate midpoints
                </strong>
                <span className="block text-[11px] text-slate-500 mt-0.5">
                  When unchecked, EMI shows &quot;Not available&quot; unless a bank rate is marked verified.
                </span>
              </span>
            </label>
          </div>

          {validationErrors.length > 0 && (
            <div className="border border-red-200 bg-red-50 rounded-lg p-3 text-xs text-red-800 space-y-1">
              {validationErrors.map((err) => (
                <div key={err}>• {err}</div>
              ))}
            </div>
          )}

          {actionError && (
            <div className="border border-red-200 bg-red-50 rounded-lg p-3 text-xs text-red-800">
              {actionError}
            </div>
          )}

          {/* Action Buttons */}
          <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row gap-2.5">
            {submodule === "individual" && (
              <button
                type="button"
                disabled={actionLoading || banksLoading}
                onClick={() => handleCheckIndividual()}
                className="flex-1 px-4 py-2.5 text-xs font-semibold bg-blue-700 text-white rounded-lg hover:bg-blue-800 disabled:opacity-55 transition-colors whitespace-nowrap cursor-pointer"
              >
                {actionLoading ? "Checking..." : "Check Selected Bank"}
              </button>
            )}
            <button
              type="button"
              disabled={actionLoading || banksLoading}
              onClick={() => handleCompareAll()}
              className={`flex-1 px-4 py-2.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                submodule === "compare"
                  ? "bg-blue-700 text-white hover:bg-blue-800"
                  : "bg-slate-900 text-white hover:bg-slate-800"
              } disabled:opacity-55`}
            >
              {actionLoading ? "Evaluating..." : "Compare All Banks"}
            </button>
          </div>

          {/* Separate Existing CrediRisk ML Assessment Card */}
          <div className="border border-slate-200 rounded-lg p-4 bg-slate-50/70 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-semibold text-slate-900">
                  CrediRisk ML Credit-Risk Factor (Independent)
                </div>
                <div className="text-[11px] text-slate-500">
                  Existing model reused without altering bank eligibility rules
                </div>
              </div>
              <div className="flex items-center gap-1 p-0.5 bg-white border border-slate-200 rounded-md">
                <button
                  type="button"
                  onClick={() => onModelTypeChange("random_forest")}
                  className={`px-2 py-1 text-[11px] font-medium rounded cursor-pointer ${
                    modelType === "random_forest"
                      ? "bg-blue-700 text-white"
                      : "text-slate-600"
                  }`}
                >
                  RF
                </button>
                <button
                  type="button"
                  onClick={() => onModelTypeChange("logistic_regression")}
                  className={`px-2 py-1 text-[11px] font-medium rounded cursor-pointer ${
                    modelType === "logistic_regression"
                      ? "bg-blue-700 text-white"
                      : "text-slate-600"
                  }`}
                >
                  LR
                </button>
              </div>
            </div>

            {mlAssessment ? (
              <div className="flex items-center justify-between gap-3 pt-1">
                <div>
                  <div className="text-xs font-medium text-slate-700">
                    {mlAssessment.modelLabel}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Risk Tier:{" "}
                    <strong className="text-slate-900">
                      {mlAssessment.riskTier}
                    </strong>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[11px] text-slate-500">Default Risk</div>
                  <div className="text-lg font-bold font-mono tabular-nums text-slate-900">
                    {mlAssessment.probabilityPct.toFixed(1)}%
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-[11px] text-slate-500">
                Enter Monthly Income, Credit Score, and Requested Loan Amount to view CrediRisk ML risk scoring alongside bank rules.
              </p>
            )}
          </div>
        </section>

        {/* Right: Bank Selection Cards + Individual Result OR Multi-Bank Comparison */}
        <div className="lg:col-span-7 space-y-6">
          {banksError && (
            <div className="border border-red-200 bg-red-50 rounded-xl p-4 text-xs text-red-800">
              {banksError}
            </div>
          )}

          {/* SUBMODULE A: INDIVIDUAL BANK CHECKER */}
          {submodule === "individual" && (
            <>
              <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      2. Select a Bank to Evaluate ({form.loanCategory})
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Click any bank card to select and run individual criteria verification
                    </p>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-slate-500">
                    {banks.length} banks loaded
                  </span>
                </div>

                {banksLoading ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {[1, 2, 3, 4].map((n) => (
                      <div
                        key={n}
                        className="h-24 rounded-lg bg-slate-100 border border-slate-200"
                      />
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {banks.map((bank) => {
                      const prod = bank.products.find(
                        (p) => p.loanCategory === form.loanCategory
                      );
                      const isSelected = form.selectedBankId === bank.bankId;
                      return (
                        <button
                          key={bank.bankId}
                          type="button"
                          onClick={() => {
                            setForm((prev) => ({
                              ...prev,
                              selectedBankId: bank.bankId,
                            }));
                            handleCheckIndividual(bank.bankId);
                          }}
                          className={`text-left p-4 rounded-lg border transition-colors cursor-pointer space-y-1.5 ${
                            isSelected
                              ? "border-blue-700 bg-blue-50/40"
                              : "border-slate-200 bg-white hover:bg-slate-50"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-slate-900 truncate">
                              {bank.bankName}
                            </span>
                            <span className="text-[11px] font-mono text-slate-500 shrink-0">
                              {bank.bankCode}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {bank.category} · Data: {bank.dataStatus}
                          </div>
                          <div className="text-xs font-mono tabular-nums text-slate-700 pt-1">
                            {prod &&
                            prod.interestRateMin !== null &&
                            prod.interestRateMax !== null
                              ? `Sample Range: ${prod.interestRateMin.toFixed(2)}%–${prod.interestRateMax.toFixed(2)}%`
                              : "Rate: Not available"}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {selectedBankObj && selectedProductObj && (
                  <div className="border-t border-slate-100 pt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                    <span>
                      Selected:{" "}
                      <strong className="text-slate-900">
                        {selectedBankObj.bankName}
                      </strong>{" "}
                      ({selectedProductObj.productName})
                    </span>
                    <span className="font-mono text-[11px] text-slate-500">
                      Source: {selectedBankObj.officialSource} · Verified:{" "}
                      {selectedBankObj.lastVerifiedDate}
                    </span>
                  </div>
                )}
              </section>

              {/* Individual Result Panel */}
              {individualResp ? (
                <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        {statusIcon(individualResp.result.eligibilityStatus)}
                        <span
                          className={`inline-block px-2.5 py-0.5 text-xs font-semibold border rounded ${statusBadgeStyle(
                            individualResp.result.eligibilityStatus
                          )}`}
                        >
                          {individualResp.result.eligibilityStatus}
                        </span>
                        <span className="text-xs text-slate-500 font-mono">
                          {individualResp.result.dataStatus.toUpperCase()}
                        </span>
                      </div>
                      <h3 className="text-lg font-bold text-slate-900 pt-1">
                        {individualResp.result.bankName} —{" "}
                        {individualResp.result.loanCategory}
                      </h3>
                      <p className="text-xs text-slate-600 max-w-xl leading-relaxed">
                        {individualResp.result.reasonsSummary}
                      </p>
                    </div>

                    <div className="text-right">
                      <div className="text-xs text-slate-500">
                        Compatibility Score
                      </div>
                      <div className="text-3xl font-bold font-mono tabular-nums text-slate-900">
                        {individualResp.result.compatibilityScore}
                        <span className="text-sm font-normal text-slate-400">
                          /100
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Not an approval probability
                      </div>
                    </div>
                  </div>

                  {/* Key Metrics */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="border border-slate-200 rounded-lg p-3.5">
                      <div className="text-xs text-slate-500">
                        Est. Eligible Amount
                      </div>
                      <div className="text-lg font-semibold font-mono tabular-nums text-slate-900 mt-1">
                        {formatInr(individualResp.result.estimatedEligibleAmount)}
                      </div>
                    </div>
                    <div className="border border-slate-200 rounded-lg p-3.5">
                      <div className="text-xs text-slate-500">
                        Applicable Interest Rate
                      </div>
                      <div className="text-xs font-semibold font-mono tabular-nums text-slate-900 mt-1.5">
                        {individualResp.result.applicableInterestRate}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {individualResp.result.sampleRateRange}
                      </div>
                    </div>
                    <div className="border border-slate-200 rounded-lg p-3.5">
                      <div className="text-xs text-slate-500">
                        Estimated Monthly EMI
                      </div>
                      <div className="text-lg font-semibold font-mono tabular-nums text-slate-900 mt-1">
                        {individualResp.result.estimatedMonthlyEmi !== null
                          ? `${formatInr(individualResp.result.estimatedMonthlyEmi)}/mo`
                          : "Not available"}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {individualResp.result.emiBasis === "sample_simulation"
                          ? "Simulated from sample rate midpoint"
                          : individualResp.result.emiBasis === "verified"
                          ? "Computed from verified rate"
                          : "Enable sample rate simulation or verify rate"}
                      </div>
                    </div>
                  </div>

                  {/* Rule-by-rule check list */}
                  <div className="space-y-2.5">
                    <h4 className="text-xs font-semibold text-slate-800">
                      Rule-by-Rule Criteria Breakdown
                    </h4>
                    <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                      {individualResp.result.checks.map((chk) => (
                        <div
                          key={chk.rule}
                          className="p-3 flex items-start justify-between gap-3 text-xs"
                        >
                          <div>
                            <div className="font-semibold text-slate-900">
                              {chk.rule}
                            </div>
                            <div className="text-slate-600 mt-0.5">
                              {chk.detail}
                            </div>
                          </div>
                          <span
                            className={`px-2 py-0.5 text-[11px] font-medium border rounded shrink-0 ${
                              chk.status === "met"
                                ? "text-blue-800 bg-blue-50 border-blue-200"
                                : chk.status === "missing"
                                ? "text-amber-800 bg-amber-50 border-amber-200"
                                : "text-red-800 bg-red-50 border-red-200"
                            }`}
                          >
                            {chk.status === "met"
                              ? "Met"
                              : chk.status === "missing"
                              ? "Needs Review"
                              : "Failed"}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="text-[11px] text-slate-500 flex flex-wrap justify-between gap-2 pt-2 border-t border-slate-100">
                    <span>
                      Processing Fee: {individualResp.result.processingFee}
                    </span>
                    <span>
                      Source: {individualResp.result.officialSource} · Last
                      Verified: {individualResp.result.lastVerifiedDate}
                    </span>
                  </div>
                </section>
              ) : (
                <section className="bg-white border border-dashed border-slate-300 rounded-xl p-8 text-center space-y-3">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Ready to Check Individual Bank Eligibility
                  </h3>
                  <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
                    Select any bank card above or click{" "}
                    <strong>Check Selected Bank</strong> to inspect rule-by-rule criteria, compatibility scoring, and affordability—or click{" "}
                    <strong>Compare All Banks</strong> to rank all 8 banks together.
                  </p>
                </section>
              )}
            </>
          )}

          {/* SUBMODULE B: AUTOMATIC MULTI-BANK COMPARISON */}
          {submodule === "compare" && (
            <>
              {compareResp ? (
                <div className="space-y-6">
                  {/* 4-column Summary KPI Strip */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="bg-white border border-slate-200 rounded-lg p-4">
                      <div className="text-xs text-slate-500">Meets Criteria</div>
                      <div className="text-2xl font-bold font-mono tabular-nums text-blue-700 mt-1">
                        {compareResp.recommendations.eligibleBanks.length}
                      </div>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-lg p-4">
                      <div className="text-xs text-slate-500">Needs Review</div>
                      <div className="text-2xl font-bold font-mono tabular-nums text-amber-700 mt-1">
                        {compareResp.recommendations.reviewNeededBanks.length}
                      </div>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-lg p-4">
                      <div className="text-xs text-slate-500">
                        Not Met
                      </div>
                      <div className="text-2xl font-bold font-mono tabular-nums text-red-700 mt-1">
                        {compareResp.recommendations.ineligibleBanks.length}
                      </div>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-lg p-4">
                      <div className="text-xs text-slate-500">Affordability</div>
                      <div className="text-base font-bold text-slate-900 mt-1.5">
                        {compareResp.recommendations.affordabilityStatus}
                      </div>
                    </div>
                  </div>

                  {/* D3 Comparison Chart (Score / Eligible Loan Amount / Monthly EMI) */}
                  <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-semibold text-slate-900">
                          {chartMetric === "score"
                            ? "Bank Compatibility Score Comparison (0–100)"
                            : chartMetric === "eligible"
                            ? "Estimated Eligible Loan Amount Comparison (₹)"
                            : "Estimated Monthly EMI Comparison (₹/mo)"}
                        </h3>
                        <p className="text-xs text-slate-500">
                          Blue = Meets Criteria · Amber = Needs Review · Red = Does Not Meet Mandatory Criteria
                        </p>
                      </div>

                      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
                        {(
                          [
                            { id: "score", label: "Compatibility" },
                            { id: "eligible", label: "Loan Amount" },
                            { id: "emi", label: "Monthly EMI" },
                          ] as const
                        ).map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setChartMetric(m.id)}
                            className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                              chartMetric === m.id
                                ? "bg-white text-slate-900 shadow-xs"
                                : "text-slate-600 hover:text-slate-900"
                            }`}
                          >
                            {m.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <svg
                      ref={chartSvgRef}
                      className="w-full h-auto"
                      role="img"
                      aria-label="D3 horizontal bar chart comparing banks across selected metric"
                    />
                  </section>

                  {/* Filter & Sort Toolbar + Comparison Table */}
                  <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                    <div className="p-4 border-b border-slate-200 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md overflow-x-auto">
                          {(
                            [
                              { id: "ALL", label: "All Banks" },
                              { id: "MEETS CRITERIA", label: "Eligible Banks" },
                              { id: "NEEDS REVIEW", label: "Needs Review" },
                              {
                                id: "DOES NOT MEET CRITERIA",
                                label: "Not Met",
                              },
                            ] as const
                          ).map((tab) => (
                            <button
                              key={tab.id}
                              type="button"
                              onClick={() => setStatusFilter(tab.id)}
                              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                statusFilter === tab.id
                                  ? "bg-white text-slate-900 shadow-xs"
                                  : "text-slate-600 hover:text-slate-900"
                              }`}
                            >
                              {tab.label}
                            </button>
                          ))}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            aria-label="Filter by loan category"
                            value={form.loanCategory}
                            onChange={(e) =>
                              handleCompareAll(e.target.value as LoanCategory)
                            }
                            className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md text-slate-800 focus:outline-none focus:border-blue-600"
                          >
                            {LOAN_CATEGORIES.map((cat) => (
                              <option key={cat} value={cat}>
                                {cat}
                              </option>
                            ))}
                          </select>

                          <div className="flex items-center gap-1.5">
                            <ArrowUpDown className="w-3.5 h-3.5 text-slate-500" />
                            <select
                              aria-label="Sort comparison results"
                              value={sortMode}
                              onChange={(e) =>
                                setSortMode(e.target.value as SortMode)
                              }
                              className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md text-slate-800 focus:outline-none focus:border-blue-600"
                            >
                              <option value="rank">Rank (Eligibility + Score)</option>
                              <option value="score_desc">
                                Highest Compatibility Score
                              </option>
                              <option value="emi_asc">Lowest Estimated EMI</option>
                              <option value="eligible_desc">
                                Highest Eligible Amount
                              </option>
                            </select>
                          </div>
                        </div>
                      </div>

                      <div className="relative w-full sm:w-72">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Filter by bank name or reason..."
                          className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
                        />
                      </div>
                    </div>

                    {filteredResults.length === 0 ? (
                      <div className="p-8 text-center text-xs text-slate-600 space-y-2">
                        <p>No banks match your current filter.</p>
                        <button
                          type="button"
                          onClick={() => {
                            setStatusFilter("ALL");
                            setSearchQuery("");
                          }}
                          className="px-3 py-1.5 bg-slate-900 text-white rounded-md cursor-pointer"
                        >
                          Reset Filters
                        </button>
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                              <th className="py-2.5 px-4">Bank &amp; Category</th>
                              <th className="py-2.5 px-4">Status</th>
                              <th className="py-2.5 px-4 text-right">
                                Est. Eligible
                              </th>
                              <th className="py-2.5 px-4">
                                Rate (Verified / Sample)
                              </th>
                              <th className="py-2.5 px-4 text-right">
                                Est. EMI
                              </th>
                              <th className="py-2.5 px-4 text-right">
                                Score
                              </th>
                              <th className="py-2.5 px-4">Reason</th>
                              <th className="py-2.5 px-4">Details</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 text-xs">
                            {filteredResults.map((row) => {
                              const isExpanded = expandedBankId === row.bankId;
                              return (
                                <React.Fragment key={row.bankId}>
                                  <tr className="hover:bg-slate-50/80 transition-colors align-top">
                                    <td className="py-3 px-4">
                                      <div className="font-semibold text-slate-900">
                                        {row.bankName}
                                      </div>
                                      <div className="text-[11px] text-slate-500 mt-0.5">
                                        {row.loanCategory} · {row.dataStatus}
                                      </div>
                                    </td>
                                    <td className="py-3 px-4 whitespace-nowrap">
                                      <span
                                        className={`inline-block px-2 py-0.5 text-[11px] font-semibold border rounded ${statusBadgeStyle(
                                          row.eligibilityStatus
                                        )}`}
                                      >
                                        {row.eligibilityStatus}
                                      </span>
                                    </td>
                                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                                      {formatInr(row.estimatedEligibleAmount)}
                                    </td>
                                    <td className="py-3 px-4 text-slate-700">
                                      <div className="font-medium text-slate-900">
                                        {row.applicableInterestRate}
                                      </div>
                                      <div className="text-[11px] text-slate-500 font-mono">
                                        {row.sampleRateRange}
                                      </div>
                                    </td>
                                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                                      {row.estimatedMonthlyEmi !== null ? (
                                        <div>
                                          <div className="font-semibold">
                                            {formatInr(row.estimatedMonthlyEmi)}
                                            /mo
                                          </div>
                                          <div className="text-[10px] text-slate-500">
                                            {row.emiBasis === "verified"
                                              ? "Verified"
                                              : "Sample Est."}
                                          </div>
                                        </div>
                                      ) : (
                                        <span className="text-slate-500">
                                          Not available
                                        </span>
                                      )}
                                    </td>
                                    <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                                      <span className="font-bold text-slate-900">
                                        {row.compatibilityScore}
                                      </span>
                                      <span className="text-slate-400">
                                        /100
                                      </span>
                                    </td>
                                    <td className="py-3 px-4 max-w-[220px] text-[11px] text-slate-600 leading-snug">
                                      {row.reasonsSummary}
                                    </td>
                                    <td className="py-3 px-4">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setExpandedBankId(
                                            isExpanded ? null : row.bankId
                                          )
                                        }
                                        className="inline-flex items-center gap-1 text-blue-700 font-medium hover:underline cursor-pointer whitespace-nowrap"
                                      >
                                        <span>
                                          {isExpanded ? "Hide" : "Explain"}
                                        </span>
                                        {isExpanded ? (
                                          <ChevronUp className="w-3.5 h-3.5" />
                                        ) : (
                                          <ChevronDown className="w-3.5 h-3.5" />
                                        )}
                                      </button>
                                    </td>
                                  </tr>
                                  {isExpanded && (
                                    <tr className="bg-slate-50/70">
                                      <td colSpan={8} className="p-4 space-y-2.5">
                                        <div className="font-medium text-slate-900">
                                          {row.reasonsSummary}
                                        </div>
                                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-[11px]">
                                          <div>
                                            <div className="font-semibold text-blue-800 mb-1">
                                              Met Requirements (
                                              {row.metRequirements.length})
                                            </div>
                                            {row.metRequirements.length > 0 ? (
                                              row.metRequirements.map((m) => (
                                                <div
                                                  key={m}
                                                  className="text-slate-600"
                                                >
                                                  • {m}
                                                </div>
                                              ))
                                            ) : (
                                              <div className="text-slate-400">
                                                None
                                              </div>
                                            )}
                                          </div>
                                          <div>
                                            <div className="font-semibold text-red-800 mb-1">
                                              Failed Mandatory Rules (
                                              {row.failedRequirements.length})
                                            </div>
                                            {row.failedRequirements.length > 0 ? (
                                              row.failedRequirements.map((f) => (
                                                <div
                                                  key={f}
                                                  className="text-red-700"
                                                >
                                                  • {f}
                                                </div>
                                              ))
                                            ) : (
                                              <div className="text-slate-400">
                                                None
                                              </div>
                                            )}
                                          </div>
                                          <div>
                                            <div className="font-semibold text-amber-800 mb-1">
                                              Needs Review / Conditions (
                                              {row.missingOrUncertain.length})
                                            </div>
                                            {row.missingOrUncertain.length >
                                            0 ? (
                                              row.missingOrUncertain.map((u) => (
                                                <div
                                                  key={u}
                                                  className="text-slate-600"
                                                >
                                                  • {u}
                                                </div>
                                              ))
                                            ) : (
                                              <div className="text-slate-400">
                                                None
                                              </div>
                                            )}
                                          </div>
                                        </div>
                                        <div className="text-[11px] text-slate-500 pt-1 border-t border-slate-200 flex flex-wrap justify-between gap-2">
                                          <span>
                                            Processing Fee: {row.processingFee}
                                          </span>
                                          <span>
                                            Source: {row.officialSource} ·
                                            Verified: {row.lastVerifiedDate}
                                          </span>
                                        </div>
                                      </td>
                                    </tr>
                                  )}
                                </React.Fragment>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>
                </div>
              ) : (
                <section className="bg-white border border-dashed border-slate-300 rounded-xl p-10 text-center space-y-3">
                  <h3 className="text-base font-semibold text-slate-900">
                    Automatic Multi-Bank Comparison
                  </h3>
                  <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
                    Click <strong>Compare All Banks</strong> to evaluate your profile across all {banks.length || 8} supported banks for{" "}
                    <strong>{form.loanCategory}</strong>, rank compatibility scores, and inspect estimated EMIs and missing requirements.
                  </p>
                  <button
                    type="button"
                    disabled={actionLoading || banksLoading}
                    onClick={() => handleCompareAll()}
                    className="px-4 py-2 text-xs font-semibold bg-blue-700 text-white rounded-lg hover:bg-blue-800 transition-colors cursor-pointer"
                  >
                    Run Multi-Bank Comparison
                  </button>
                </section>
              )}
            </>
          )}

          {/* Smart Recommendations Engine Output */}
          {activeRecommendations && (
            <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <h3 className="text-base font-semibold text-slate-900">
                  Smart Recommendations & Affordability Guidance
                </h3>
                <span className="text-xs font-medium text-slate-600">
                  Affordability:{" "}
                  <strong className="text-slate-900">
                    {activeRecommendations.affordabilityStatus}
                  </strong>
                </span>
              </div>

              <p className="text-xs text-slate-700 leading-relaxed">
                {activeRecommendations.affordabilityDetail}
              </p>

              {activeRecommendations.missingInformation.length > 0 && (
                <div className="border border-amber-200 bg-amber-50 rounded-lg p-3.5 text-xs text-amber-900">
                  <span className="font-semibold">Missing Inputs: </span>
                  {activeRecommendations.missingInformation.join(", ")}
                </div>
              )}

              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-800">
                  Practical Next Steps
                </div>
                <ul className="space-y-1.5 text-xs text-slate-600">
                  {activeRecommendations.improvementSuggestions.map((tip) => (
                    <li key={tip} className="flex items-start gap-2">
                      <span className="text-blue-700 font-mono font-semibold">
                        →
                      </span>
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <p className="text-[11px] text-slate-500 pt-2 border-t border-slate-100 leading-relaxed">
                {activeRecommendations.disclaimer}
              </p>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
