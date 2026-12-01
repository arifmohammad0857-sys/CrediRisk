import type {
  BankMatcherApplicantInput,
  EmploymentType,
  LoanCategory,
  MlAssessmentContext,
} from "../../shared/bankMatcherTypes";

const VALID_CATEGORIES: LoanCategory[] = [
  "Personal Loan",
  "Education Loan",
  "Home Loan",
  "Vehicle Loan",
];

const VALID_EMPLOYMENT_TYPES: EmploymentType[] = [
  "Salaried",
  "Self-Employed",
  "Student (with Co-Applicant)",
  "Pensioner / Retiree",
];

const FORBIDDEN_CREDENTIAL_KEYS = [
  "password",
  "pin",
  "otp",
  "cvv",
  "cardNumber",
  "accountNumber",
  "netbanking",
  "secret",
];

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  sanitizedInput?: BankMatcherApplicantInput;
  mlAssessment?: MlAssessmentContext | null;
}

function parseOptionalNumber(
  raw: unknown,
  fieldLabel: string,
  errors: string[],
  opts: { min?: number; max?: number; integer?: boolean }
): number | null {
  if (raw === null || raw === undefined || raw === "") {
    return null;
  }
  const num = Number(raw);
  if (!Number.isFinite(num)) {
    errors.push(`${fieldLabel} must be a valid number.`);
    return null;
  }
  if (opts.min !== undefined && num < opts.min) {
    errors.push(`${fieldLabel} cannot be less than ${opts.min}.`);
    return null;
  }
  if (opts.max !== undefined && num > opts.max) {
    errors.push(`${fieldLabel} cannot exceed ${opts.max}.`);
    return null;
  }
  return opts.integer ? Math.round(num) : num;
}

export function validateBankMatcherPayload(
  rawBody: unknown,
  requireSelectedBank: boolean
): ValidationResult {
  if (!rawBody || typeof rawBody !== "object") {
    return { valid: false, errors: ["Request payload must be a JSON object."] };
  }

  const body = rawBody as Record<string, unknown>;

  // Reject any accidental bank credential / sensitive secret keys
  for (const key of Object.keys(body)) {
    if (
      FORBIDDEN_CREDENTIAL_KEYS.some((bad) =>
        key.toLowerCase().includes(bad.toLowerCase())
      )
    ) {
      return {
        valid: false,
        errors: [
          "Sensitive banking credentials (PINs, OTPs, passwords, or account numbers) are not accepted or stored by CrediRisk.",
        ],
      };
    }
  }

  const applicantRaw =
    body.applicant && typeof body.applicant === "object"
      ? (body.applicant as Record<string, unknown>)
      : body;

  for (const key of Object.keys(applicantRaw)) {
    if (
      FORBIDDEN_CREDENTIAL_KEYS.some((bad) =>
        key.toLowerCase().includes(bad.toLowerCase())
      )
    ) {
      return {
        valid: false,
        errors: [
          "Sensitive banking credentials (PINs, OTPs, passwords, or account numbers) are not accepted or stored by CrediRisk.",
        ],
      };
    }
  }

  const errors: string[] = [];

  const loanCategory = applicantRaw.loanCategory;
  if (
    typeof loanCategory !== "string" ||
    !VALID_CATEGORIES.includes(loanCategory as LoanCategory)
  ) {
    errors.push(
      `Loan category must be one of: ${VALID_CATEGORIES.join(", ")}.`
    );
  }

  const rawEmp = applicantRaw.employmentType;
  let employmentType: EmploymentType | "" = "";
  if (rawEmp !== undefined && rawEmp !== null && rawEmp !== "") {
    if (
      typeof rawEmp !== "string" ||
      !VALID_EMPLOYMENT_TYPES.includes(rawEmp as EmploymentType)
    ) {
      errors.push(
        `Employment type must be one of: ${VALID_EMPLOYMENT_TYPES.join(", ")}.`
      );
    } else {
      employmentType = rawEmp as EmploymentType;
    }
  }

  const age = parseOptionalNumber(applicantRaw.age, "Applicant age", errors, {
    min: 18,
    max: 100,
    integer: true,
  });

  const monthlyIncome = parseOptionalNumber(
    applicantRaw.monthlyIncome,
    "Monthly income",
    errors,
    { min: 0, max: 100000000 }
  );

  const employmentExperienceYears = parseOptionalNumber(
    applicantRaw.employmentExperienceYears,
    "Employment experience",
    errors,
    { min: 0, max: 60 }
  );

  const creditScore = parseOptionalNumber(
    applicantRaw.creditScore,
    "Credit score",
    errors,
    { min: 300, max: 900, integer: true }
  );

  const existingMonthlyEmi = parseOptionalNumber(
    applicantRaw.existingMonthlyEmi,
    "Existing monthly EMI",
    errors,
    { min: 0, max: 50000000 }
  );

  const requestedLoanAmount = parseOptionalNumber(
    applicantRaw.requestedLoanAmount,
    "Requested loan amount",
    errors,
    { min: 1000, max: 500000000 }
  );

  const preferredTenureMonths = parseOptionalNumber(
    applicantRaw.preferredTenureMonths,
    "Preferred loan tenure (months)",
    errors,
    { min: 3, max: 480, integer: true }
  );

  const selectedBankId =
    typeof applicantRaw.selectedBankId === "string"
      ? applicantRaw.selectedBankId.trim().toLowerCase()
      : "";

  if (requireSelectedBank && !selectedBankId) {
    errors.push("Please select a bank for individual eligibility checking.");
  }

  let mlAssessment: MlAssessmentContext | null = null;
  if (body.mlAssessment && typeof body.mlAssessment === "object") {
    const rawMl = body.mlAssessment as Record<string, unknown>;
    const prob = Number(rawMl.probabilityPct);
    if (
      typeof rawMl.modelLabel === "string" &&
      typeof rawMl.riskTier === "string" &&
      Number.isFinite(prob) &&
      prob >= 0 &&
      prob <= 100
    ) {
      mlAssessment = {
        modelLabel: rawMl.modelLabel.slice(0, 60),
        probabilityPct: Number(prob.toFixed(1)),
        riskTier: rawMl.riskTier.slice(0, 40),
      };
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    errors: [],
    sanitizedInput: {
      // Never persist fullName to database; keep only sanitized numeric/categorical fields
      age,
      monthlyIncome,
      employmentType,
      employmentExperienceYears,
      creditScore,
      existingMonthlyEmi,
      requestedLoanAmount,
      preferredTenureMonths,
      loanCategory: loanCategory as LoanCategory,
      selectedBankId: selectedBankId || undefined,
      simulateSampleRates: Boolean(applicantRaw.simulateSampleRates),
    },
    mlAssessment,
  };
}
