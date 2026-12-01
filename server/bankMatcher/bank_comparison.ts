import type {
  BankMatchResult,
  BankMatcherApplicantInput,
  BankProfile,
  EligibilityClassification,
  MlAssessmentContext,
} from "../../shared/bankMatcherTypes";
import { evaluateBankProduct } from "./bank_matcher";

const STATUS_RANK: Record<EligibilityClassification, number> = {
  "MEETS CRITERIA": 0,
  "NEEDS REVIEW": 1,
  "DOES NOT MEET CRITERIA": 2,
};

export function compareAllBanks(
  banks: BankProfile[],
  input: BankMatcherApplicantInput,
  mlAssessment: MlAssessmentContext | null = null
): BankMatchResult[] {
  const results: BankMatchResult[] = [];

  for (const bank of banks) {
    const product = bank.products.find(
      (p) => p.loanCategory === input.loanCategory
    );
    if (!product) continue;
    results.push(evaluateBankProduct(bank, product, input, mlAssessment));
  }

  return results.sort((a, b) => {
    const statusDiff =
      STATUS_RANK[a.eligibilityStatus] - STATUS_RANK[b.eligibilityStatus];
    if (statusDiff !== 0) return statusDiff;
    if (b.compatibilityScore !== a.compatibilityScore) {
      return b.compatibilityScore - a.compatibilityScore;
    }
    return a.bankName.localeCompare(b.bankName);
  });
}
