import type {
  EligibilityCheckDetail,
  EligibilityClassification,
} from "../../shared/bankMatcherTypes";

export interface BuiltExplanation {
  metRequirements: string[];
  failedRequirements: string[];
  missingOrUncertain: string[];
  reasonsSummary: string;
}

export function buildEligibilityExplanation(
  bankName: string,
  eligibilityStatus: EligibilityClassification,
  checks: EligibilityCheckDetail[],
  loanSpecificConditions: string[]
): BuiltExplanation {
  const metRequirements = checks
    .filter((c) => c.status === "met")
    .map((c) => c.detail);

  const failedRequirements = checks
    .filter((c) => c.status === "failed")
    .map((c) => c.detail);

  const missingOrUncertain = checks
    .filter((c) => c.status === "missing")
    .map((c) => c.detail);

  let reasonsSummary: string;
  if (eligibilityStatus === "MEETS CRITERIA") {
    reasonsSummary = `${bankName} satisfies all ${metRequirements.length} known mandatory sample criteria for this category. Final sanction remains subject to official bank document verification.`;
  } else if (eligibilityStatus === "DOES NOT MEET CRITERIA") {
    const primaryFailure =
      failedRequirements[0] ?? "One or more mandatory criteria were not met.";
    reasonsSummary = `Does not meet ${failedRequirements.length} mandatory requirement(s): ${primaryFailure}`;
  } else {
    const primaryMissing =
      missingOrUncertain[0] ??
      "Additional applicant or bank verification details are required.";
    reasonsSummary = `Needs review (${missingOrUncertain.length} item(s) missing or unverified): ${primaryMissing}`;
  }

  if (loanSpecificConditions.length > 0 && eligibilityStatus !== "DOES NOT MEET CRITERIA") {
    missingOrUncertain.push(...loanSpecificConditions);
  }

  return {
    metRequirements,
    failedRequirements,
    missingOrUncertain,
    reasonsSummary,
  };
}
