import "dotenv/config";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, Type, ThinkingLevel } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: "1mb" }));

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
