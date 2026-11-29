import React, { useEffect, useMemo, useRef } from "react";
import * as d3 from "d3";
import {
  scorePortfolio,
  type ModelType,
  type RiskTier,
  type TrainedCreditSuite,
} from "../ml/creditModel";

interface RiskDashboardProps {
  suite: TrainedCreditSuite;
  modelType: ModelType;
  onModelTypeChange: (m: ModelType) => void;
}

export const RiskDashboard: React.FC<RiskDashboardProps> = ({
  suite,
  modelType,
  onModelTypeChange,
}) => {
  const gaugeSvgRef = useRef<SVGSVGElement>(null);
  const donutSvgRef = useRef<SVGSVGElement>(null);
  const histSvgRef = useRef<SVGSVGElement>(null);

  const metrics = useMemo(() => {
    const scored = scorePortfolio(suite, suite.dataset, modelType);
    const total = Math.max(1, scored.length);

    const lowRisk = scored.filter((r) => r.riskTier === "Low Risk");
    const modRisk = scored.filter((r) => r.riskTier === "Moderate Risk");
    const highRisk = scored.filter((r) => r.riskTier === "High Risk");

    const approvalRatePct = (lowRisk.length / total) * 100;
    const passCutoffRatePct =
      (scored.filter((r) => r.predictedDefault === 0).length / total) * 100;

    const avgDefaultProbPct =
      (scored.reduce((acc, r) => acc + r.probability, 0) / total) * 100;

    const totalExposure = scored.reduce((acc, r) => acc + r.loanAmount, 0) || 1;
    const weightedRiskScore = Math.round(
      (scored.reduce((acc, r) => acc + r.probability * r.loanAmount, 0) /
        totalExposure) *
        100
    );

    const tierLabel: RiskTier =
      weightedRiskScore >= 60
        ? "High Risk"
        : weightedRiskScore >= 35
        ? "Moderate Risk"
        : "Low Risk";

    return {
      scored,
      totalCount: scored.length,
      totalExposure,
      approvedCount: lowRisk.length,
      approvalRatePct,
      passCutoffRatePct,
      avgDefaultProbPct,
      portfolioRiskScore: weightedRiskScore,
      tierLabel,
      tiers: [
        {
          label: "Low Risk",
          sublabel: "Standard Approval",
          count: lowRisk.length,
          pct: (lowRisk.length / total) * 100,
          exposure: lowRisk.reduce((s, r) => s + r.loanAmount, 0),
          color: "#16a34a",
        },
        {
          label: "Moderate Risk",
          sublabel: "Conditional Review",
          count: modRisk.length,
          pct: (modRisk.length / total) * 100,
          exposure: modRisk.reduce((s, r) => s + r.loanAmount, 0),
          color: "#d97706",
        },
        {
          label: "High Risk",
          sublabel: "Declined / Collateral",
          count: highRisk.length,
          pct: (highRisk.length / total) * 100,
          exposure: highRisk.reduce((s, r) => s + r.loanAmount, 0),
          color: "#dc2626",
        },
      ],
    };
  }, [suite, modelType]);

  // 1. D3 Semi-Circular Gauge for Portfolio Risk Score (0-100)
  useEffect(() => {
    const svgEl = gaugeSvgRef.current;
    if (!svgEl) return;

    const width = 260;
    const height = 152;
    const outerRadius = 104;
    const innerRadius = 74;
    const cx = width / 2;
    const cy = 126;

    const svg = d3.select(svgEl);
    svg.selectAll("*").remove();

    const g = svg
      .attr("viewBox", `0 0 ${width} ${height}`)
      .append("g")
      .attr("transform", `translate(${cx}, ${cy})`);

    const angleScale = d3
      .scaleLinear()
      .domain([0, 100])
      .range([-Math.PI / 2, Math.PI / 2])
      .clamp(true);

    const segments = [
      { start: 0, end: 35, color: "#16a34a" },
      { start: 35, end: 60, color: "#d97706" },
      { start: 60, end: 100, color: "#dc2626" },
    ];

    const arcGen = d3
      .arc<{ start: number; end: number }>()
      .innerRadius(innerRadius)
      .outerRadius(outerRadius)
      .startAngle((d) => angleScale(d.start))
      .endAngle((d) => angleScale(d.end))
      .padAngle(0.02)
      .cornerRadius(3);

    g.selectAll("path.segment")
      .data(segments)
      .enter()
      .append("path")
      .attr("class", "segment")
      .attr("d", (d) => arcGen(d) ?? "")
      .attr("fill", (d) => d.color)
      .attr("opacity", 0.22);

    // Active filled arc up to current Portfolio Risk Score
    const activeColor =
      metrics.portfolioRiskScore >= 60
        ? "#dc2626"
        : metrics.portfolioRiskScore >= 35
        ? "#d97706"
        : "#16a34a";

    const activeArc = d3
      .arc<number>()
      .innerRadius(innerRadius)
      .outerRadius(outerRadius)
      .startAngle(angleScale(0))
      .endAngle((score) => angleScale(score))
      .cornerRadius(3);

    g.append("path")
      .datum(metrics.portfolioRiskScore)
      .attr("d", (d) => activeArc(d) ?? "")
      .attr("fill", activeColor);

    // Needle marker
    const theta = angleScale(metrics.portfolioRiskScore) - Math.PI / 2;
    const needleLen = outerRadius + 4;
    g.append("line")
      .attr("x1", 0)
      .attr("y1", 0)
      .attr("x2", Math.cos(theta) * needleLen)
      .attr("y2", Math.sin(theta) * needleLen)
      .attr("stroke", "#0f172a")
      .attr("stroke-width", 2.2)
      .attr("stroke-linecap", "round");

    g.append("circle").attr("r", 4.5).attr("fill", "#0f172a");

    // Labels
    g.append("text")
      .attr("x", -outerRadius + 4)
      .attr("y", 18)
      .attr("text-anchor", "start")
      .attr("class", "fill-slate-400 text-[10px] font-mono")
      .text("0");

    g.append("text")
      .attr("x", outerRadius - 4)
      .attr("y", 18)
      .attr("text-anchor", "end")
      .attr("class", "fill-slate-400 text-[10px] font-mono")
      .text("100");
  }, [metrics.portfolioRiskScore]);

  // 2. D3 Donut Chart for Portfolio Tier Mix
  useEffect(() => {
    const svgEl = donutSvgRef.current;
    if (!svgEl) return;

    const size = 160;
    const radius = 72;
    const innerRadius = 48;

    const svg = d3.select(svgEl);
    svg.selectAll("*").remove();

    const g = svg
      .attr("viewBox", `0 0 ${size} ${size}`)
      .append("g")
      .attr("transform", `translate(${size / 2}, ${size / 2})`);

    const pie = d3
      .pie<(typeof metrics.tiers)[number]>()
      .value((d) => d.count)
      .sort(null)
      .padAngle(0.025);

    const arc = d3
      .arc<d3.PieArcDatum<(typeof metrics.tiers)[number]>>()
      .innerRadius(innerRadius)
      .outerRadius(radius)
      .cornerRadius(2);

    g.selectAll("path")
      .data(pie(metrics.tiers))
      .enter()
      .append("path")
      .attr("d", (d) => arc(d) ?? "")
      .attr("fill", (d) => d.data.color);

    g.append("text")
      .attr("text-anchor", "middle")
      .attr("dy", "-0.15em")
      .attr("class", "fill-slate-900 text-lg font-bold font-mono")
      .text(`${metrics.approvalRatePct.toFixed(0)}%`);

    g.append("text")
      .attr("text-anchor", "middle")
      .attr("dy", "1.2em")
      .attr("class", "fill-slate-500 text-[10px] font-medium")
      .text("Approved");
  }, [metrics.tiers, metrics.approvalRatePct]);

  // 3. D3 Histogram for Default Probability Distribution
  useEffect(() => {
    const svgEl = histSvgRef.current;
    if (!svgEl) return;

    const width = 460;
    const height = 190;
    const margin = { top: 18, right: 16, bottom: 32, left: 36 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const svg = d3.select(svgEl);
    svg.selectAll("*").remove();

    const g = svg
      .attr("viewBox", `0 0 ${width} ${height}`)
      .append("g")
      .attr("transform", `translate(${margin.left}, ${margin.top})`);

    const probsPct = metrics.scored.map((r) => r.probability * 100);

    const x = d3.scaleLinear().domain([0, 100]).range([0, innerW]);

    const binner = d3
      .bin<number, number>()
      .domain([0, 100])
      .thresholds(d3.range(0, 100, 10));

    const bins = binner(probsPct);
    const maxCount = d3.max(bins, (b) => b.length) ?? 1;

    const y = d3.scaleLinear().domain([0, maxCount]).nice().range([innerH, 0]);

    // Horizontal grid lines
    g.selectAll("line.grid-y")
      .data(y.ticks(4))
      .enter()
      .append("line")
      .attr("class", "grid-y")
      .attr("x1", 0)
      .attr("x2", innerW)
      .attr("y1", (d) => y(d))
      .attr("y2", (d) => y(d))
      .attr("stroke", "#e2e8f0")
      .attr("stroke-width", 1);

    // Bars colored by risk zone
    g.selectAll("rect.bar")
      .data(bins)
      .enter()
      .append("rect")
      .attr("class", "bar")
      .attr("x", (d) => x(d.x0 ?? 0) + 1.5)
      .attr("width", (d) => Math.max(0, x(d.x1 ?? 0) - x(d.x0 ?? 0) - 3))
      .attr("y", (d) => y(d.length))
      .attr("height", (d) => Math.max(0, innerH - y(d.length)))
      .attr("rx", 2)
      .attr("fill", (d) => {
        const mid = ((d.x0 ?? 0) + (d.x1 ?? 0)) / 2;
        if (mid >= 60) return "#dc2626";
        if (mid >= 35) return "#d97706";
        return "#16a34a";
      })
      .attr("opacity", 0.88);

    // Threshold line at 35% (Low Risk Approval Cutoff)
    g.append("line")
      .attr("x1", x(35))
      .attr("x2", x(35))
      .attr("y1", 0)
      .attr("y2", innerH)
      .attr("stroke", "#0f172a")
      .attr("stroke-width", 1.2)
      .attr("stroke-dasharray", "3 3");

    g.append("text")
      .attr("x", x(35) + 4)
      .attr("y", 9)
      .attr("class", "fill-slate-700 text-[9px] font-medium")
      .text("35% Approval Cutoff");

    // X Axis
    const xAxis = d3
      .axisBottom(x)
      .tickValues([0, 20, 35, 50, 70, 100])
      .tickFormat((d) => `${d}%`);

    const xAxisG = g
      .append("g")
      .attr("transform", `translate(0, ${innerH})`)
      .call(xAxis);

    xAxisG.selectAll("path, line").attr("stroke", "#cbd5e1");
    xAxisG
      .selectAll("text")
      .attr("class", "fill-slate-500 text-[10px] font-mono");

    // Y Axis
    const yAxis = d3.axisLeft(y).ticks(4).tickFormat(d3.format("d"));
    const yAxisG = g.append("g").call(yAxis);
    yAxisG.selectAll("path, line").attr("stroke", "#cbd5e1");
    yAxisG
      .selectAll("text")
      .attr("class", "fill-slate-500 text-[10px] font-mono");
  }, [metrics.scored]);

  const riskBadgeClass =
    metrics.tierLabel === "High Risk"
      ? "text-red-700 bg-red-50 border-red-200"
      : metrics.tierLabel === "Moderate Risk"
      ? "text-amber-800 bg-amber-50 border-amber-200"
      : "text-emerald-800 bg-emerald-50 border-emerald-200";

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
            Risk Dashboard
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Live portfolio summary across {metrics.totalCount} records scored with{" "}
            {suite.evaluations[modelType].modelLabel}.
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

      {/* Top 3 Primary Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500">
              Approval Rate (Low Risk)
            </div>
            <div className="text-3xl font-bold text-emerald-700 font-mono tabular-nums mt-1.5">
              {metrics.approvalRatePct.toFixed(1)}%
            </div>
          </div>
          <div className="text-xs text-slate-500 mt-3 pt-3 border-t border-slate-100 font-mono tabular-nums">
            {metrics.approvedCount} of {metrics.totalCount} loans under 35% cutoff ·{" "}
            {metrics.passCutoffRatePct.toFixed(1)}% under 50%
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between">
          <div>
            <div className="text-xs font-medium text-slate-500">
              Average Default Probability
            </div>
            <div className="text-3xl font-bold text-slate-900 font-mono tabular-nums mt-1.5">
              {metrics.avgDefaultProbPct.toFixed(1)}%
            </div>
          </div>
          <div className="text-xs text-slate-500 mt-3 pt-3 border-t border-slate-100 font-mono tabular-nums">
            Total exposure ${metrics.totalExposure.toLocaleString()}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-xs font-medium text-slate-500">
                Portfolio Risk Score
              </div>
              <div className="text-3xl font-bold text-slate-900 font-mono tabular-nums mt-1.5">
                {metrics.portfolioRiskScore}
                <span className="text-sm font-normal text-slate-400"> / 100</span>
              </div>
            </div>
            <span
              className={`px-2.5 py-1 text-xs font-medium border rounded ${riskBadgeClass}`}
            >
              {metrics.tierLabel}
            </span>
          </div>
          <div className="text-xs text-slate-500 mt-3 pt-3 border-t border-slate-100">
            Exposure-weighted delinquency index across active portfolio
          </div>
        </div>
      </div>

      {/* Three D3 Visualizations */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* D3 Gauge */}
        <div className="lg:col-span-3 bg-white border border-slate-200 rounded-lg p-5 flex flex-col items-center justify-between">
          <div className="w-full">
            <h2 className="text-sm font-semibold text-slate-900">
              Risk Score Gauge
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Exposure-weighted index
            </p>
          </div>
          <svg
            ref={gaugeSvgRef}
            className="w-full max-w-[240px] h-auto my-2"
            role="img"
            aria-label={`D3 Portfolio Risk Score gauge showing ${metrics.portfolioRiskScore} out of 100`}
          />
          <div className="w-full flex items-center justify-between text-[11px] text-slate-500 pt-2 border-t border-slate-100">
            <span>0-34 Low</span>
            <span>35-59 Mod</span>
            <span>60+ High</span>
          </div>
        </div>

        {/* D3 Donut */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Approval & Risk Tier Mix
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Share of borrowers by decision band
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-5 my-2">
            <svg
              ref={donutSvgRef}
              className="w-36 h-36 shrink-0"
              role="img"
              aria-label="D3 donut chart showing approval and risk tier breakdown"
            />
            <div className="w-full space-y-2.5 text-xs">
              {metrics.tiers.map((t) => (
                <div
                  key={t.label}
                  className="flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-xs shrink-0"
                      style={{ backgroundColor: t.color }}
                    />
                    <span className="font-medium text-slate-800 truncate">
                      {t.label}
                    </span>
                  </div>
                  <span className="font-mono tabular-nums text-slate-700 shrink-0">
                    {t.count} ({t.pct.toFixed(0)}%)
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* D3 Probability Distribution Histogram */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Default Probability Distribution
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Loan count across 10% risk intervals (D3 binned histogram)
            </p>
          </div>
          <svg
            ref={histSvgRef}
            className="w-full h-auto mt-2"
            role="img"
            aria-label="D3 histogram showing distribution of predicted default probabilities"
          />
        </div>
      </div>
    </section>
  );
};
