import React, { useEffect, useMemo, useRef, useState } from "react";
import * as d3 from "d3";
import { calculateLoanPayoffPlan } from "../ml/creditModel";

type TenureUnit = "years" | "months";

export const EmiCalculator: React.FC = () => {
  const [loanAmount, setLoanAmount] = useState(25000);
  const [annualRate, setAnnualRate] = useState(10.5);
  const [tenureUnit, setTenureUnit] = useState<TenureUnit>("years");
  const [tenureValue, setTenureValue] = useState(5);
  const [extraMonthly, setExtraMonthly] = useState(100);

  const donutRef = useRef<SVGSVGElement>(null);
  const barChartRef = useRef<SVGSVGElement>(null);

  const tenureYears = useMemo(() => {
    if (tenureUnit === "years") return Math.max(1, Math.min(30, tenureValue));
    return Math.max(1 / 12, Math.min(30, tenureValue / 12));
  }, [tenureUnit, tenureValue]);

  const plan = useMemo(
    () =>
      calculateLoanPayoffPlan(
        loanAmount,
        annualRate,
        tenureYears,
        extraMonthly
      ),
    [loanAmount, annualRate, tenureYears, extraMonthly]
  );

  const totalInterestUsed =
    extraMonthly > 0
      ? plan.acceleratedTotalInterest
      : plan.standardTotalInterest;
  const totalPaymentUsed = plan.loanAmount + totalInterestUsed;
  const principalSharePct =
    totalPaymentUsed > 0 ? (plan.loanAmount / totalPaymentUsed) * 100 : 100;
  const interestSharePct = 100 - principalSharePct;

  const handleTenureUnitChange = (nextUnit: TenureUnit) => {
    if (nextUnit === tenureUnit) return;
    if (nextUnit === "months") {
      setTenureValue(Math.max(6, Math.round(tenureValue * 12)));
    } else {
      setTenureValue(Math.max(1, Math.round(tenureValue / 12)));
    }
    setTenureUnit(nextUnit);
  };

  // 1. D3 Principal vs Interest Donut Chart
  useEffect(() => {
    const svgEl = donutRef.current;
    if (!svgEl) return;

    const size = 168;
    const outerR = 74;
    const innerR = 48;

    const svg = d3.select(svgEl);
    svg.selectAll("*").remove();

    const g = svg
      .attr("viewBox", `0 0 ${size} ${size}`)
      .append("g")
      .attr("transform", `translate(${size / 2}, ${size / 2})`);

    const slices = [
      { label: "Principal", value: plan.loanAmount, color: "#1d4ed8" },
      { label: "Interest", value: Math.max(1, totalInterestUsed), color: "#d97706" },
    ];

    const pie = d3
      .pie<(typeof slices)[number]>()
      .value((d) => d.value)
      .sort(null)
      .padAngle(0.025);

    const arc = d3
      .arc<d3.PieArcDatum<(typeof slices)[number]>>()
      .innerRadius(innerR)
      .outerRadius(outerR)
      .cornerRadius(2);

    g.selectAll("path")
      .data(pie(slices))
      .enter()
      .append("path")
      .attr("d", (d) => arc(d) ?? "")
      .attr("fill", (d) => d.data.color);

    g.append("text")
      .attr("text-anchor", "middle")
      .attr("dy", "-0.15em")
      .attr("class", "fill-slate-900 text-sm font-bold font-mono")
      .text(`$${plan.monthlyEmi.toLocaleString()}`);

    g.append("text")
      .attr("text-anchor", "middle")
      .attr("dy", "1.25em")
      .attr("class", "fill-slate-500 text-[10px] font-medium")
      .text("Monthly EMI");
  }, [plan.loanAmount, plan.monthlyEmi, totalInterestUsed]);

  // 2. D3 Yearly Principal vs Interest Stacked Bar Chart
  useEffect(() => {
    const svgEl = barChartRef.current;
    if (!svgEl) return;

    const width = 460;
    const height = 210;
    const margin = { top: 14, right: 12, bottom: 28, left: 48 };
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;

    const svg = d3.select(svgEl);
    svg.selectAll("*").remove();

    const g = svg
      .attr("viewBox", `0 0 ${width} ${height}`)
      .append("g")
      .attr("transform", `translate(${margin.left}, ${margin.top})`);

    const rows = plan.yearlySchedule.slice(0, 15);
    const x = d3
      .scaleBand<string>()
      .domain(rows.map((r) => `Y${r.year}`))
      .range([0, innerW])
      .padding(0.28);

    const maxYearlyTotal =
      d3.max(rows, (r) => r.principalPaid + r.interestPaid) ?? 1000;
    const y = d3
      .scaleLinear()
      .domain([0, maxYearlyTotal])
      .nice()
      .range([innerH, 0]);

    // Grid lines
    g.selectAll("line.grid")
      .data(y.ticks(4))
      .enter()
      .append("line")
      .attr("class", "grid")
      .attr("x1", 0)
      .attr("x2", innerW)
      .attr("y1", (d) => y(d))
      .attr("y2", (d) => y(d))
      .attr("stroke", "#e2e8f0")
      .attr("stroke-width", 1);

    // Stacked bars: Principal (bottom, blue) + Interest (top, amber)
    g.selectAll("rect.principal")
      .data(rows)
      .enter()
      .append("rect")
      .attr("class", "principal")
      .attr("x", (d) => x(`Y${d.year}`) ?? 0)
      .attr("width", x.bandwidth())
      .attr("y", (d) => y(d.principalPaid))
      .attr("height", (d) => Math.max(0, innerH - y(d.principalPaid)))
      .attr("fill", "#1d4ed8")
      .attr("rx", 1.5);

    g.selectAll("rect.interest")
      .data(rows)
      .enter()
      .append("rect")
      .attr("class", "interest")
      .attr("x", (d) => x(`Y${d.year}`) ?? 0)
      .attr("width", x.bandwidth())
      .attr("y", (d) => y(d.principalPaid + d.interestPaid))
      .attr("height", (d) =>
        Math.max(0, y(d.principalPaid) - y(d.principalPaid + d.interestPaid))
      )
      .attr("fill", "#d97706")
      .attr("rx", 1.5);

    const xAxis = d3.axisBottom(x);
    const xAxisG = g
      .append("g")
      .attr("transform", `translate(0, ${innerH})`)
      .call(xAxis);
    xAxisG.selectAll("path, line").attr("stroke", "#cbd5e1");
    xAxisG
      .selectAll("text")
      .attr("class", "fill-slate-500 text-[10px] font-mono");

    const yAxis = d3
      .axisLeft(y)
      .ticks(4)
      .tickFormat((d) => `$${Math.round(Number(d) / 1000)}k`);
    const yAxisG = g.append("g").call(yAxis);
    yAxisG.selectAll("path, line").attr("stroke", "#cbd5e1");
    yAxisG
      .selectAll("text")
      .attr("class", "fill-slate-500 text-[10px] font-mono");
  }, [plan.yearlySchedule]);

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Interactive EMI & Repayment Calculator
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Enter your loan amount, interest rate, and tenure to visualize your exact monthly installment and yearly payoff split.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
          <button
            type="button"
            onClick={() => handleTenureUnitChange("years")}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tenureUnit === "years"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Years
          </button>
          <button
            type="button"
            onClick={() => handleTenureUnitChange("months")}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tenureUnit === "months"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Months
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Numeric Inputs + Range Sliders */}
        <div className="lg:col-span-5 space-y-5">
          <div>
            <div className="flex items-center justify-between gap-3 mb-2">
              <label
                htmlFor="emi-amount-input"
                className="text-sm font-medium text-slate-800"
              >
                Loan Amount ($)
              </label>
              <input
                id="emi-amount-input"
                type="number"
                min={1000}
                max={250000}
                step={500}
                value={loanAmount}
                onChange={(e) =>
                  setLoanAmount(
                    Math.max(500, Math.min(500000, Number(e.target.value) || 0))
                  )
                }
                className="w-32 px-3 py-1.5 text-right text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
            <input
              aria-label="Loan Amount slider"
              type="range"
              min={1000}
              max={150000}
              step={1000}
              value={Math.min(150000, loanAmount)}
              onChange={(e) => setLoanAmount(Number(e.target.value))}
              className="w-full accent-blue-700 cursor-pointer"
            />
            <div className="flex justify-between text-[11px] text-slate-400 font-mono tabular-nums mt-0.5">
              <span>$1,000</span>
              <span>$75,000</span>
              <span>$150,000</span>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between gap-3 mb-2">
              <label
                htmlFor="emi-rate-input"
                className="text-sm font-medium text-slate-800"
              >
                Interest Rate (% p.a.)
              </label>
              <input
                id="emi-rate-input"
                type="number"
                min={1}
                max={30}
                step={0.1}
                value={annualRate}
                onChange={(e) =>
                  setAnnualRate(
                    Math.max(1, Math.min(30, Number(e.target.value) || 1))
                  )
                }
                className="w-24 px-3 py-1.5 text-right text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
            <input
              aria-label="Interest Rate slider"
              type="range"
              min={4}
              max={24}
              step={0.25}
              value={Math.min(24, Math.max(4, annualRate))}
              onChange={(e) => setAnnualRate(Number(e.target.value))}
              className="w-full accent-blue-700 cursor-pointer"
            />
            <div className="flex justify-between text-[11px] text-slate-400 font-mono tabular-nums mt-0.5">
              <span>4%</span>
              <span>14%</span>
              <span>24%</span>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between gap-3 mb-2">
              <label
                htmlFor="emi-tenure-input"
                className="text-sm font-medium text-slate-800"
              >
                Loan Tenure ({tenureUnit === "years" ? "Years" : "Months"})
              </label>
              <input
                id="emi-tenure-input"
                type="number"
                min={tenureUnit === "years" ? 1 : 6}
                max={tenureUnit === "years" ? 30 : 360}
                step={1}
                value={tenureValue}
                onChange={(e) =>
                  setTenureValue(
                    Math.max(1, Math.round(Number(e.target.value) || 1))
                  )
                }
                className="w-24 px-3 py-1.5 text-right text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>
            <input
              aria-label="Loan Tenure slider"
              type="range"
              min={tenureUnit === "years" ? 1 : 6}
              max={tenureUnit === "years" ? 15 : 180}
              step={tenureUnit === "years" ? 1 : 6}
              value={
                tenureUnit === "years"
                  ? Math.min(15, tenureValue)
                  : Math.min(180, tenureValue)
              }
              onChange={(e) => setTenureValue(Number(e.target.value))}
              className="w-full accent-blue-700 cursor-pointer"
            />
            <div className="flex justify-between text-[11px] text-slate-400 font-mono tabular-nums mt-0.5">
              <span>{tenureUnit === "years" ? "1 yr" : "6 mos"}</span>
              <span>{tenureUnit === "years" ? "8 yrs" : "96 mos"}</span>
              <span>{tenureUnit === "years" ? "15 yrs" : "180 mos"}</span>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100">
            <div className="flex items-center justify-between text-sm mb-1.5">
              <label
                htmlFor="emi-extra-slider"
                className="font-medium text-emerald-800"
              >
                Optional Extra Monthly Payment
              </label>
              <span className="font-mono tabular-nums font-semibold text-emerald-800">
                +${extraMonthly}/mo
              </span>
            </div>
            <input
              id="emi-extra-slider"
              type="range"
              min={0}
              max={800}
              step={25}
              value={extraMonthly}
              onChange={(e) => setExtraMonthly(Number(e.target.value))}
              className="w-full accent-emerald-700 cursor-pointer"
            />
            <p className="text-xs text-slate-500 mt-1">
              Adding extra each month reduces total interest and clears your loan earlier.
            </p>
          </div>
        </div>

        {/* Right: KPI Strip + D3 Payment Visualizations */}
        <div className="lg:col-span-7 space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="border border-slate-200 rounded-lg p-3.5">
              <div className="text-xs text-slate-500">Monthly EMI</div>
              <div className="text-xl font-semibold text-slate-900 font-mono tabular-nums mt-1">
                ${plan.monthlyEmi.toLocaleString()}
              </div>
            </div>
            <div className="border border-slate-200 rounded-lg p-3.5">
              <div className="text-xs text-slate-500">Total Interest</div>
              <div className="text-xl font-semibold text-amber-700 font-mono tabular-nums mt-1">
                ${totalInterestUsed.toLocaleString()}
              </div>
            </div>
            <div className="border border-slate-200 rounded-lg p-3.5">
              <div className="text-xs text-slate-500">Total Payable</div>
              <div className="text-xl font-semibold text-slate-900 font-mono tabular-nums mt-1">
                ${totalPaymentUsed.toLocaleString()}
              </div>
            </div>
            <div className="border border-emerald-200 bg-emerald-50/70 rounded-lg p-3.5">
              <div className="text-xs text-emerald-800">Interest Saved</div>
              <div className="text-xl font-semibold text-emerald-900 font-mono tabular-nums mt-1">
                ${plan.interestSaved.toLocaleString()}
              </div>
            </div>
          </div>

          {/* Two D3 Visualizations Side by Side */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-5 border border-slate-200 rounded-lg p-4 flex flex-col items-center justify-between">
              <div className="w-full text-xs font-semibold text-slate-800">
                Principal vs. Interest Mix
              </div>
              <svg
                ref={donutRef}
                className="w-40 h-40 my-2"
                role="img"
                aria-label="D3 donut chart showing principal versus interest share"
              />
              <div className="w-full space-y-1.5 text-xs pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-slate-700">
                    <span className="w-2.5 h-2.5 rounded-xs bg-blue-700" />
                    <span>Principal</span>
                  </span>
                  <span className="font-mono tabular-nums font-medium text-slate-900">
                    {principalSharePct.toFixed(1)}%
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-slate-700">
                    <span className="w-2.5 h-2.5 rounded-xs bg-amber-600" />
                    <span>Interest</span>
                  </span>
                  <span className="font-mono tabular-nums font-medium text-slate-900">
                    {interestSharePct.toFixed(1)}%
                  </span>
                </div>
              </div>
            </div>

            <div className="md:col-span-7 border border-slate-200 rounded-lg p-4 flex flex-col justify-between">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <span className="text-xs font-semibold text-slate-800">
                  Yearly Repayment Breakdown
                </span>
                <span className="text-[11px] text-slate-500 font-mono tabular-nums">
                  Clears in {plan.acceleratedMonths} mos
                  {plan.monthsSaved > 0 ? ` (${plan.monthsSaved} saved)` : ""}
                </span>
              </div>
              <svg
                ref={barChartRef}
                className="w-full h-auto"
                role="img"
                aria-label="D3 stacked bar chart showing yearly principal and interest payments"
              />
            </div>
          </div>

          {/* Compact Yearly Amortization Table */}
          <div className="border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-700">
                Year-by-Year Amortization Schedule
              </span>
              <span className="font-mono tabular-nums text-slate-500">
                ${plan.totalMonthlyPayment.toLocaleString()}/mo total outflow
              </span>
            </div>
            <div className="overflow-x-auto max-h-60">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold text-slate-600 bg-white sticky top-0">
                    <th className="py-2 px-4">Year</th>
                    <th className="py-2 px-4 text-right">Principal Cleared</th>
                    <th className="py-2 px-4 text-right">Interest Paid</th>
                    <th className="py-2 px-4 text-right">Remaining Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {plan.yearlySchedule.map((row) => (
                    <tr key={row.year} className="h-9">
                      <td className="px-4 font-medium text-slate-900 font-mono tabular-nums">
                        Year {row.year}
                      </td>
                      <td className="px-4 text-right font-mono tabular-nums text-emerald-700">
                        ${row.principalPaid.toLocaleString()}
                      </td>
                      <td className="px-4 text-right font-mono tabular-nums text-slate-600">
                        ${row.interestPaid.toLocaleString()}
                      </td>
                      <td className="px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                        ${row.remainingBalance.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
