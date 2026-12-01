import type {
  BankLoanProduct,
  BankMatchResult,
  BankMatcherApplicantInput,
  BankProfile,
  EligibilityCheckDetail,
  EligibilityClassification,
  MlAssessmentContext,
} from "../../shared/bankMatcherTypes";
import { buildEligibilityExplanation } from "./eligibility_explanation";

function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

export function calculateMonthlyEmi(
  principal: number,
  annualRatePct: number,
  tenureMonths: number
): number {
  const p = Math.max(1000, principal);
  const n = Math.max(1, Math.round(tenureMonths));
  const r = Math.max(0.00001, annualRatePct / 100 / 12);
  const pow = Math.pow(1 + r, n);
  return Math.round((p * r * pow) / (pow - 1));
}

function estimateEligibleLoanCapacity(
  input: BankMatcherApplicantInput,
  product: BankLoanProduct,
  assumedRatePct: number | null
): number | null {
  if (input.monthlyIncome === null || input.monthlyIncome <= 0) {
    return null;
  }
  const existingEmi = input.existingMonthlyEmi ?? 0;
  const maxDtiRatio = product.criteria.maxDtiRatio ?? 45;
  const maxTotalMonthlyDebt = (input.monthlyIncome * maxDtiRatio) / 100;
  const availableEmiRoom = Math.max(0, maxTotalMonthlyDebt - existingEmi);
  const tenureMonths =
    input.preferredTenureMonths ?? product.criteria.maxTenureMonths ?? 60;
  const clampedTenure = Math.min(
    tenureMonths,
    product.criteria.maxTenureMonths ?? tenureMonths
  );
  const effectiveRate = assumedRatePct ?? 11.0;
  const r = effectiveRate / 100 / 12;
  const pow = Math.pow(1 + r, clampedTenure);
  const maxPrincipalByIncome =
    availableEmiRoom > 0
      ? Math.floor((availableEmiRoom * (pow - 1)) / (r * pow))
      : 0;

  const productCap = product.criteria.maxLoanAmount ?? maxPrincipalByIncome;
  const capped = Math.min(maxPrincipalByIncome, productCap);
  if (product.criteria.minLoanAmount !== null && capped < product.criteria.minLoanAmount) {
    return 0;
  }
  return Math.max(0, Math.round(capped / 1000) * 1000);
}

function computeCompatibilityScore(
  input: BankMatcherApplicantInput,
  product: BankLoanProduct,
  estimatedEmi: number | null,
  mlAssessment: MlAssessmentContext | null
): number {
  const criteria = product.criteria;
  let earnedWeight = 0;
  let availableWeight = 0;

  // 1. Credit score cushion (max 30 pts)
  if (input.creditScore !== null && criteria.minCreditScore !== null) {
    availableWeight += 30;
    const diff = input.creditScore - criteria.minCreditScore;
    if (diff >= 80) earnedWeight += 30;
    else if (diff >= 35) earnedWeight += 26;
    else if (diff >= 0) earnedWeight += 21;
    else if (diff >= -40) earnedWeight += 10;
    else earnedWeight += 2;
  }

  // 2. Income headroom above bank floor (max 25 pts)
  if (input.monthlyIncome !== null && criteria.minMonthlyIncome !== null) {
    availableWeight += 25;
    const ratio = input.monthlyIncome / Math.max(1, criteria.minMonthlyIncome);
    if (ratio >= 2.2) earnedWeight += 25;
    else if (ratio >= 1.5) earnedWeight += 21;
    else if (ratio >= 1.0) earnedWeight += 16;
    else if (ratio >= 0.75) earnedWeight += 8;
    else earnedWeight += 2;
  }

  // 3. Debt-to-income & affordability cushion (max 25 pts)
  if (
    input.monthlyIncome !== null &&
    input.monthlyIncome > 0 &&
    input.existingMonthlyEmi !== null &&
    criteria.maxDtiRatio !== null
  ) {
    availableWeight += 25;
    const totalMonthlyOutflow = input.existingMonthlyEmi + (estimatedEmi ?? 0);
    const totalDti = (totalMonthlyOutflow / input.monthlyIncome) * 100;
    const margin = criteria.maxDtiRatio - totalDti;
    if (margin >= 15) earnedWeight += 25;
    else if (margin >= 5) earnedWeight += 20;
    else if (margin >= 0) earnedWeight += 14;
    else if (margin >= -10) earnedWeight += 6;
    else earnedWeight += 1;
  }

  // 4. Employment & tenure alignment (max 10 pts)
  if (
    input.employmentExperienceYears !== null &&
    criteria.minEmploymentYears !== null
  ) {
    availableWeight += 10;
    const diff = input.employmentExperienceYears - criteria.minEmploymentYears;
    if (diff >= 3) earnedWeight += 10;
    else if (diff >= 0) earnedWeight += 8;
    else earnedWeight += 3;
  }

  // 5. CrediRisk ML Risk Alignment factor (max 10 pts)
  if (mlAssessment) {
    availableWeight += 10;
    if (mlAssessment.probabilityPct < 35) earnedWeight += 10;
    else if (mlAssessment.probabilityPct < 60) earnedWeight += 6;
    else earnedWeight += 2;
  }

  if (availableWeight === 0) return 0;
  return Math.max(0, Math.min(100, Math.round((earnedWeight / availableWeight) * 100)));
}

export function evaluateBankProduct(
  bank: BankProfile,
  product: BankLoanProduct,
  input: BankMatcherApplicantInput,
  mlAssessment: MlAssessmentContext | null = null
): BankMatchResult {
  const c = product.criteria;
  const checks: EligibilityCheckDetail[] = [];

  // 1. Age check
  if (input.age === null) {
    checks.push({
      rule: "Applicant Age",
      status: "missing",
      detail: "Applicant age not provided — required to verify bank age limits.",
    });
  } else if (c.minAge === null || c.maxAge === null) {
    checks.push({
      rule: "Applicant Age",
      status: "missing",
      detail: "Bank age limit is Not available in current catalog.",
    });
  } else if (input.age < c.minAge || input.age > c.maxAge) {
    checks.push({
      rule: "Applicant Age",
      status: "failed",
      detail: `Applicant age (${input.age} yrs) is outside ${bank.bankCode} sample range (${c.minAge}–${c.maxAge} yrs).`,
    });
  } else {
    checks.push({
      rule: "Applicant Age",
      status: "met",
      detail: `Applicant age (${input.age} yrs) falls within ${c.minAge}–${c.maxAge} yrs.`,
    });
  }

  // 2. Employment type check
  if (!input.employmentType) {
    checks.push({
      rule: "Employment Type",
      status: "missing",
      detail: "Employment type not provided — manual verification needed.",
    });
  } else if (!c.allowedEmploymentTypes.includes(input.employmentType)) {
    checks.push({
      rule: "Employment Type",
      status: "failed",
      detail: `${input.employmentType} is not listed under ${bank.bankCode} sample eligibility (${c.allowedEmploymentTypes.join(", ")}).`,
    });
  } else {
    checks.push({
      rule: "Employment Type",
      status: "met",
      detail: `${input.employmentType} matches eligible applicant categories.`,
    });
  }

  // 3. Employment experience check
  if (c.minEmploymentYears !== null && c.minEmploymentYears > 0) {
    if (input.employmentExperienceYears === null) {
      checks.push({
        rule: "Work Experience",
        status: "missing",
        detail: `Work experience not provided (sample minimum ${c.minEmploymentYears} yr(s)).`,
      });
    } else if (input.employmentExperienceYears < c.minEmploymentYears) {
      checks.push({
        rule: "Work Experience",
        status: "failed",
        detail: `Work experience (${input.employmentExperienceYears} yrs) is below sample minimum (${c.minEmploymentYears} yrs).`,
      });
    } else {
      checks.push({
        rule: "Work Experience",
        status: "met",
        detail: `Work experience (${input.employmentExperienceYears} yrs) meets minimum (${c.minEmploymentYears} yrs).`,
      });
    }
  } else if (input.employmentExperienceYears !== null) {
    checks.push({
      rule: "Work Experience",
      status: "met",
      detail: `No minimum work-years barrier for ${product.loanCategory}.`,
    });
  }

  // 4. Monthly income check
  if (c.minMonthlyIncome === null) {
    checks.push({
      rule: "Monthly Income",
      status: "missing",
      detail: `${bank.bankName} minimum monthly income requirement is Not available in sample catalog.`,
    });
  } else if (input.monthlyIncome === null) {
    checks.push({
      rule: "Monthly Income",
      status: "missing",
      detail: `Monthly income not provided (sample minimum ${formatInr(c.minMonthlyIncome)}/mo).`,
    });
  } else if (input.monthlyIncome < c.minMonthlyIncome) {
    checks.push({
      rule: "Monthly Income",
      status: "failed",
      detail: `Monthly income (${formatInr(input.monthlyIncome)}) is below sample floor (${formatInr(c.minMonthlyIncome)}).`,
    });
  } else {
    checks.push({
      rule: "Monthly Income",
      status: "met",
      detail: `Monthly income (${formatInr(input.monthlyIncome)}) meets sample floor (${formatInr(c.minMonthlyIncome)}).`,
    });
  }

  // 5. Credit score check
  if (c.minCreditScore === null) {
    checks.push({
      rule: "Credit Score",
      status: "missing",
      detail: `${bank.bankName} minimum credit score cutoff is Not available in sample catalog.`,
    });
  } else if (input.creditScore === null) {
    checks.push({
      rule: "Credit Score",
      status: "missing",
      detail: `Credit score not provided (sample benchmark ${c.minCreditScore}+).`,
    });
  } else if (input.creditScore < c.minCreditScore) {
    checks.push({
      rule: "Credit Score",
      status: "failed",
      detail: `Credit score (${input.creditScore}) is below sample cutoff (${c.minCreditScore}).`,
    });
  } else {
    checks.push({
      rule: "Credit Score",
      status: "met",
      detail: `Credit score (${input.creditScore}) satisfies sample cutoff (${c.minCreditScore}+).`,
    });
  }

  // 6. Loan amount bounds
  if (input.requestedLoanAmount === null) {
    checks.push({
      rule: "Requested Loan Amount",
      status: "missing",
      detail: "Requested loan amount not provided.",
    });
  } else if (c.minLoanAmount === null || c.maxLoanAmount === null) {
    checks.push({
      rule: "Requested Loan Amount",
      status: "missing",
      detail: "Bank loan amount bounds are Not available.",
    });
  } else if (
    input.requestedLoanAmount < c.minLoanAmount ||
    input.requestedLoanAmount > c.maxLoanAmount
  ) {
    checks.push({
      rule: "Requested Loan Amount",
      status: "failed",
      detail: `Requested amount (${formatInr(input.requestedLoanAmount)}) is outside sample range (${formatInr(c.minLoanAmount)}–${formatInr(c.maxLoanAmount)}).`,
    });
  } else {
    checks.push({
      rule: "Requested Loan Amount",
      status: "met",
      detail: `Requested amount (${formatInr(input.requestedLoanAmount)}) is within product limits.`,
    });
  }

  // 7. Tenure bounds
  if (input.preferredTenureMonths === null) {
    checks.push({
      rule: "Loan Tenure",
      status: "missing",
      detail: "Preferred loan tenure not provided.",
    });
  } else if (c.minTenureMonths === null || c.maxTenureMonths === null) {
    checks.push({
      rule: "Loan Tenure",
      status: "missing",
      detail: "Bank tenure bounds are Not available.",
    });
  } else if (
    input.preferredTenureMonths < c.minTenureMonths ||
    input.preferredTenureMonths > c.maxTenureMonths
  ) {
    checks.push({
      rule: "Loan Tenure",
      status: "failed",
      detail: `Preferred tenure (${input.preferredTenureMonths} mos) is outside sample range (${c.minTenureMonths}–${c.maxTenureMonths} mos).`,
    });
  } else {
    checks.push({
      rule: "Loan Tenure",
      status: "met",
      detail: `Preferred tenure (${input.preferredTenureMonths} mos) fits within ${c.minTenureMonths}–${c.maxTenureMonths} mos.`,
    });
  }

  // Determine applicable rate & EMI (strictly distinguishing verified vs sample vs unavailable)
  const hasSampleRange =
    product.interestRateMin !== null && product.interestRateMax !== null;
  const sampleRateRange = hasSampleRange
    ? `${product.interestRateMin!.toFixed(2)}% – ${product.interestRateMax!.toFixed(2)}% p.a. (Sample)`
    : "Not available";

  const applicableInterestRate =
    product.interestRateVerified && hasSampleRange
      ? `${product.interestRateMin!.toFixed(2)}% – ${product.interestRateMax!.toFixed(2)}% p.a.`
      : "Not available (Unverified sample)";

  let estimatedMonthlyEmi: number | null = null;
  let emiBasis: "verified" | "sample_simulation" | "unavailable" = "unavailable";

  const canComputeEmi =
    input.requestedLoanAmount !== null &&
    input.preferredTenureMonths !== null &&
    hasSampleRange;

  if (canComputeEmi && product.interestRateVerified) {
    const midRate = (product.interestRateMin! + product.interestRateMax!) / 2;
    estimatedMonthlyEmi = calculateMonthlyEmi(
      input.requestedLoanAmount!,
      midRate,
      input.preferredTenureMonths!
    );
    emiBasis = "verified";
  } else if (canComputeEmi && input.simulateSampleRates) {
    const midRate = (product.interestRateMin! + product.interestRateMax!) / 2;
    estimatedMonthlyEmi = calculateMonthlyEmi(
      input.requestedLoanAmount!,
      midRate,
      input.preferredTenureMonths!
    );
    emiBasis = "sample_simulation";
  }

  // 8. Debt-to-Income (DTI / FOIR) check including existing EMI
  if (c.maxDtiRatio === null) {
    checks.push({
      rule: "Debt-to-Income Ratio",
      status: "missing",
      detail: "Maximum DTI threshold is Not available in sample catalog.",
    });
  } else if (input.monthlyIncome === null || input.existingMonthlyEmi === null) {
    checks.push({
      rule: "Debt-to-Income Ratio",
      status: "missing",
      detail: "Monthly income or existing monthly EMI missing — cannot verify DTI ratio.",
    });
  } else if (input.monthlyIncome <= 0) {
    checks.push({
      rule: "Debt-to-Income Ratio",
      status: "failed",
      detail: "Monthly income must exceed ₹0 to support existing and proposed debt obligations.",
    });
  } else {
    const existingDti = (input.existingMonthlyEmi / input.monthlyIncome) * 100;
    const referenceRate = hasSampleRange
      ? (product.interestRateMin! + product.interestRateMax!) / 2
      : null;
    const projectedEmi =
      estimatedMonthlyEmi ??
      (input.requestedLoanAmount !== null &&
      input.preferredTenureMonths !== null &&
      referenceRate !== null
        ? calculateMonthlyEmi(
            input.requestedLoanAmount,
            referenceRate,
            input.preferredTenureMonths
          )
        : 0);
    const totalDti =
      ((input.existingMonthlyEmi + projectedEmi) / input.monthlyIncome) * 100;

    if (existingDti > c.maxDtiRatio) {
      checks.push({
        rule: "Debt-to-Income Ratio",
        status: "failed",
        detail: `Existing EMI burden (${existingDti.toFixed(1)}% of income) already exceeds sample cap (${c.maxDtiRatio}%).`,
      });
    } else if (projectedEmi > 0 && totalDti > c.maxDtiRatio + 10) {
      checks.push({
        rule: "Debt-to-Income Ratio",
        status: "failed",
        detail: `Combined EMI burden (${totalDti.toFixed(1)}% of income) exceeds sample affordability cap (${c.maxDtiRatio}%).`,
      });
    } else if (projectedEmi > 0 && totalDti > c.maxDtiRatio) {
      checks.push({
        rule: "Debt-to-Income Ratio",
        status: "missing",
        detail: `Combined DTI (${totalDti.toFixed(1)}%) sits slightly above ${c.maxDtiRatio}% — underwriter review or longer tenure needed.`,
      });
    } else {
      checks.push({
        rule: "Debt-to-Income Ratio",
        status: "met",
        detail: `Debt-to-Income (${totalDti.toFixed(1)}%) stays within ${c.maxDtiRatio}% sample limit.`,
      });
    }
  }

  // Classify result strictly per specification:
  // 1. At least one failed mandatory requirement => DOES NOT MEET CRITERIA
  // 2. Otherwise if any missing/uncertain check or unverified catalog gaps => NEEDS REVIEW
  // 3. Otherwise all known mandatory checks satisfied => MEETS CRITERIA
  const hasFailed = checks.some((ch) => ch.status === "failed");
  const hasMissing = checks.some((ch) => ch.status === "missing");

  let eligibilityStatus: EligibilityClassification;
  if (hasFailed) {
    eligibilityStatus = "DOES NOT MEET CRITERIA";
  } else if (hasMissing) {
    eligibilityStatus = "NEEDS REVIEW";
  } else {
    eligibilityStatus = "MEETS CRITERIA";
  }

  const rateForCapacity = hasSampleRange
    ? (product.interestRateMin! + product.interestRateMax!) / 2
    : null;
  const estimatedEligibleAmount = estimateEligibleLoanCapacity(
    input,
    product,
    rateForCapacity
  );

  const compatibilityScore = computeCompatibilityScore(
    input,
    product,
    estimatedMonthlyEmi,
    mlAssessment
  );

  const explanation = buildEligibilityExplanation(
    bank.bankName,
    eligibilityStatus,
    checks,
    c.loanSpecificConditions
  );

  return {
    bankId: bank.bankId,
    bankName: bank.bankName,
    bankCode: bank.bankCode,
    bankCategory: bank.category,
    productId: product.productId,
    productName: product.productName,
    loanCategory: product.loanCategory,
    eligibilityStatus,
    compatibilityScore,
    estimatedEligibleAmount,
    applicableInterestRate,
    interestRateVerified: product.interestRateVerified,
    sampleRateRange,
    estimatedMonthlyEmi,
    emiBasis,
    processingFee: product.processingFee,
    officialSource: product.officialSource,
    lastVerifiedDate: product.lastVerifiedDate,
    dataStatus: product.dataStatus,
    metRequirements: explanation.metRequirements,
    failedRequirements: explanation.failedRequirements,
    missingOrUncertain: explanation.missingOrUncertain,
    reasonsSummary: explanation.reasonsSummary,
    checks,
  };
}
