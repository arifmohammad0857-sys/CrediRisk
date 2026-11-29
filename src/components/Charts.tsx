import React from "react";
import type {
  ConfusionMatrix,
  FeatureImportance,
  LoanRecord,
  RocPoint,
} from "../ml/creditModel";

interface RocCurveChartProps {
  rfPoints: RocPoint[];
  logPoints: RocPoint[];
  rfAuc: number;
  logAuc: number;
}

export const RocCurveChart: React.FC<RocCurveChartProps> = ({
  rfPoints,
  logPoints,
  rfAuc,
  logAuc,
}) => {
  const width = 420;
  const height = 270;
  const padL = 44;
  const padR = 16;
  const padT = 16;
  const padB = 38;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const toPath = (points: RocPoint[]) => {
    if (points.length === 0) return "";
    return points
      .map((pt, i) => {
        const x = padL + pt.fpr * plotW;
        const y = padT + (1 - pt.tpr) * plotH;
        return `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(" ");
  };

  const ticks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="text-xs text-slate-600 flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-blue-700 inline-block" />
            <span>Random Forest (AUC {rfAuc.toFixed(2)})</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-slate-600 inline-block" />
            <span>Logistic Regression (AUC {logAuc.toFixed(2)})</span>
          </span>
        </div>
        <span className="text-xs text-slate-500 font-mono tabular-nums">
          Baseline: 0.50
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label="ROC Curve comparing Random Forest and Logistic Regression"
      >
        {ticks.map((t) => {
          const x = padL + t * plotW;
          const y = padT + (1 - t) * plotH;
          return (
            <g key={t}>
              <line
                x1={padL}
                y1={y}
                x2={padL + plotW}
                y2={y}
                stroke="#e2e8f0"
                strokeWidth="1"
              />
              <line
                x1={x}
                y1={padT}
                x2={x}
                y2={padT + plotH}
                stroke="#e2e8f0"
                strokeWidth="1"
              />
              <text
                x={padL - 8}
                y={y + 3}
                textAnchor="end"
                className="fill-slate-500 text-[10px] font-mono tabular-nums"
              >
                {t.toFixed(2)}
              </text>
              <text
                x={x}
                y={padT + plotH + 15}
                textAnchor="middle"
                className="fill-slate-500 text-[10px] font-mono tabular-nums"
              >
                {t.toFixed(2)}
              </text>
            </g>
          );
        })}

        <line
          x1={padL}
          y1={padT + plotH}
          x2={padL + plotW}
          y2={padT}
          stroke="#94a3b8"
          strokeWidth="1.2"
          strokeDasharray="4 4"
        />

        <path
          d={toPath(logPoints)}
          fill="none"
          stroke="#475569"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d={toPath(rfPoints)}
          fill="none"
          stroke="#1d4ed8"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />

        <text
          x={padL + plotW / 2}
          y={height - 4}
          textAnchor="middle"
          className="fill-slate-600 text-[11px] font-medium"
        >
          False Positive Rate
        </text>
        <text
          x={12}
          y={padT + plotH / 2}
          textAnchor="middle"
          transform={`rotate(-90 12 ${padT + plotH / 2})`}
          className="fill-slate-600 text-[11px] font-medium"
        >
          True Positive Rate
        </text>
      </svg>
    </div>
  );
};

interface ConfusionMatrixChartProps {
  matrix: ConfusionMatrix;
}

export const ConfusionMatrixChart: React.FC<ConfusionMatrixChartProps> = ({
  matrix,
}) => {
  const total = Math.max(1, matrix.tp + matrix.fp + matrix.tn + matrix.fn);
  const pct = (val: number) => `${((val / total) * 100).toFixed(1)}%`;

  return (
    <div>
      <div className="grid grid-cols-[88px_1fr_1fr] gap-2 text-xs">
        <div />
        <div className="text-center font-medium text-slate-600 pb-1">
          Pred: Non-Default
        </div>
        <div className="text-center font-medium text-slate-600 pb-1">
          Pred: Default
        </div>

        <div className="flex items-center justify-end pr-2 font-medium text-slate-600 text-right">
          Actual: Non-Default
        </div>
        <div className="border border-emerald-200 bg-emerald-50/70 rounded-lg p-3 text-center">
          <div className="text-[11px] text-emerald-800 font-medium">
            True Negative
          </div>
          <div className="text-xl font-semibold text-emerald-950 font-mono tabular-nums mt-0.5">
            {matrix.tn}
          </div>
          <div className="text-[11px] text-emerald-700 font-mono tabular-nums">
            {pct(matrix.tn)}
          </div>
        </div>
        <div className="border border-amber-200 bg-amber-50/70 rounded-lg p-3 text-center">
          <div className="text-[11px] text-amber-800 font-medium">
            False Positive
          </div>
          <div className="text-xl font-semibold text-amber-950 font-mono tabular-nums mt-0.5">
            {matrix.fp}
          </div>
          <div className="text-[11px] text-amber-700 font-mono tabular-nums">
            {pct(matrix.fp)}
          </div>
        </div>

        <div className="flex items-center justify-end pr-2 font-medium text-slate-600 text-right">
          Actual: Default
        </div>
        <div className="border border-red-200 bg-red-50/70 rounded-lg p-3 text-center">
          <div className="text-[11px] text-red-800 font-medium">
            False Negative
          </div>
          <div className="text-xl font-semibold text-red-950 font-mono tabular-nums mt-0.5">
            {matrix.fn}
          </div>
          <div className="text-[11px] text-red-700 font-mono tabular-nums">
            {pct(matrix.fn)}
          </div>
        </div>
        <div className="border border-blue-200 bg-blue-50/70 rounded-lg p-3 text-center">
          <div className="text-[11px] text-blue-800 font-medium">
            True Positive
          </div>
          <div className="text-xl font-semibold text-blue-950 font-mono tabular-nums mt-0.5">
            {matrix.tp}
          </div>
          <div className="text-[11px] text-blue-700 font-mono tabular-nums">
            {pct(matrix.tp)}
          </div>
        </div>
      </div>
    </div>
  );
};

interface FeatureImportanceChartProps {
  items: FeatureImportance[];
}

export const FeatureImportanceChart: React.FC<FeatureImportanceChartProps> = ({
  items,
}) => {
  const maxVal = Math.max(...items.map((i) => i.importancePct), 1);

  return (
    <div className="space-y-3">
      {items.map((item) => {
        const widthPct = Math.max(4, (item.importancePct / maxVal) * 100);
        return (
          <div key={item.key} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700">{item.label}</span>
              <span className="font-mono tabular-nums text-slate-900">
                {item.importancePct.toFixed(1)}%
              </span>
            </div>
            <div className="h-2 w-full bg-slate-100 rounded-sm overflow-hidden">
              <div
                className="h-full bg-blue-700 rounded-sm transition-all duration-200"
                style={{ width: `${widthPct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};

interface EdaRiskBandChartProps {
  records: LoanRecord[];
}

export const EdaRiskBandChart: React.FC<EdaRiskBandChartProps> = ({
  records,
}) => {
  const bands = [
    { label: "< 580", test: (s: number) => s < 580 },
    { label: "580 - 649", test: (s: number) => s >= 580 && s < 650 },
    { label: "650 - 719", test: (s: number) => s >= 650 && s < 720 },
    { label: "720 +", test: (s: number) => s >= 720 },
  ].map((band) => {
    const subset = records.filter((r) => band.test(r.creditScore));
    const defaults = subset.filter((r) => r.defaulted === 1).length;
    const rate = subset.length > 0 ? (defaults / subset.length) * 100 : 0;
    return {
      label: band.label,
      count: subset.length,
      defaults,
      rate,
    };
  });

  return (
    <div className="space-y-3.5">
      {bands.map((b) => (
        <div key={b.label} className="space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-700">
              Credit Score {b.label}{" "}
              <span className="text-slate-400 font-normal">
                ({b.count} loans)
              </span>
            </span>
            <span className="font-mono tabular-nums text-slate-900">
              {b.rate.toFixed(1)}% default rate
            </span>
          </div>
          <div className="h-2.5 w-full bg-slate-100 rounded-sm overflow-hidden">
            <div
              className={`h-full rounded-sm transition-all duration-200 ${
                b.rate >= 55
                  ? "bg-red-600"
                  : b.rate >= 25
                  ? "bg-amber-500"
                  : "bg-emerald-600"
              }`}
              style={{ width: `${Math.max(3, Math.min(100, b.rate))}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
};

export const EdaDtiBandChart: React.FC<EdaRiskBandChartProps> = ({
  records,
}) => {
  const bands = [
    { label: "< 20%", test: (d: number) => d < 20 },
    { label: "20% - 29%", test: (d: number) => d >= 20 && d < 30 },
    { label: "30% - 39%", test: (d: number) => d >= 30 && d < 40 },
    { label: "40% +", test: (d: number) => d >= 40 },
  ].map((band) => {
    const subset = records.filter((r) => band.test(r.dtiRatio));
    const defaults = subset.filter((r) => r.defaulted === 1).length;
    const rate = subset.length > 0 ? (defaults / subset.length) * 100 : 0;
    return {
      label: band.label,
      count: subset.length,
      rate,
    };
  });

  return (
    <div className="space-y-3.5">
      {bands.map((b) => (
        <div key={b.label} className="space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-700">
              DTI {b.label}{" "}
              <span className="text-slate-400 font-normal">
                ({b.count} loans)
              </span>
            </span>
            <span className="font-mono tabular-nums text-slate-900">
              {b.rate.toFixed(1)}% default rate
            </span>
          </div>
          <div className="h-2.5 w-full bg-slate-100 rounded-sm overflow-hidden">
            <div
              className={`h-full rounded-sm transition-all duration-200 ${
                b.rate >= 55
                  ? "bg-red-600"
                  : b.rate >= 25
                  ? "bg-amber-500"
                  : "bg-emerald-600"
              }`}
              style={{ width: `${Math.max(3, Math.min(100, b.rate))}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  );
};

