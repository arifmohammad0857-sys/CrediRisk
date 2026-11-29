import React, { useMemo, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { calculateLoanPayoffPlan } from "../ml/creditModel";

const PRE_LOAN_CHECKLIST = [
  {
    phase: "Days 1 - 30",
    title: "Lower Credit Card Balances",
    detail:
      "Pay down credit card balances so you use less than 30% of your limit. This single change often gives the fastest credit score boost.",
  },
  {
    phase: "Days 31 - 60",
    title: "Pause New Credit Applications & Set Auto-Pay",
    detail:
      "Avoid applying for extra cards or buy-now-pay-later plans. Turn on automatic minimum payments so zero due dates are ever missed.",
  },
  {
    phase: "Days 61 - 90",
    title: "Right-Size Your Loan & Gather Income Proof",
    detail:
      "Aim for total monthly EMIs under 35% of your monthly income. Keep salary slips, pension statements, or tax returns ready.",
  },
];

const CLEARANCE_HABITS = [
  {
    num: "01",
    title: "Pay Even One Extra Installment Per Year",
    body: "Putting a yearly bonus, tax refund, or 13th monthly installment straight toward your loan principal can cut 12 to 18 months off a 5-year loan.",
  },
  {
    num: "02",
    title: "Round Up Your Monthly Payment",
    body: "If your required monthly EMI is $365, paying $400 every month feels small in a household budget but steadily shrinks interest every single month.",
  },
  {
    num: "03",
    title: "Keep an Emergency Buffer Equal to 3 EMIs",
    body: "Before prepaying aggressively, keep three months of installments in a savings account so an unexpected medical or family expense never causes a late fee.",
  },
  {
    num: "04",
    title: "Check Prepayment Rules Before Signing",
    body: "Always ask your lender for zero foreclosure or part-prepayment penalties so you stay free to clear the balance early whenever you have spare savings.",
  },
  {
    num: "05",
    title: "Clear High-Interest Debt First",
    body: "If you carry credit card debt alongside a personal or auto loan, clear the highest-interest balance first (avalanche method) while paying minimums on others.",
  },
];

export const ClearanceGuideView: React.FC = () => {
  const [loanAmount, setLoanAmount] = useState(24000);
  const [annualRate, setAnnualRate] = useState(10.5);
  const [tenureYears, setTenureYears] = useState(5);
  const [extraMonthly, setExtraMonthly] = useState(100);

  const plan = useMemo(
    () => calculateLoanPayoffPlan(loanAmount, annualRate, tenureYears, extraMonthly),
    [loanAmount, annualRate, tenureYears, extraMonthly]
  );

  return (
    <div className="space-y-10">
      <div className="max-w-2xl">
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight text-balance">
          Complete Guide to Getting Approved & Clearing Your Loan Debt-Free
        </h1>
        <p className="text-base text-slate-600 mt-2 leading-relaxed">
          Use this simple repayment planner to see how small extra monthly payments shorten your loan duration and reduce total interest.
        </p>
      </div>

      {/* Interactive Repayment & Clearance Simulator */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
        <div className="border-b border-slate-100 pb-4">
          <h2 className="text-base font-semibold text-slate-900">
            Loan Repayment & Early Clearance Planner
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Adjust the sliders to compare a regular repayment schedule against paying a little extra each month.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 space-y-5">
            <div>
              <div className="flex justify-between text-sm mb-1.5">
                <label htmlFor="guide-amount" className="font-medium text-slate-800">
                  Loan Amount
                </label>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  ${loanAmount.toLocaleString()}
                </span>
              </div>
              <input
                id="guide-amount"
                type="range"
                min={2000}
                max={100000}
                step={1000}
                value={loanAmount}
                onChange={(e) => setLoanAmount(Number(e.target.value))}
                className="w-full accent-blue-700 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-sm mb-1.5">
                <label htmlFor="guide-rate" className="font-medium text-slate-800">
                  Annual Interest Rate
                </label>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {annualRate.toFixed(1)}%
                </span>
              </div>
              <input
                id="guide-rate"
                type="range"
                min={5}
                max={24}
                step={0.5}
                value={annualRate}
                onChange={(e) => setAnnualRate(Number(e.target.value))}
                className="w-full accent-blue-700 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-sm mb-1.5">
                <label htmlFor="guide-tenure" className="font-medium text-slate-800">
                  Repayment Period
                </label>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {tenureYears} {tenureYears === 1 ? "Year" : "Years"}
                </span>
              </div>
              <input
                id="guide-tenure"
                type="range"
                min={1}
                max={10}
                step={1}
                value={tenureYears}
                onChange={(e) => setTenureYears(Number(e.target.value))}
                className="w-full accent-blue-700 cursor-pointer"
              />
            </div>

            <div className="pt-2 border-t border-slate-100">
              <div className="flex justify-between text-sm mb-1.5">
                <label htmlFor="guide-extra" className="font-medium text-emerald-800">
                  Extra Monthly Payment to Clear Faster
                </label>
                <span className="font-mono tabular-nums font-semibold text-emerald-800">
                  +${extraMonthly}/mo
                </span>
              </div>
              <input
                id="guide-extra"
                type="range"
                min={0}
                max={800}
                step={25}
                value={extraMonthly}
                onChange={(e) => setExtraMonthly(Number(e.target.value))}
                className="w-full accent-emerald-700 cursor-pointer"
              />
              <p className="text-xs text-slate-500 mt-1">
                100% of any extra monthly amount goes straight toward reducing your loan balance.
              </p>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="border border-slate-200 rounded-lg p-3.5">
                <div className="text-xs text-slate-500">Required Monthly EMI</div>
                <div className="text-xl font-semibold text-slate-900 font-mono tabular-nums mt-1">
                  ${plan.monthlyEmi.toLocaleString()}
                </div>
              </div>
              <div className="border border-slate-200 rounded-lg p-3.5">
                <div className="text-xs text-slate-500">Total Monthly Paid</div>
                <div className="text-xl font-semibold text-slate-900 font-mono tabular-nums mt-1">
                  ${plan.totalMonthlyPayment.toLocaleString()}
                </div>
              </div>
              <div className="border border-emerald-200 bg-emerald-50/70 rounded-lg p-3.5">
                <div className="text-xs text-emerald-800">Time Saved</div>
                <div className="text-xl font-semibold text-emerald-900 font-mono tabular-nums mt-1">
                  {plan.monthsSaved} mos
                </div>
              </div>
              <div className="border border-emerald-200 bg-emerald-50/70 rounded-lg p-3.5">
                <div className="text-xs text-emerald-800">Interest Saved</div>
                <div className="text-xl font-semibold text-emerald-900 font-mono tabular-nums mt-1">
                  ${plan.interestSaved.toLocaleString()}
                </div>
              </div>
            </div>

            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700">
                  Year-by-Year Payoff Schedule
                </span>
                <span className="font-mono tabular-nums text-slate-500">
                  Cleared in {plan.acceleratedMonths} of {plan.standardMonths} months
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-semibold text-slate-600">
                      <th className="py-2.5 px-4">Year</th>
                      <th className="py-2.5 px-4 text-right">Principal Cleared</th>
                      <th className="py-2.5 px-4 text-right">Interest Paid</th>
                      <th className="py-2.5 px-4 text-right">Remaining Balance</th>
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

      {/* 30-60-90 Day Preparation Checklist */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            90-Day Plan Before You Apply
          </h2>
          <p className="text-sm text-slate-600">
            If your eligibility result showed Moderate or High Risk, follow these three monthly milestones before submitting a bank application.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {PRE_LOAN_CHECKLIST.map((item) => (
            <div
              key={item.phase}
              className="bg-white border border-slate-200 rounded-xl p-5 space-y-2"
            >
              <div className="text-xs font-semibold text-blue-700 font-mono">
                {item.phase}
              </div>
              <h3 className="text-base font-semibold text-slate-900">
                {item.title}
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                {item.detail}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 5 Golden Habits to Clear Any Loan */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Five Habits to Clear Any Loan Stress-Free
          </h2>
          <p className="text-sm text-slate-600">
            Simple everyday habits that protect your credit score and save thousands in interest.
          </p>
        </div>

        <div className="divide-y divide-slate-100">
          {CLEARANCE_HABITS.map((habit) => (
            <div
              key={habit.num}
              className="py-4 first:pt-0 last:pb-0 flex items-start gap-4"
            >
              <div className="text-sm font-mono font-semibold text-blue-700 pt-0.5 shrink-0">
                {habit.num}.
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <span>{habit.title}</span>
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {habit.body}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
