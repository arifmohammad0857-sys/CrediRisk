import React from "react";
import { CheckCircle2 } from "lucide-react";
import { EmiCalculator } from "./EmiCalculator";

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
  return (
    <div className="space-y-10">
      <div className="max-w-2xl">
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight text-balance">
          Complete Guide to Getting Approved & Clearing Your Loan Debt-Free
        </h1>
        <p className="text-base text-slate-600 mt-2 leading-relaxed">
          Calculate your monthly EMI, visualize principal versus interest across your repayment schedule, and follow proven steps to finish debt-free sooner.
        </p>
      </div>

      {/* Dedicated Interactive EMI Calculator */}
      <EmiCalculator />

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
