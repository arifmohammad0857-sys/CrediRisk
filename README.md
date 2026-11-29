# CrediRisk — AI-Powered Credit Risk & Loan Delinquency Prediction System

CrediRisk is a full-stack machine learning and generative AI web application for credit risk scoring, loan eligibility checking, monthly EMI planning, and portfolio delinquency analytics.

---

## Features

- **Loan Eligibility & EMI Checker (`Check Loan`)**
  - Plain-language borrower inputs with life-stage presets (*Working Family*, *Young Graduate*, *Senior / Retiree*, *Needs Improvement*).
  - Real-time delinquency probability scoring using **Random Forest Ensemble** or **Logistic Regression**.
  - Per-applicant risk factor breakdown showing which attributes increase or decrease default risk.
  - **How to Achieve Loan Approval:** Counterfactual solver that calculates exact adjustments (credit score, DTI ratio, card utilization, loan amount) needed to reach `<35%` default risk, with a one-click **Apply Target Plan** preview.
  - **Personal AI Loan & Clearance Advisor:** Server-side Gemini integration (`POST /api/risk-brief`) generating structured underwriting decisions, borrower qualification steps, and repayment guidance.
- **Clearance Guide & Interactive EMI Calculator (`Clearance Guide`)**
  - Interactive EMI calculator with synchronized numeric inputs and sliders for loan amount, interest rate, tenure (**Years** or **Months**), and optional extra monthly payments.
  - D3.js visualizations: Principal vs. Interest donut chart, yearly repayment stacked bar chart, and a year-by-year amortization schedule.
  - 90-day pre-application readiness checklist and debt-clearance best practices.
- **Portfolio & Batch CSV Screener (`Portfolio Screener`)**
  - KPI exposure strip, live search, and risk-tier filtering (*Low*, *Moderate*, *High*).
  - Downloadable **Sample CSV**, custom **Upload CSV** batch scoring (retrains ML models on uploaded records), and **Export Scored CSV**.
- **ML Analytics & Report Builder (`ML Analytics`)**
  - **D3 Risk Dashboard:** Approval Rate, Average Default Probability, exposure-weighted Portfolio Risk Score gauge, risk-tier donut, and binned probability histogram.
  - **Model Evaluation & EDA:** Stratified 80/20 split benchmarks (Accuracy, Precision, Recall, F1-Score, ROC-AUC), live **Decision Threshold Slider** (`0.30–0.70`), **Class Balancing Toggle**, Confusion Matrix, ROC Curve, Global Feature Importance, and EDA charts by Credit Score and DTI band.
  - **PDF Report Export:** Generates a multi-page A4 project report PDF via `jsPDF` populated with live holdout metrics.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Lucide React
- **Data Visualization:** D3.js (`d3`, `@types/d3`) & custom SVG charts
- **Machine Learning Engine:** Custom TypeScript implementation (`src/ml/creditModel.ts`) with Z-score `StandardScaler`, L2-regularized Logistic Regression, 21-tree Random Forest Ensemble, ROC-AUC, and counterfactual optimization
- **Backend & AI:** Node.js, Express, `@google/genai` (`gemini-4-hydrogen`)
- **PDF Export:** `jsPDF`

---

## Getting Started

### Prerequisites
- Node.js 20+ (Node 22+ recommended)
- A Gemini API key (`GEMINI_API_KEY`) for AI underwriting briefs

### Installation & Local Development

1. Install dependencies:
   ```bash
   npm install
   ```

2. Configure environment variables (copy `.env.example` to `.env` and set your key):
   ```bash
   GEMINI_API_KEY="your_gemini_api_key"
   ```

3. Start the full-stack development server (Express + Vite on port `3000`):
   ```bash
   npm run dev
   ```

4. Open `http://localhost:3000` in your browser.

### Available Scripts

- `npm run dev` — Starts the Express + Vite development server via `tsx server.ts`
- `npm run build` — Builds the production frontend bundle into `dist/`
- `npm start` — Runs the production server (`node server.ts`)
- `npm run lint` — Runs TypeScript type checking (`tsc --noEmit`)

---

## CSV Upload Format

To screen a custom portfolio in the **Portfolio Screener** tab, upload a CSV with at least 10 rows and the following headers (required: `annual_income`, `loan_amount`, `credit_score`, `dti_ratio`):

```csv
id,applicant_name,annual_income,loan_amount,credit_score,dti_ratio,employment_years,past_delinquencies,credit_utilization,loan_purpose,defaulted
```
