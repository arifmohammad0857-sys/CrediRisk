import "dotenv/config";
import crypto from "crypto";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, Type, ThinkingLevel } from "@google/genai";
import type { LoanCategory } from "./shared/bankMatcherTypes";
import {
  getBankProfileById,
  getComparisonResultById,
  getDb,
  listBankProfiles,
  saveComparisonResult,
} from "./server/bankMatcher/bank_profiles";
import { validateBankMatcherPayload } from "./server/bankMatcher/bank_data_validator";
import { evaluateBankProduct } from "./server/bankMatcher/bank_matcher";
import { compareAllBanks } from "./server/bankMatcher/bank_comparison";
import { generateSmartRecommendations } from "./server/bankMatcher/loan_recommendation";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: "1mb" }));

// Initialize SQLite schema & sample bank catalog
getDb();

const VALID_LOAN_CATEGORIES: LoanCategory[] = [
  "Personal Loan",
  "Education Loan",
  "Home Loan",
  "Vehicle Loan",
];

interface RiskBriefRequest {
  applicant: {
    annualIncome: number;
    loanAmount: number;
    creditScore: number;
    dtiRatio: number;
    employmentYears: number;
    pastDelinquencies: number;
    creditUtilization: number;
    loanPurpose: string;
  };
  prediction: {
    modelLabel: string;
    probabilityPct: number;
    riskTier: string;
    topDrivers: Array<{ feature: string; impactPct: number; valueLabel: string }>;
  };
}

app.post("/api/risk-brief", async (req, res) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    return res.status(500).json({
      error: "GEMINI_API_KEY is not configured. Check your API key in Settings > Secrets.",
    });
  }

  const body = req.body as RiskBriefRequest | undefined;
  if (!body || !body.applicant || !body.prediction) {
    return res.status(400).json({ error: "Missing applicant or prediction payload." });
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });

  const { applicant, prediction } = body;
  const driverSummary = prediction.topDrivers
    .map((d) => `${d.feature} (${d.valueLabel}): ${d.impactPct >= 0 ? "+" : ""}${d.impactPct.toFixed(1)}% risk impact`)
    .join("; ");

  const prompt = `You are a senior credit risk underwriter and collections strategist.
Analyze the following borrower profile and machine learning prediction, then produce a concise, actionable underwriting and collections brief.

Borrower Profile:
- Annual Income: $${applicant.annualIncome.toLocaleString()}
- Requested Loan Amount: $${applicant.loanAmount.toLocaleString()}
- Credit Score: ${applicant.creditScore}
- Debt-to-Income (DTI) Ratio: ${applicant.dtiRatio}%
- Employment Tenure: ${applicant.employmentYears} years
- Past Delinquencies: ${applicant.pastDelinquencies}
- Revolving Credit Utilization: ${applicant.creditUtilization}%
- Loan Purpose: ${applicant.loanPurpose}

ML Model Output (${prediction.modelLabel}):
- Predicted Default Probability: ${prediction.probabilityPct.toFixed(1)}%
- Assigned Risk Tier: ${prediction.riskTier}
- Key Feature Contributions: ${driverSummary}

Provide clear, plain-language institutional guidance grounded strictly in these numbers, including concrete steps the borrower can take to qualify for standard loan approval.`;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        systemInstruction:
          "Return factual, concise credit underwriting guidance in JSON. Avoid hype or speculation outside the provided borrower metrics.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            executiveSummary: {
              type: Type.STRING,
              description: "2-3 sentence summary explaining why the borrower received this risk score.",
            },
            underwritingDecision: {
              type: Type.STRING,
              description: "Recommended decision: Approve Standard, Approve with Conditions, Manual Review, or Decline.",
            },
            recommendedTerms: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "2-3 specific lending terms, collateral conditions, or verification steps.",
            },
            applicantActionPlan: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "3 concrete, realistic steps the borrower can take (e.g. target credit score, DTI reduction, lower loan amount, or co-applicant) to achieve loan approval.",
            },
            collectionsStrategy: {
              type: Type.STRING,
              description: "1-2 sentence proactive monitoring or collections strategy aligned to the risk tier.",
            },
          },
          required: [
            "executiveSummary",
            "underwritingDecision",
            "recommendedTerms",
            "applicantActionPlan",
            "collectionsStrategy",
          ],
        },
      },
    });

    const rawText = (response.text ?? "{}").trim();
    const parsed = JSON.parse(rawText);
    return res.json(parsed);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to generate AI risk brief.";
    console.error("Gemini risk-brief error:", err);
    return res.status(502).json({ error: message });
  }
});

// ==================== SMART BANK LOAN MATCHER API ====================

app.get("/api/bank-matcher/banks", (req, res) => {
  try {
    const categoryParam =
      typeof req.query.category === "string" ? req.query.category.trim() : "";
    if (
      categoryParam &&
      !VALID_LOAN_CATEGORIES.includes(categoryParam as LoanCategory)
    ) {
      return res.status(400).json({
        error: `Invalid category filter. Expected one of: ${VALID_LOAN_CATEGORIES.join(", ")}.`,
      });
    }
    const banks = listBankProfiles(
      categoryParam ? (categoryParam as LoanCategory) : undefined
    );
    return res.json({
      count: banks.length,
      dataNotice:
        "Catalog uses clearly labeled sample bank criteria for development unless marked verified.",
      banks,
    });
  } catch (err) {
    console.error("Error listing bank profiles:", err);
    return res.status(500).json({ error: "Unable to load bank catalog." });
  }
});

app.get("/api/bank-matcher/banks/:bankId", (req, res) => {
  try {
    const bankId = String(req.params.bankId || "").trim().toLowerCase();
    if (!bankId || !/^[a-z0-9-]+$/.test(bankId)) {
      return res.status(400).json({ error: "Invalid bank ID format." });
    }
    const bank = getBankProfileById(bankId);
    if (!bank) {
      return res.status(404).json({ error: "Bank profile not found." });
    }
    return res.json({ bank });
  } catch (err) {
    console.error("Error reading bank profile:", err);
    return res.status(500).json({ error: "Unable to retrieve bank profile." });
  }
});

app.post("/api/bank-matcher/check", (req, res) => {
  try {
    const validation = validateBankMatcherPayload(req.body, true);
    if (!validation.valid || !validation.sanitizedInput) {
      return res.status(400).json({
        error: validation.errors.join(" "),
        errors: validation.errors,
      });
    }

    const input = validation.sanitizedInput;
    const bank = getBankProfileById(input.selectedBankId!);
    if (!bank) {
      return res.status(404).json({
        error: `Selected bank "${input.selectedBankId}" was not found in the catalog.`,
      });
    }

    const product = bank.products.find(
      (p) => p.loanCategory === input.loanCategory
    );
    if (!product) {
      return res.status(404).json({
        error: `${bank.bankName} does not have a ${input.loanCategory} product in the catalog.`,
      });
    }

    const mlAssessment = validation.mlAssessment ?? null;
    const result = evaluateBankProduct(bank, product, input, mlAssessment);
    const recommendations = generateSmartRecommendations(
      input,
      [result],
      mlAssessment
    );

    const resultId = `BM-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    const checkedAt = new Date().toISOString();

    saveComparisonResult({
      resultId,
      mode: "individual",
      loanCategory: input.loanCategory,
      requestedAmount: input.requestedLoanAmount,
      preferredTenureMonths: input.preferredTenureMonths,
      selectedBankId: bank.bankId,
      mlRiskTier: mlAssessment?.riskTier ?? null,
      mlProbabilityPct: mlAssessment?.probabilityPct ?? null,
      createdAt: checkedAt,
      summary: {
        results: [result],
        recommendations,
      },
    });

    return res.json({
      resultId,
      mode: "individual",
      checkedAt,
      result,
      recommendations,
      mlAssessment,
    });
  } catch (err) {
    console.error("Error evaluating individual bank check:", err);
    return res.status(500).json({ error: "Failed to evaluate bank eligibility." });
  }
});

app.post("/api/bank-matcher/compare", (req, res) => {
  try {
    const validation = validateBankMatcherPayload(req.body, false);
    if (!validation.valid || !validation.sanitizedInput) {
      return res.status(400).json({
        error: validation.errors.join(" "),
        errors: validation.errors,
      });
    }

    const input = validation.sanitizedInput;
    const mlAssessment = validation.mlAssessment ?? null;
    const banks = listBankProfiles(input.loanCategory);
    const results = compareAllBanks(banks, input, mlAssessment);
    const recommendations = generateSmartRecommendations(
      input,
      results,
      mlAssessment
    );

    const resultId = `BM-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    const checkedAt = new Date().toISOString();

    saveComparisonResult({
      resultId,
      mode: "compare_all",
      loanCategory: input.loanCategory,
      requestedAmount: input.requestedLoanAmount,
      preferredTenureMonths: input.preferredTenureMonths,
      selectedBankId: null,
      mlRiskTier: mlAssessment?.riskTier ?? null,
      mlProbabilityPct: mlAssessment?.probabilityPct ?? null,
      createdAt: checkedAt,
      summary: {
        results,
        recommendations,
      },
    });

    return res.json({
      resultId,
      mode: "compare_all",
      checkedAt,
      loanCategory: input.loanCategory,
      results,
      recommendations,
      mlAssessment,
    });
  } catch (err) {
    console.error("Error comparing banks:", err);
    return res.status(500).json({ error: "Failed to compare banks." });
  }
});

app.get("/api/bank-matcher/results/:id", (req, res) => {
  try {
    const resultId = String(req.params.id || "").trim().toUpperCase();
    if (!resultId || !/^BM-[A-Z0-9-]+$/.test(resultId)) {
      return res.status(400).json({ error: "Invalid result ID format." });
    }
    const record = getComparisonResultById(resultId);
    if (!record) {
      return res.status(404).json({ error: "Comparison result not found." });
    }
    return res.json(record);
  } catch (err) {
    console.error("Error retrieving comparison result:", err);
    return res.status(500).json({ error: "Unable to load saved result." });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === "production";

  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, "0.0.0.0", () => {
    console.log(`CrediRisk server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
