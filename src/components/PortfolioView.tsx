import React, { useMemo, useRef, useState } from "react";
import { Download, RotateCcw, Search, Upload } from "lucide-react";
import {
  exportPortfolioCsv,
  generateSampleUploadCsv,
  parseLoanCsv,
  scorePortfolio,
  type LoanRecord,
  type ModelType,
  type RiskTier,
  type TrainedCreditSuite,
} from "../ml/creditModel";

interface PortfolioViewProps {
  suite: TrainedCreditSuite;
  records: LoanRecord[];
  modelType: ModelType;
  isCustomDataset: boolean;
  onUploadDataset: (records: LoanRecord[]) => void;
  onResetDataset: () => void;
}

export const PortfolioView: React.FC<PortfolioViewProps> = ({
  suite,
  records,
  modelType,
  isCustomDataset,
  onUploadDataset,
  onResetDataset,
}) => {
  const [search, setSearch] = useState("");
  const [tierFilter, setTierFilter] = useState<"All" | RiskTier>("All");
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const scored = useMemo(
    () => scorePortfolio(suite, records, modelType),
    [suite, records, modelType]
  );

  const summary = useMemo(() => {
    const totalExposure = scored.reduce((sum, r) => sum + r.loanAmount, 0);
    const highRiskCount = scored.filter((r) => r.riskTier === "High Risk").length;
    const defaultCount = scored.filter((r) => r.defaulted === 1).length;
    const avgScore =
      scored.reduce((sum, r) => sum + r.creditScore, 0) / Math.max(1, scored.length);
    return {
      totalExposure,
      highRiskCount,
      defaultRatePct: (defaultCount / Math.max(1, scored.length)) * 100,
      avgScore: Math.round(avgScore),
    };
  }, [scored]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scored.filter((r) => {
      const matchesTier = tierFilter === "All" || r.riskTier === tierFilter;
      if (!matchesTier) return false;
      if (!q) return true;
      return (
        r.id.toLowerCase().includes(q) ||
        r.applicantName.toLowerCase().includes(q) ||
        r.loanPurpose.toLowerCase().includes(q)
      );
    });
  }, [scored, search, tierFilter]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? "");
      const parsed = parseLoanCsv(text);
      if (parsed.error) {
        setUploadError(parsed.error);
      } else {
        setUploadError(null);
        onUploadDataset(parsed.records);
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleExport = () => {
    const csv = exportPortfolioCsv(filtered);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "credirisk_scored_portfolio.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadSample = () => {
    const csv = generateSampleUploadCsv();
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "credirisk_sample_upload.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const tierTextClass = (tier: RiskTier) => {
    if (tier === "High Risk") return "text-red-700 bg-red-50 border-red-200";
    if (tier === "Moderate Risk") return "text-amber-800 bg-amber-50 border-amber-200";
    return "text-emerald-800 bg-emerald-50 border-emerald-200";
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
            Portfolio & Batch CSV Screener
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            {scored.length} borrower records scored with{" "}
            {modelType === "random_forest"
              ? "Random Forest Ensemble"
              : "Logistic Regression"}
            {isCustomDataset ? " · Custom CSV active" : " · Baseline portfolio"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={handleDownloadSample}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-md text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Sample CSV</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-md text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload CSV</span>
          </button>

          {isCustomDataset && (
            <button
              type="button"
              onClick={() => {
                setUploadError(null);
                onResetDataset();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-md text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Baseline</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Scored CSV</span>
          </button>
        </div>
      </div>

      {uploadError && (
        <div className="border border-red-200 bg-red-50 rounded-md p-3 text-xs text-red-800">
          {uploadError}
        </div>
      )}

      {/* 4-column flat KPI strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">
            Total Loan Exposure
          </div>
          <div className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-1">
            ${summary.totalExposure.toLocaleString()}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">
            Flagged High Risk
          </div>
          <div className="text-2xl font-semibold text-red-700 font-mono tabular-nums mt-1">
            {summary.highRiskCount}{" "}
            <span className="text-xs font-normal text-slate-500">
              of {scored.length}
            </span>
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">
            Historical Default Rate
          </div>
          <div className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-1">
            {summary.defaultRatePct.toFixed(1)}%
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">
            Mean Credit Score
          </div>
          <div className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-1">
            {summary.avgScore}
          </div>
        </div>
      </div>

      {/* Filter Toolbar + High-Density Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ID, applicant, or purpose..."
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md overflow-x-auto">
            {(["All", "Low Risk", "Moderate Risk", "High Risk"] as const).map(
              (tier) => (
                <button
                  key={tier}
                  type="button"
                  onClick={() => setTierFilter(tier)}
                  className={`px-3 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    tierFilter === tier
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {tier}
                </button>
              )
            )}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm text-slate-600">
              No borrower records match your current search or risk tier filter.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setTierFilter("All");
              }}
              className="px-3.5 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Clear Filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                  <th className="py-2.5 px-4">Loan ID</th>
                  <th className="py-2.5 px-4">Applicant</th>
                  <th className="py-2.5 px-4">Purpose</th>
                  <th className="py-2.5 px-4 text-right">Income</th>
                  <th className="py-2.5 px-4 text-right">Loan Amount</th>
                  <th className="py-2.5 px-4 text-right">Credit Score</th>
                  <th className="py-2.5 px-4 text-right">DTI</th>
                  <th className="py-2.5 px-4 text-right">Default Prob</th>
                  <th className="py-2.5 px-4">Risk Tier</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filtered.slice(0, 60).map((row) => (
                  <tr
                    key={row.id}
                    className="h-10 hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="px-4 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {row.id}
                    </td>
                    <td className="px-4 font-medium text-slate-900 whitespace-nowrap">
                      {row.applicantName}
                    </td>
                    <td className="px-4 text-slate-600 whitespace-nowrap">
                      {row.loanPurpose}
                    </td>
                    <td className="px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      ${row.annualIncome.toLocaleString()}
                    </td>
                    <td className="px-4 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                      ${row.loanAmount.toLocaleString()}
                    </td>
                    <td className="px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {row.creditScore}
                    </td>
                    <td className="px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {row.dtiRatio.toFixed(1)}%
                    </td>
                    <td className="px-4 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                      {(row.probability * 100).toFixed(1)}%
                    </td>
                    <td className="px-4 whitespace-nowrap">
                      <span
                        className={`inline-block px-2 py-0.5 text-[11px] font-medium border rounded ${tierTextClass(
                          row.riskTier
                        )}`}
                      >
                        {row.riskTier}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
