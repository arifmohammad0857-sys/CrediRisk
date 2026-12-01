import { jsPDF } from "jspdf";
import type {
  BankMatchResult,
  BankMatcherApplicantInput,
  MlAssessmentContext,
  SmartRecommendationSummary,
} from "../../shared/bankMatcherTypes";

function formatInrPlain(val: number | null): string {
  if (val === null || !Number.isFinite(val)) return "Not available";
  return `INR ${Math.round(val).toLocaleString("en-IN")}`;
}

export interface BankMatcherPdfPayload {
  resultId: string | null;
  checkedAt: string | null;
  applicant: BankMatcherApplicantInput;
  mlAssessment: MlAssessmentContext | null;
  individualResult: BankMatchResult | null;
  comparisonResults: BankMatchResult[];
  recommendations: SmartRecommendationSummary | null;
}

export function downloadBankMatcherReportPdf(payload: BankMatcherPdfPayload): void {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 16;
  const contentWidth = pageWidth - marginX * 2;
  const topMargin = 20;
  const bottomLimit = pageHeight - 18;

  let cursorY = topMargin;
  let pageNum = 1;

  const drawHeaderFooter = () => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      "CrediRisk — Smart Bank Loan Matcher Report (Sample Evaluation)",
      marginX,
      11
    );
    doc.text(`Page ${pageNum}`, pageWidth - marginX, pageHeight - 10, {
      align: "right",
    });
    doc.setTextColor(15, 23, 42);
  };

  const nextPage = () => {
    doc.addPage();
    pageNum += 1;
    cursorY = topMargin;
    drawHeaderFooter();
  };

  const ensureSpace = (neededMm: number) => {
    if (cursorY + neededMm > bottomLimit) {
      nextPage();
    }
  };

  const writeSectionTitle = (title: string) => {
    ensureSpace(14);
    cursorY += 3;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11.5);
    doc.setTextColor(30, 58, 138);
    doc.text(title, marginX, cursorY);
    cursorY += 2;
    doc.setDrawColor(203, 213, 225);
    doc.line(marginX, cursorY, pageWidth - marginX, cursorY);
    cursorY += 5.5;
    doc.setTextColor(15, 23, 42);
  };

  const writeParagraph = (text: string, size = 9.5, isBold = false) => {
    doc.setFont("helvetica", isBold ? "bold" : "normal");
    doc.setFontSize(size);
    const lines = doc.splitTextToSize(text, contentWidth) as string[];
    for (const line of lines) {
      ensureSpace(5);
      doc.text(line, marginX, cursorY);
      cursorY += 4.6;
    }
    cursorY += 1.5;
  };

  const drawTable = (
    headers: string[],
    rows: string[][],
    colWidths: number[]
  ) => {
    const pad = 2;
    const lineH = 4;

    const renderRow = (cells: string[], isHeader: boolean) => {
      doc.setFont("helvetica", isHeader ? "bold" : "normal");
      doc.setFontSize(8);
      const wrapped = cells.map(
        (c, i) => doc.splitTextToSize(c, colWidths[i] - pad * 2) as string[]
      );
      const maxLines = Math.max(...wrapped.map((w) => w.length), 1);
      const rowH = maxLines * lineH + pad * 2;
      ensureSpace(rowH + 2);

      let x = marginX;
      for (let i = 0; i < cells.length; i++) {
        if (isHeader) {
          doc.setFillColor(241, 245, 249);
          doc.rect(x, cursorY, colWidths[i], rowH, "FD");
        } else {
          doc.rect(x, cursorY, colWidths[i], rowH, "S");
        }
        wrapped[i].forEach((ln, idx) => {
          doc.text(ln, x + pad, cursorY + pad + 3 + idx * lineH);
        });
        x += colWidths[i];
      }
      cursorY += rowH;
    };

    doc.setDrawColor(203, 213, 225);
    renderRow(headers, true);
    for (const r of rows) {
      renderRow(r, false);
    }
    cursorY += 3;
  };

  // Cover Header
  drawHeaderFooter();
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text("Smart Bank Loan Matcher & Eligibility Report", marginX, cursorY);
  cursorY += 6.5;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  const dateStr = payload.checkedAt
    ? new Date(payload.checkedAt).toLocaleString()
    : new Date().toLocaleString();
  doc.text(
    `Reference ID: ${payload.resultId ?? "Session Preview"}   |   Generated: ${dateStr}`,
    marginX,
    cursorY
  );
  cursorY += 4.5;
  doc.text(
    "Privacy Notice: Personal identifiers (full name, account numbers, credentials) are excluded from this export.",
    marginX,
    cursorY
  );
  doc.setTextColor(15, 23, 42);
  cursorY += 7;

  // 1. Applicant Financial Profile
  writeSectionTitle("1. Applicant Financial Profile & Loan Request");
  const a = payload.applicant;
  drawTable(
    ["Parameter", "Submitted Value", "Parameter", "Submitted Value"],
    [
      [
        "Loan Category",
        a.loanCategory,
        "Requested Amount",
        formatInrPlain(a.requestedLoanAmount),
      ],
      [
        "Preferred Tenure",
        a.preferredTenureMonths !== null
          ? `${a.preferredTenureMonths} months`
          : "Not provided",
        "Applicant Age",
        a.age !== null ? `${a.age} years` : "Not provided",
      ],
      [
        "Monthly Income",
        formatInrPlain(a.monthlyIncome),
        "Existing Monthly EMI",
        formatInrPlain(a.existingMonthlyEmi),
      ],
      [
        "Employment Type",
        a.employmentType || "Not provided",
        "Work Experience",
        a.employmentExperienceYears !== null
          ? `${a.employmentExperienceYears} years`
          : "Not provided",
      ],
      [
        "Credit Score",
        a.creditScore !== null ? String(a.creditScore) : "Not provided",
        "Sample Rate Simulation",
        a.simulateSampleRates ? "Enabled (Sample Est.)" : "Disabled (Verified Only)",
      ],
    ],
    [36, 53, 36, 53]
  );

  // 2. CrediRisk ML Assessment
  writeSectionTitle("2. CrediRisk Machine Learning Risk Assessment (Separate Model)");
  if (payload.mlAssessment) {
    writeParagraph(
      `Model: ${payload.mlAssessment.modelLabel}  |  Predicted Default Risk: ${payload.mlAssessment.probabilityPct.toFixed(1)}%  |  Risk Tier: ${payload.mlAssessment.riskTier}`,
      9.5,
      true
    );
    writeParagraph(
      "Note: CrediRisk ML predictions are computed independently from bank eligibility rules using the trained portfolio dataset. They do not represent bank-specific underwriting algorithms.",
      8.5
    );
  } else {
    writeParagraph(
      "ML Risk Assessment unavailable because required numeric inputs (monthly income, credit score, or requested amount) were omitted.",
      9
    );
  }

  // 3. Individual Bank Result
  if (payload.individualResult) {
    const r = payload.individualResult;
    writeSectionTitle(`3. Individual Bank Assessment — ${r.bankName}`);
    writeParagraph(
      `Status: ${r.eligibilityStatus}   |   Compatibility Score: ${r.compatibilityScore}/100 (Non-binding)   |   Data Status: ${r.dataStatus.toUpperCase()} (Verified: ${r.lastVerifiedDate})`,
      9.5,
      true
    );
    writeParagraph(r.reasonsSummary, 9);
    writeParagraph(
      `Estimated Eligible Amount: ${formatInrPlain(r.estimatedEligibleAmount)}   |   Verified Rate: ${r.applicableInterestRate}   |   Sample Range: ${r.sampleRateRange}   |   Estimated EMI: ${r.estimatedMonthlyEmi !== null ? `${formatInrPlain(r.estimatedMonthlyEmi)}/mo (${r.emiBasis === "verified" ? "Verified" : "Sample Est."})` : "Not available"}`,
      8.8
    );

    if (r.failedRequirements.length > 0) {
      writeParagraph(`Failed Mandatory Rules: ${r.failedRequirements.join(" | ")}`, 8.5);
    }
    if (r.missingOrUncertain.length > 0) {
      writeParagraph(`Needs Verification / Conditions: ${r.missingOrUncertain.join(" | ")}`, 8.5);
    }
  }

  // 4. Multi-Bank Comparison
  const rowsToCompare =
    payload.comparisonResults.length > 0
      ? payload.comparisonResults
      : payload.individualResult
      ? [payload.individualResult]
      : [];

  if (rowsToCompare.length > 0) {
    writeSectionTitle(
      payload.individualResult
        ? "4. Multi-Bank Comparison Table"
        : "3. Multi-Bank Comparison Table"
    );
    drawTable(
      [
        "Bank",
        "Eligibility Status",
        "Score",
        "Eligible Amt",
        "Rate / Sample Range",
        "Est. EMI",
        "Key Reason",
      ],
      rowsToCompare.map((r) => [
        `${r.bankName}\n(${r.dataStatus}, ${r.lastVerifiedDate})`,
        r.eligibilityStatus,
        `${r.compatibilityScore}/100`,
        formatInrPlain(r.estimatedEligibleAmount),
        r.interestRateVerified
          ? r.applicableInterestRate
          : `Verified: Not available\n${r.sampleRateRange}`,
        r.estimatedMonthlyEmi !== null
          ? `${formatInrPlain(r.estimatedMonthlyEmi)}/mo`
          : "Not available",
        r.reasonsSummary,
      ]),
      [30, 25, 13, 24, 30, 20, 36]
    );
  }

  // 5. Smart Recommendations
  if (payload.recommendations) {
    const rec = payload.recommendations;
    writeSectionTitle("Smart Recommendations & Affordability Guidance");
    writeParagraph(`Affordability Assessment: ${rec.affordabilityStatus}`, 9.5, true);
    writeParagraph(rec.affordabilityDetail, 9);
    if (rec.missingInformation.length > 0) {
      writeParagraph(
        `Missing Information: ${rec.missingInformation.join(", ")}`,
        8.8
      );
    }
    for (const tip of rec.improvementSuggestions) {
      writeParagraph(`• ${tip}`, 8.8);
    }
  }

  // 6. Important Disclaimer
  writeSectionTitle("Important Disclaimer & Data Verification Notice");
  writeParagraph(
    "1. Sample Data Disclosure: All bank eligibility rules, interest rate ranges, and fee notes marked as 'sample' are simulated development profiles and do not constitute official bank offers. Always verify current eligibility criteria and rates on each bank's official website.",
    8.5
  );
  writeParagraph(
    "2. No Guarantee of Approval: Neither the 'MEETS CRITERIA' classification nor the Compatibility Score (0–100) represents a bank approval probability or loan commitment. Missing inputs are classified as 'NEEDS REVIEW' rather than approval or rejection.",
    8.5
  );

  doc.save("CrediRisk_Bank_Matcher_Report.pdf");
}
