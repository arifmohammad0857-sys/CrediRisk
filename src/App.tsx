import { useMemo, useState } from "react";
import {
  exportPortfolioCsv,
  generateDefaultDataset,
  predictApplicant,
  scorePortfolio,
  trainCreditSuite,
  type BorrowerInput,
  type LoanRecord,
  type ModelType,
} from "./ml/creditModel";
import { PredictorView } from "./components/PredictorView";
import { ClearanceGuideView } from "./components/ClearanceGuideView";
import { PortfolioView } from "./components/PortfolioView";
import { RiskDashboard } from "./components/RiskDashboard";
import { EvaluationView } from "./components/EvaluationView";
import { ArchitectureView } from "./components/ArchitectureView";
import { BankMatcherView } from "./components/BankMatcherView";

type ActiveTab = "checker" | "matcher" | "clearance" | "portfolio" | "analytics";

const NAV_LINKS: Array<{ id: ActiveTab; label: string }> = [
  { id: "checker", label: "Check Loan" },
  { id: "matcher", label: "Smart Bank Loan Matcher" },
  { id: "clearance", label: "Clearance Guide" },
  { id: "portfolio", label: "Portfolio Screener" },
  { id: "analytics", label: "ML Analytics" },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("checker");
  const [records, setRecords] = useState<LoanRecord[]>(() =>
    generateDefaultDataset(140)
  );
  const [isCustomDataset, setIsCustomDataset] = useState(false);
  const [modelType, setModelType] = useState<ModelType>("random_forest");
  const [classBalanced, setClassBalanced] = useState(true);

  const suite = useMemo(
    () => trainCreditSuite(records, classBalanced),
    [records, classBalanced]
  );

  const handleSaveApplicant = (
    input: BorrowerInput,
    applicantName: string
  ) => {
    const result = predictApplicant(suite, input, modelType);
    const nextNum = 1001 + records.length;

    const newRecord: LoanRecord = {
      ...input,
      id: `LN-${nextNum}`,
      applicantName,
      defaulted: result.predictedDefault,
    };
    setRecords((prev) => [newRecord, ...prev]);
  };

  const handleUploadDataset = (uploaded: LoanRecord[]) => {
    setRecords(uploaded);
    setIsCustomDataset(true);
  };

  const handleResetDataset = () => {
    setRecords(generateDefaultDataset(140));
    setIsCustomDataset(false);
  };

  const handleExportAll = () => {
    const scored = scorePortfolio(suite, records, modelType);
    const csv = exportPortfolioCsv(scored);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "credirisk_portfolio_report.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const handlePrimaryCta = () => {
    if (activeTab !== "checker") {
      setActiveTab("checker");
      setTimeout(() => {
        document
          .getElementById("loan-checker")
          ?.scrollIntoView({ behavior: "smooth" });
      }, 60);
    } else {
      document
        .getElementById("loan-checker")
        ?.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-[1200px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => {
              setActiveTab("checker");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            CrediRisk
          </button>

          <nav className="hidden md:flex items-center gap-5 lg:gap-6 text-sm font-medium">
            {NAV_LINKS.map((link) => {
              const isActive = activeTab === link.id;
              return (
                <button
                  key={link.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(link.id);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                    isActive
                      ? "text-slate-900 border-blue-700"
                      : "text-slate-600 border-transparent hover:text-slate-900 hover:border-slate-300"
                  }`}
                >
                  {link.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handlePrimaryCta}
              className="px-4 py-2 text-xs font-semibold bg-blue-700 text-white rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Check Eligibility
            </button>
          </div>
        </div>

        {/* Mobile Nav Strip */}
        <div className="md:hidden border-t border-slate-100 px-4 py-2 flex items-center gap-4 overflow-x-auto text-xs font-medium">
          {NAV_LINKS.map((link) => {
            const isActive = activeTab === link.id;
            return (
              <button
                key={link.id}
                type="button"
                onClick={() => setActiveTab(link.id)}
                className={`whitespace-nowrap shrink-0 py-1 cursor-pointer ${
                  isActive ? "text-blue-700 font-semibold" : "text-slate-600"
                }`}
              >
                {link.label}
              </button>
            );
          })}
        </div>
      </header>

      <main className="flex-1 max-w-[1200px] w-full mx-auto px-6 py-8 sm:py-10">
        {activeTab === "checker" && (
          <PredictorView
            suite={suite}
            modelType={modelType}
            onModelTypeChange={setModelType}
            onSaveApplicant={handleSaveApplicant}
            onOpenClearanceGuide={() => {
              setActiveTab("clearance");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        )}

        {activeTab === "matcher" && (
          <BankMatcherView
            suite={suite}
            modelType={modelType}
            onModelTypeChange={setModelType}
          />
        )}

        {activeTab === "clearance" && <ClearanceGuideView />}

        {activeTab === "portfolio" && (
          <PortfolioView
            suite={suite}
            records={records}
            modelType={modelType}
            isCustomDataset={isCustomDataset}
            onUploadDataset={handleUploadDataset}
            onResetDataset={handleResetDataset}
          />
        )}

        {activeTab === "analytics" && (
          <div className="space-y-12">
            <RiskDashboard
              suite={suite}
              modelType={modelType}
              onModelTypeChange={setModelType}
            />
            <div className="border-t border-slate-200 pt-10">
              <EvaluationView
                suite={suite}
                modelType={modelType}
                onModelTypeChange={setModelType}
                classBalanced={classBalanced}
                onToggleClassBalanced={setClassBalanced}
              />
            </div>
            <div className="border-t border-slate-200 pt-10">
              <ArchitectureView suite={suite} />
            </div>
          </div>
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="bg-white border-t border-slate-200 mt-12">
        <div className="max-w-[1200px] mx-auto px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500">
          <div className="space-y-1">
            <div className="text-sm font-bold text-slate-900">CrediRisk</div>
            <p>
              Loan eligibility prediction, monthly EMI planning, and debt-clearance advisory.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6">
            {NAV_LINKS.map((link) => (
              <button
                key={link.id}
                type="button"
                onClick={() => {
                  setActiveTab(link.id);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="hover:text-slate-900 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {link.label}
              </button>
            ))}
            <button
              type="button"
              onClick={handleExportAll}
              className="hover:text-slate-900 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Export Portfolio CSV
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
