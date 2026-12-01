import type {
  BankMatchResult,
  BankMatcherApplicantInput,
  MlAssessmentContext,
  SmartRecommendationSummary,
} from "../../shared/bankMatcherTypes";

function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

export function generateSmartRecommendations(
  input: BankMatcherApplicantInput,
  results: BankMatchResult[],
  mlAssessment: MlAssessmentContext | null
): SmartRecommendationSummary {
  const eligibleBanks = results
    .filter((r) => r.eligibilityStatus === "MEETS CRITERIA")
    .map((r) => r.bankName);

  const reviewNeededBanks = results
    .filter((r) => r.eligibilityStatus === "NEEDS REVIEW")
    .map((r) => r.bankName);

  const ineligibleBanks = results
    .filter((r) => r.eligibilityStatus === "DOES NOT MEET CRITERIA")
    .map((r) => r.bankName);

  // Collect missing user fields
  const missingInformation: string[] = [];
  if (input.age === null) missingInformation.push("Applicant age");
  if (input.monthlyIncome === null) missingInformation.push("Monthly income");
  if (!input.employmentType) missingInformation.push("Employment type");
  if (input.employmentExperienceYears === null)
    missingInformation.push("Employment experience (years)");
  if (input.creditScore === null) missingInformation.push("Credit score");
  if (input.existingMonthlyEmi === null)
    missingInformation.push("Existing monthly EMI obligations");
  if (input.requestedLoanAmount === null)
    missingInformation.push("Requested loan amount");
  if (input.preferredTenureMonths === null)
    missingInformation.push("Preferred loan tenure");

  // Affordability check using lowest available EMI or representative sample EMI
  let affordabilityStatus: SmartRecommendationSummary["affordabilityStatus"] =
    "Insufficient Data";
  let affordabilityDetail =
    "Provide monthly income, existing EMI, requested loan amount, and preferred tenure (with sample rate estimation enabled) to assess monthly affordability.";

  const emiValues = results
    .map((r) => r.estimatedMonthlyEmi)
    .filter((v): v is number => v !== null && v > 0);

  if (
    input.monthlyIncome !== null &&
    input.monthlyIncome > 0 &&
    input.existingMonthlyEmi !== null &&
    emiValues.length > 0
  ) {
    const medianEmi = emiValues.sort((a, b) => a - b)[
      Math.floor(emiValues.length / 2)
    ];
    const totalOutflow = input.existingMonthlyEmi + medianEmi;
    const totalRatio = (totalOutflow / input.monthlyIncome) * 100;

    if (totalRatio <= 35) {
      affordabilityStatus = "Comfortable";
      affordabilityDetail = `Estimated total monthly debt outflow (${formatInr(totalOutflow)}/mo, or ${totalRatio.toFixed(1)}% of income) fits comfortably within recommended limits.`;
    } else if (totalRatio <= 48) {
      affordabilityStatus = "Moderate";
      affordabilityDetail = `Estimated total debt outflow (${formatInr(totalOutflow)}/mo, or ${totalRatio.toFixed(1)}% of income) is manageable, though lenders may check bank balances closely.`;
    } else {
      affordabilityStatus = "Stretched";
      affordabilityDetail = `Estimated total debt outflow (${formatInr(totalOutflow)}/mo, or ${totalRatio.toFixed(1)}% of income) appears stretched. Lowering the loan amount or extending tenure is recommended.`;
    }
  } else if (
    input.monthlyIncome !== null &&
    input.monthlyIncome > 0 &&
    input.existingMonthlyEmi !== null
  ) {
    const existingRatio = (input.existingMonthlyEmi / input.monthlyIncome) * 100;
    if (existingRatio > 45) {
      affordabilityStatus = "Stretched";
      affordabilityDetail = `Existing monthly EMIs already consume ${existingRatio.toFixed(1)}% of monthly income before adding a new loan.`;
    }
  }

  // Practical improvement suggestions
  const improvementSuggestions: string[] = [];

  if (missingInformation.length > 0) {
    improvementSuggestions.push(
      `Complete missing profile inputs (${missingInformation.join(", ")}) to resolve NEEDS REVIEW classifications.`
    );
  }

  if (input.creditScore !== null && input.creditScore < 720) {
    improvementSuggestions.push(
      `Your credit score (${input.creditScore}) is below the 720+ tier required by several private lenders; paying down revolving card balances and keeping 100% on-time payments can expand eligible options.`
    );
  }

  if (
    input.monthlyIncome !== null &&
    input.monthlyIncome > 0 &&
    input.existingMonthlyEmi !== null &&
    (input.existingMonthlyEmi / input.monthlyIncome) * 100 > 35
  ) {
    improvementSuggestions.push(
      "Existing monthly EMIs exceed 35% of income. Clearing smaller short-term obligations first improves Debt-to-Income headroom across all banks."
    );
  }

  if (
    input.loanCategory === "Education Loan" &&
    input.employmentType !== "Student (with Co-Applicant)"
  ) {
    improvementSuggestions.push(
      "For Education Loans, including an earning parent or guardian as a financial co-applicant helps satisfy bank income floors."
    );
  }

  if (
    mlAssessment &&
    (mlAssessment.riskTier === "High Risk" ||
      mlAssessment.riskTier === "Moderate Risk")
  ) {
    improvementSuggestions.push(
      `CrediRisk ML assessment flagged ${mlAssessment.riskTier} (${mlAssessment.probabilityPct.toFixed(1)}% risk index); lowering requested loan-to-income ratio or adding a co-applicant can strengthen underwriting readiness.`
    );
  }

  if (improvementSuggestions.length === 0) {
    improvementSuggestions.push(
      "Your profile aligns well with known sample criteria. Request official sanction quotes from 2–3 banks and compare processing fees and prepayment terms before applying."
    );
  }

  return {
    eligibleBanks,
    reviewNeededBanks,
    ineligibleBanks,
    affordabilityStatus,
    affordabilityDetail,
    missingInformation,
    improvementSuggestions,
    disclaimer:
      "Important: Bank criteria, rate ranges, and compatibility scores shown here use development sample data and are not real bank approvals or binding offers. Always verify current rates and terms directly on each bank's official website.",
  };
}
