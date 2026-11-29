import React, { useMemo, useState } from "react";
import {
  evaluateWithThreshold,
  type ModelType,
  type TrainedCreditSuite,
} from "../ml/creditModel";
import {
  ConfusionMatrixChart,
  EdaDtiBandChart,
  EdaRiskBandChart,
  FeatureImportanceChart,
  RocCurveChart,
} from "./Charts";

interface EvaluationViewProps {
  suite: TrainedCreditSuite;
  modelType: ModelType;
  onModelTypeChange: (m: ModelType) => void;
  classBalanced: boolean;
  onToggleClassBalanced: (val: boolean) => void;
}

export const EvaluationView: React.FC<EvaluationViewProps> = ({
  suite,
  modelType,
  onModelTypeChange,
  classBalanced,
  onToggleClassBalanced,
}) => {
  const [threshold, setThreshold] = useState(0.5);

  const rf = suite.evaluations.random_forest;
  const lr = suite.evaluations.logistic_regression;
  const activeEval = suite.evaluations[modelType];

  const rfLive = useMemo(
    () => evaluateWithThreshold(suite, "random_forest", threshold),
    [suite, threshold]
  );
  const lrLive = useMemo(
    () => evaluateWithThreshold(suite, "logistic_regression", threshold),
    [suite, threshold]
  );
  const activeLive = modelType === "random_forest" ? rfLive : lrLive;

  const winner =
    rf.rocAuc >= lr.rocAuc
      ? { name: "Random Forest Ensemble", auc: rf.rocAuc, f1: rfLive.f1Score }
      : { name: "Logistic Regression", auc: lr.rocAuc, f1: lrLive.f1Score };

  const pct = (v: number) => `${(v * 100).toFixed(1)}%`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 tracking-tight">
            Model Evaluation & Exploratory Data Analysis
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Trained on {activeEval.trainCount} records · Evaluated on {activeEval.testCount} holdout test records (80/20 stratified split)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onToggleClassBalanced(!classBalanced)}
            className={`px-3.5 py-2 text-xs font-medium border rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              classBalanced
                ? "bg-blue-700 text-white border-blue-700"
                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
            }`}
          >
            {classBalanced ? "Class Balancing: Enabled" : "Class Balancing: Standard"}
          </button>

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
      </div>

      {/* Interactive Threshold Tuning & Comparative Verdict */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-6 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <label htmlFor="eval-threshold" className="font-semibold text-slate-800">
              Classification Decision Threshold (Precision vs. Recall Trade-Off)
            </label>
            <span className="font-mono tabular-nums font-semibold text-blue-700">
              {(threshold * 100).toFixed(0)}% cutoff
            </span>
          </div>
          <input
            id="eval-threshold"
            type="range"
            min={0.3}
            max={0.7}
            step={0.05}
            value={threshold}
            onChange={(e) => setThreshold(Number(e.target.value))}
            className="w-full accent-blue-700 cursor-pointer"
          />
          <p className="text-xs text-slate-500">
            Lowering the threshold catches more defaults (higher Recall); raising it reduces false alarms (higher Precision).
          </p>
        </div>

        <div className="lg:col-span-6 border-t lg:border-t-0 lg:border-l border-slate-200 pt-4 lg:pt-0 lg:pl-6 text-xs space-y-1">
          <div className="font-semibold text-slate-900">
            Benchmark Verdict: {winner.name} leads on this split
          </div>
          <p className="text-slate-600 leading-relaxed">
            Achieves ROC-AUC of{" "}
            <span className="font-mono tabular-nums font-semibold text-slate-900">
              {winner.auc.toFixed(3)}
            </span>{" "}
            and F1-Score of{" "}
            <span className="font-mono tabular-nums font-semibold text-slate-900">
              {pct(winner.f1)}
            </span>{" "}
            at the {(threshold * 100).toFixed(0)}% threshold.
          </p>
        </div>
      </section>

      {/* Model Comparison Metrics Table */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">
            Holdout Test Set Benchmark
          </h3>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            Decision threshold: {threshold.toFixed(2)}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                <th className="py-2.5 px-5">Classifier</th>
                <th className="py-2.5 px-5 text-right">Accuracy</th>
                <th className="py-2.5 px-5 text-right">Precision</th>
                <th className="py-2.5 px-5 text-right">Recall</th>
                <th className="py-2.5 px-5 text-right">F1-Score</th>
                <th className="py-2.5 px-5 text-right">ROC-AUC</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {[
                { evalObj: rf, live: rfLive },
                { evalObj: lr, live: lrLive },
              ].map(({ evalObj: m, live }) => {
                const isSelected = m.modelType === modelType;
                return (
                  <tr
                    key={m.modelType}
                    onClick={() => onModelTypeChange(m.modelType)}
                    className={`h-11 cursor-pointer transition-colors ${
                      isSelected ? "bg-blue-50/50" : "hover:bg-slate-50"
                    }`}
                  >
                    <td className="px-5 font-semibold text-slate-900">
                      {m.modelLabel}
                      {isSelected && (
                        <span className="ml-2 text-[11px] font-normal text-blue-700">
                          (Active)
                        </span>
                      )}
                    </td>
                    <td className="px-5 text-right font-mono tabular-nums text-slate-900">
                      {pct(live.accuracy)}
                    </td>
                    <td className="px-5 text-right font-mono tabular-nums text-slate-900">
                      {pct(live.precision)}
                    </td>
                    <td className="px-5 text-right font-mono tabular-nums text-slate-900">
                      {pct(live.recall)}
                    </td>
                    <td className="px-5 text-right font-mono tabular-nums text-slate-900 font-semibold">
                      {pct(live.f1Score)}
                    </td>
                    <td className="px-5 text-right font-mono tabular-nums text-blue-700 font-semibold">
                      {m.rocAuc.toFixed(3)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* ROC Curve & Confusion Matrix */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-lg p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-1">
            ROC Curve Comparison
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            Measures true-positive sensitivity against false-positive rate across thresholds.
          </p>
          <RocCurveChart
            rfPoints={rf.rocCurve}
            logPoints={lr.rocCurve}
            rfAuc={rf.rocAuc}
            logAuc={lr.rocAuc}
          />
        </section>

        <section className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 mb-1">
              Confusion Matrix — {activeEval.modelLabel}
            </h3>
            <p className="text-xs text-slate-500 mb-5">
              Evaluated on {activeEval.testCount} holdout loans at {(threshold * 100).toFixed(0)}% cutoff ({classBalanced ? "balanced weights" : "unweighted"}).
            </p>
            <ConfusionMatrixChart matrix={activeLive.confusionMatrix} />
          </div>
          <p className="text-xs text-slate-500 mt-4 pt-3 border-t border-slate-100">
            In credit risk, minimizing False Negatives (missed defaults) improves Recall and protects lender capital.
          </p>
        </section>
      </div>

      {/* Global Feature Importance & Dual EDA Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="bg-white border border-slate-200 rounded-lg p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-1">
            Global Feature Importance
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            {activeEval.modelLabel} input weights
          </p>
          <FeatureImportanceChart items={activeEval.featureImportance} />
        </section>

        <section className="bg-white border border-slate-200 rounded-lg p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-1">
            EDA: Default Rate by Credit Score
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            Observed risk across {suite.dataset.length} records
          </p>
          <EdaRiskBandChart records={suite.dataset} />
        </section>

        <section className="bg-white border border-slate-200 rounded-lg p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-1">
            EDA: Default Rate by DTI Band
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            Debt-to-Income impact on delinquency
          </p>
          <EdaDtiBandChart records={suite.dataset} />
        </section>
      </div>
    </div>
  );
};
