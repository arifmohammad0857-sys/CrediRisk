export type LoanCategory =
  | "Personal Loan"
  | "Education Loan"
  | "Home Loan"
  | "Vehicle Loan";

export type EmploymentType =
  | "Salaried"
  | "Self-Employed"
  | "Student (with Co-Applicant)"
  | "Pensioner / Retiree";

export type BankDataStatus = "sample" | "verified";

export type EligibilityClassification =
  | "MEETS CRITERIA"
  | "DOES NOT MEET CRITERIA"
  | "NEEDS REVIEW";

export interface BankEligibilityCriteria {
  criteriaId: string;
  productId: string;
  minMonthlyIncome: number | null;
  minCreditScore: number | null;
  maxDtiRatio: number | null;
  minAge: number | null;
  maxAge: number | null;
  allowedEmploymentTypes: EmploymentType[];
  minEmploymentYears: number | null;
  minLoanAmount: number | null;
  maxLoanAmount: number | null;
  minTenureMonths: number | null;
  maxTenureMonths: number | null;
  loanSpecificConditions: string[];
  dataStatus: BankDataStatus;
}

export interface BankLoanProduct {
  productId: string;
  bankId: string;
  loanCategory: LoanCategory;
  productName: string;
  interestRateMin: number | null;
  interestRateMax: number | null;
  interestRateVerified: boolean;
  processingFee: string;
  officialSource: string;
  lastVerifiedDate: string;
  dataStatus: BankDataStatus;
  criteria: BankEligibilityCriteria;
}

export interface BankInformationSource {
  sourceId: string;
  bankId: string;
  sourceLabel: string;
  sourceUrl: string;
  notes: string;
  verifiedAt: string;
}

export interface BankProfile {
  bankId: string;
  bankName: string;
  bankCode: string;
  category: "Public Sector Bank" | "Private Sector Bank";
  officialSource: string;
  lastVerifiedDate: string;
  dataStatus: BankDataStatus;
  products: BankLoanProduct[];
  sources: BankInformationSource[];
}

export interface BankMatcherApplicantInput {
  fullName?: string;
  age: number | null;
  monthlyIncome: number | null;
  employmentType: EmploymentType | "";
  employmentExperienceYears: number | null;
  creditScore: number | null;
  existingMonthlyEmi: number | null;
  requestedLoanAmount: number | null;
  preferredTenureMonths: number | null;
  loanCategory: LoanCategory;
  selectedBankId?: string;
  simulateSampleRates?: boolean;
}

export interface MlAssessmentContext {
  modelLabel: string;
  probabilityPct: number;
  riskTier: string;
}

export interface EligibilityCheckDetail {
  rule: string;
  status: "met" | "failed" | "missing";
  detail: string;
}

export interface BankMatchResult {
  bankId: string;
  bankName: string;
  bankCode: string;
  bankCategory: string;
  productId: string;
  productName: string;
  loanCategory: LoanCategory;
  eligibilityStatus: EligibilityClassification;
  compatibilityScore: number;
  estimatedEligibleAmount: number | null;
  applicableInterestRate: string;
  interestRateVerified: boolean;
  sampleRateRange: string;
  estimatedMonthlyEmi: number | null;
  emiBasis: "verified" | "sample_simulation" | "unavailable";
  processingFee: string;
  officialSource: string;
  lastVerifiedDate: string;
  dataStatus: BankDataStatus;
  metRequirements: string[];
  failedRequirements: string[];
  missingOrUncertain: string[];
  reasonsSummary: string;
  checks: EligibilityCheckDetail[];
}

export interface SmartRecommendationSummary {
  eligibleBanks: string[];
  reviewNeededBanks: string[];
  ineligibleBanks: string[];
  affordabilityStatus: "Comfortable" | "Moderate" | "Stretched" | "Insufficient Data";
  affordabilityDetail: string;
  missingInformation: string[];
  improvementSuggestions: string[];
  disclaimer: string;
}

export interface IndividualBankCheckResponse {
  resultId: string;
  mode: "individual";
  checkedAt: string;
  result: BankMatchResult;
  recommendations: SmartRecommendationSummary;
  mlAssessment: MlAssessmentContext | null;
}

export interface MultiBankComparisonResponse {
  resultId: string;
  mode: "compare_all";
  checkedAt: string;
  loanCategory: LoanCategory;
  results: BankMatchResult[];
  recommendations: SmartRecommendationSummary;
  mlAssessment: MlAssessmentContext | null;
}

export interface SavedComparisonRecord {
  resultId: string;
  mode: "individual" | "compare_all";
  loanCategory: LoanCategory;
  requestedAmount: number | null;
  preferredTenureMonths: number | null;
  selectedBankId: string | null;
  mlRiskTier: string | null;
  mlProbabilityPct: number | null;
  createdAt: string;
  summary: {
    results: BankMatchResult[];
    recommendations: SmartRecommendationSummary;
  };
}
