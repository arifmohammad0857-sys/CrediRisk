import fs from "fs";
import path from "path";
import { DatabaseSync } from "node:sqlite";
import type {
  BankDataStatus,
  BankEligibilityCriteria,
  BankInformationSource,
  BankLoanProduct,
  BankProfile,
  EmploymentType,
  LoanCategory,
  SavedComparisonRecord,
} from "../../shared/bankMatcherTypes";

const DATA_DIR = path.resolve(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "credirisk.db");

let dbInstance: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (dbInstance) return dbInstance;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const db = new DatabaseSync(DB_PATH);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");
  initializeSchema(db);
  seedSampleBankCatalog(db);
  dbInstance = db;
  return db;
}

function initializeSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS bank_profiles (
      bank_id TEXT PRIMARY KEY,
      bank_name TEXT NOT NULL,
      bank_code TEXT NOT NULL,
      category TEXT NOT NULL,
      official_source TEXT NOT NULL,
      last_verified_date TEXT NOT NULL,
      data_status TEXT NOT NULL CHECK(data_status IN ('sample', 'verified')),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS bank_loan_products (
      product_id TEXT PRIMARY KEY,
      bank_id TEXT NOT NULL,
      loan_category TEXT NOT NULL,
      product_name TEXT NOT NULL,
      interest_rate_min REAL,
      interest_rate_max REAL,
      interest_rate_verified INTEGER NOT NULL DEFAULT 0,
      processing_fee TEXT NOT NULL,
      official_source TEXT NOT NULL,
      last_verified_date TEXT NOT NULL,
      data_status TEXT NOT NULL CHECK(data_status IN ('sample', 'verified')),
      FOREIGN KEY (bank_id) REFERENCES bank_profiles(bank_id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS eligibility_criteria (
      criteria_id TEXT PRIMARY KEY,
      product_id TEXT NOT NULL,
      min_monthly_income REAL,
      min_credit_score INTEGER,
      max_dti_ratio REAL,
      min_age INTEGER,
      max_age INTEGER,
      allowed_employment_types TEXT NOT NULL,
      min_employment_years REAL,
      min_loan_amount REAL,
      max_loan_amount REAL,
      min_tenure_months INTEGER,
      max_tenure_months INTEGER,
      loan_specific_conditions TEXT NOT NULL,
      data_status TEXT NOT NULL CHECK(data_status IN ('sample', 'verified')),
      FOREIGN KEY (product_id) REFERENCES bank_loan_products(product_id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS bank_information_sources (
      source_id TEXT PRIMARY KEY,
      bank_id TEXT NOT NULL,
      source_label TEXT NOT NULL,
      source_url TEXT NOT NULL,
      notes TEXT NOT NULL,
      verified_at TEXT NOT NULL,
      FOREIGN KEY (bank_id) REFERENCES bank_profiles(bank_id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS data_verification_logs (
      log_id TEXT PRIMARY KEY,
      bank_id TEXT NOT NULL,
      verified_by TEXT NOT NULL,
      verification_status TEXT NOT NULL,
      verified_at TEXT NOT NULL,
      FOREIGN KEY (bank_id) REFERENCES bank_profiles(bank_id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS comparison_results (
      result_id TEXT PRIMARY KEY,
      mode TEXT NOT NULL CHECK(mode IN ('individual', 'compare_all')),
      loan_category TEXT NOT NULL,
      requested_amount REAL,
      preferred_tenure_months INTEGER,
      selected_bank_id TEXT,
      ml_risk_tier TEXT,
      ml_probability_pct REAL,
      summary_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);
}

interface SeedProductSpec {
  productId: string;
  bankId: string;
  loanCategory: LoanCategory;
  productName: string;
  interestRateMin: number | null;
  interestRateMax: number | null;
  interestRateVerified: boolean;
  processingFee: string;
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
}

const SAMPLE_DATE = "2026-11-15 (Sample Dataset)";

const SEED_BANKS: Array<{
  bankId: string;
  bankName: string;
  bankCode: string;
  category: "Public Sector Bank" | "Private Sector Bank";
  officialSource: string;
}> = [
  {
    bankId: "sbi",
    bankName: "State Bank of India (SBI)",
    bankCode: "SBIN",
    category: "Public Sector Bank",
    officialSource: "Sample Reference — Verify on sbi.co.in",
  },
  {
    bankId: "hdfc",
    bankName: "HDFC Bank",
    bankCode: "HDFC",
    category: "Private Sector Bank",
    officialSource: "Sample Reference — Verify on hdfcbank.com",
  },
  {
    bankId: "icici",
    bankName: "ICICI Bank",
    bankCode: "ICIC",
    category: "Private Sector Bank",
    officialSource: "Sample Reference — Verify on icicibank.com",
  },
  {
    bankId: "axis",
    bankName: "Axis Bank",
    bankCode: "UTIB",
    category: "Private Sector Bank",
    officialSource: "Sample Reference — Verify on axisbank.com",
  },
  {
    bankId: "bob",
    bankName: "Bank of Baroda",
    bankCode: "BARB",
    category: "Public Sector Bank",
    officialSource: "Sample Reference — Verify on bankofbaroda.in",
  },
  {
    bankId: "pnb",
    bankName: "Punjab National Bank (PNB)",
    bankCode: "PUNB",
    category: "Public Sector Bank",
    officialSource: "Sample Reference — Verify on pnbindia.in",
  },
  {
    bankId: "canara",
    bankName: "Canara Bank",
    bankCode: "CNRB",
    category: "Public Sector Bank",
    officialSource: "Sample Reference — Verify on canarabank.com",
  },
  {
    bankId: "kotak",
    bankName: "Kotak Mahindra Bank",
    bankCode: "KKBK",
    category: "Private Sector Bank",
    officialSource: "Sample Reference — Verify on kotak.com",
  },
];

function buildSampleProducts(): SeedProductSpec[] {
  const specs: SeedProductSpec[] = [
    // ==================== PERSONAL LOANS ====================
    {
      productId: "sbi-personal",
      bankId: "sbi",
      loanCategory: "Personal Loan",
      productName: "SBI Sample Personal Loan Tier",
      interestRateMin: 11.15,
      interestRateMax: 14.3,
      interestRateVerified: false,
      processingFee: "Not available (Sample profile)",
      minMonthlyIncome: 25000,
      minCreditScore: 700,
      maxDtiRatio: 45,
      minAge: 21,
      maxAge: 60,
      allowedEmploymentTypes: ["Salaried", "Pensioner / Retiree"],
      minEmploymentYears: 1,
      minLoanAmount: 25000,
      maxLoanAmount: 2000000,
      minTenureMonths: 12,
      maxTenureMonths: 72,
      loanSpecificConditions: [
        "Sample rule: Regular salary or pension credit verification required.",
      ],
    },
    {
      productId: "hdfc-personal",
      bankId: "hdfc",
      loanCategory: "Personal Loan",
      productName: "HDFC Sample Personal Loan Tier",
      interestRateMin: 10.75,
      interestRateMax: 16.0,
      interestRateVerified: false,
      processingFee: "Not available (Sample profile)",
      minMonthlyIncome: 30000,
      minCreditScore: 720,
      maxDtiRatio: 45,
      minAge: 21,
      maxAge: 60,
      allowedEmploymentTypes: ["Salaried"],
      minEmploymentYears: 2,
      minLoanAmount: 50000,
      maxLoanAmount: 4000000,
      minTenureMonths: 12,
      maxTenureMonths: 60,
      loanSpecificConditions: [
        "Sample rule: Minimum 1 year with current employer and 2 years total work history.",
      ],
    },
    {
      productId: "icici-personal",
      bankId: "icici",
      loanCategory: "Personal Loan",
      productName: "ICICI Sample Personal Loan Tier",
      interestRateMin: 10.85,
      interestRateMax: 16.25,
      interestRateVerified: false,
      processingFee: "Not available (Sample profile)",
      minMonthlyIncome: 30000,
      minCreditScore: 710,
      maxDtiRatio: 50,
      minAge: 21,
      maxAge: 58,
      allowedEmploymentTypes: ["Salaried", "Self-Employed"],
      minEmploymentYears: 2,
      minLoanAmount: 50000,
      maxLoanAmount: 3500000,
      minTenureMonths: 12,
      maxTenureMonths: 72,
      loanSpecificConditions: [
        "Sample rule: Self-employed applicants typically require 2+ years ITR verification.",
      ],
    },
    {
      productId: "axis-personal",
      bankId: "axis",
      loanCategory: "Personal Loan",
      productName: "Axis Sample Personal Loan Tier",
      interestRateMin: 11.25,
      interestRateMax: 17.5,
      interestRateVerified: false,
      processingFee: "Not available (Sample profile)",
      minMonthlyIncome: 25000,
      minCreditScore: 690,
      maxDtiRatio: 50,
      minAge: 21,
      maxAge: 60,
      allowedEmploymentTypes: ["Salaried"],
      minEmploymentYears: 1,
      minLoanAmount: 50000,
      maxLoanAmount: 3000000,
      minTenureMonths: 12,
      maxTenureMonths: 60,
      loanSpecificConditions: [
        "Sample rule: Salaried applicants with verifiable payslips and bank statements.",
      ],
    },
    {
      productId: "bob-personal",
      bankId: "bob",
      loanCategory: "Personal Loan",
      productName: "Bank of Baroda Sample Personal Loan Tier",
      interestRateMin: 11.4,
      interestRateMax: 15.6,
      interestRateVerified: false,
      processingFee: "Not available (Sample profile)",
      minMonthlyIncome: 20000,
      minCreditScore: 685,
      maxDtiRatio: 45,
      minAge: 21,
      maxAge: 60,
      allowedEmploymentTypes: ["Salaried", "Self-Employed", "Pensioner / Retiree"],
      minEmploymentYears: 1,
      minLoanAmount: 50000,
      maxLoanAmount: 1500000,
      minTenureMonths: 12,
      maxTenureMonths: 60,
      loanSpecificConditions: [
        "Sample rule: Branch-level KYC and income verification required.",
      ],
    },
    {
      productId: "pnb-personal",
      bankId: "pnb",
      loanCategory: "Personal Loan",
      productName: "PNB Sample Personal Loan Tier",
      interestRateMin: null,
      interestRateMax: null,
      interestRateVerified: false,
      processingFee: "Not available",
      minMonthlyIncome: 20000,
      minCreditScore: null,
      maxDtiRatio: 45,
      minAge: 21,
      maxAge: 65,
      allowedEmploymentTypes: ["Salaried", "Pensioner / Retiree"],
      minEmploymentYears: 1,
      minLoanAmount: 25000,
      maxLoanAmount: 1500000,
      minTenureMonths: 12,
      maxTenureMonths: 60,
      loanSpecificConditions: [
        "Sample rule: Exact credit score cutoff and interest rate require branch verification (marked unavailable in sample catalog).",
      ],
    },
    {
      productId: "canara-personal",
      bankId: "canara",
      loanCategory: "Personal Loan",
      productName: "Canara Sample Personal Loan Tier",
      interestRateMin: 11.5,
      interestRateMax: 15.25,
      interestRateVerified: false,
      processingFee: "Not available (Sample profile)",
      minMonthlyIncome: 22000,
      minCreditScore: 680,
      maxDtiRatio: 45,
      minAge: 21,
      maxAge: 60,
      allowedEmploymentTypes: ["Salaried", "Pensioner / Retiree"],
      minEmploymentYears: 1,
      minLoanAmount: 25000,
      maxLoanAmount: 1000000,
      minTenureMonths: 12,
      maxTenureMonths: 60,
      loanSpecificConditions: [
        "Sample rule: Employer undertaking or salary account relationship may apply.",
      ],
    },
    {
      productId: "kotak-personal",
      bankId: "kotak",
      loanCategory: "Personal Loan",
      productName: "Kotak Sample Personal Loan Tier",
      interestRateMin: 10.99,
      interestRateMax: 16.5,
      interestRateVerified: false,
      processingFee: "Not available (Sample profile)",
      minMonthlyIncome: 30000,
      minCreditScore: 715,
      maxDtiRatio: 45,
      minAge: 21,
      maxAge: 60,
      allowedEmploymentTypes: ["Salaried"],
      minEmploymentYears: 1,
      minLoanAmount: 50000,
      maxLoanAmount: 3000000,
      minTenureMonths: 12,
      maxTenureMonths: 60,
      loanSpecificConditions: [
        "Sample rule: Digital salary credit verification required.",
      ],
    },

    // ==================== EDUCATION LOANS ====================
    {
      productId: "sbi-education",
      bankId: "sbi",
      loanCategory: "Education Loan",
      productName: "SBI Sample Education Loan Tier",
      interestRateMin: 8.65,
      interestRateMax: 11.15,
      interestRateVerified: false,
      processingFee: "Not available (Sample profile)",
      minMonthlyIncome: 15000,
      minCreditScore: 650,
      maxDtiRatio: 50,
      minAge: 18,
      maxAge: 35,
      allowedEmploymentTypes: ["Student (with Co-Applicant)", "Salaried"],
      minEmploymentYears: 0,
      minLoanAmount: 50000,
      maxLoanAmount: 7500000,
      minTenureMonths: 12,
      maxTenureMonths: 180,
      loanSpecificConditions: [
        "Sample rule: Confirmed university admission letter and parent/guardian co-applicant required.",
        "Sample rule: Collateral security typically reviewed above INR 7.5 Lakhs.",
      ],
    },
    {
      productId: "hdfc-education",
      bankId: "hdfc",
      loanCategory: "Education Loan",
      productName: "HDFC Sample Education Loan Tier",
      interestRateMin: 9.5,
      interestRateMax: 13.25,
      interestRateVerified: false,
      processingFee: "Not available (Sample profile)",
      minMonthlyIncome: 25000,
      minCreditScore: 680,
      maxDtiRatio: 50,
      minAge: 18,
      maxAge: 35,
      allowedEmploymentTypes: ["Student (with Co-Applicant)", "Salaried"],
      minEmploymentYears: 0,
      minLoanAmount: 100000,
      maxLoanAmount: 5000000,
      minTenureMonths: 12,
      maxTenureMonths: 180,
      loanSpecificConditions: [
        "Sample rule: Financial co-borrower income proof required.",
      ],
    },
    {
      productId: "icici-education",
      bankId: "icici",
      loanCategory: "Education Loan",
      productName: "ICICI Sample Education Loan Tier",
      interestRateMin: 9.75,
      interestRateMax: 13.5,
      interestRateVerified: false,
      processingFee: "Not available (Sample profile)",
      minMonthlyIncome: 25000,
      minCreditScore: 680,
      maxDtiRatio: 50,
      minAge: 18,
      maxAge: 35,
      allowedEmploymentTypes: ["Student (with Co-Applicant)", "Salaried"],
      minEmploymentYears: 0,
      minLoanAmount: 100000,
      maxLoanAmount: 5000000,
      minTenureMonths: 12,
      maxTenureMonths: 144,
      loanSpecificConditions: [
        "Sample rule: Recognized domestic or international institution admission required.",
      ],
    },
    {
      productId: "axis-education",
      bankId: "axis",
      loanCategory: "Education Loan",
      productName: "Axis Sample Education Loan Tier",
      interestRateMin: 9.9,
      interestRateMax: 13.7,
      interestRateVerified: false,
      processingFee: "Not available (Sample profile)",
      minMonthlyIncome: 20000,
      minCreditScore: 670,
      maxDtiRatio: 50,
      minAge: 18,
      maxAge: 35,
      allowedEmploymentTypes: ["Student (with Co-Applicant)", "Salaried"],
      minEmploymentYears: 0,
      minLoanAmount: 50000,
      maxLoanAmount: 4500000,
      minTenureMonths: 12,
      maxTenureMonths: 180,
      loanSpecificConditions: [
        "Sample rule: Co-applicant credit history evaluated alongside admission status.",
      ],
    },
    {
      productId: "bob-education",
      bankId: "bob",
      loanCategory: "Education Loan",
      productName: "Bank of Baroda Sample Education Loan Tier",
      interestRateMin: 8.85,
      interestRateMax: 11.4,
      interestRateVerified: false,
      processingFee: "Not available (Sample profile)",
      minMonthlyIncome: 15000,
      minCreditScore: 650,
      maxDtiRatio: 50,
      minAge: 18,
      maxAge: 35,
      allowedEmploymentTypes: ["Student (with Co-Applicant)", "Salaried"],
      minEmploymentYears: 0,
      minLoanAmount: 50000,
      maxLoanAmount: 6000000,
      minTenureMonths: 12,
      maxTenureMonths: 180,
      loanSpecificConditions: [
        "Sample rule: Premier-institute list eligibility may improve terms.",
      ],
    },
    {
      productId: "pnb-education",
      bankId: "pnb",
      loanCategory: "Education Loan",
      productName: "PNB Sample Education Loan Tier",
      interestRateMin: 8.9,
      interestRateMax: 11.5,
      interestRateVerified: false,
      processingFee: "Not available (Sample profile)",
      minMonthlyIncome: 15000,
      minCreditScore: 650,
      maxDtiRatio: 50,
      minAge: 18,
      maxAge: 35,
      allowedEmploymentTypes: ["Student (with Co-Applicant)", "Salaried"],
      minEmploymentYears: 0,
      minLoanAmount: 50000,
      maxLoanAmount: 5000000,
      minTenureMonths: 12,
      maxTenureMonths: 180,
      loanSpecificConditions: [
        "Sample rule: Moratorium period and co-applicant income review required.",
      ],
    },
    {
      productId: "canara-education",
      bankId: "canara",
      loanCategory: "Education Loan",
      productName: "Canara Sample Education Loan Tier",
      interestRateMin: null,
      interestRateMax: null,
      interestRateVerified: false,
      processingFee: "Not available",
      minMonthlyIncome: null,
      minCreditScore: 650,
      maxDtiRatio: 50,
      minAge: 18,
      maxAge: 35,
      allowedEmploymentTypes: ["Student (with Co-Applicant)"],
      minEmploymentYears: 0,
      minLoanAmount: 50000,
      maxLoanAmount: 4000000,
      minTenureMonths: 12,
      maxTenureMonths: 180,
      loanSpecificConditions: [
        "Sample rule: Co-applicant income floor and interest slab require manual branch check.",
      ],
    },
    {
      productId: "kotak-education",
      bankId: "kotak",
      loanCategory: "Education Loan",
      productName: "Kotak Sample Education Loan Tier",
      interestRateMin: 10.25,
      interestRateMax: 14.0,
      interestRateVerified: false,
      processingFee: "Not available (Sample profile)",
      minMonthlyIncome: 25000,
      minCreditScore: 690,
      maxDtiRatio: 45,
      minAge: 18,
      maxAge: 35,
      allowedEmploymentTypes: ["Student (with Co-Applicant)", "Salaried"],
      minEmploymentYears: 0,
      minLoanAmount: 100000,
      maxLoanAmount: 3000000,
      minTenureMonths: 12,
      maxTenureMonths: 120,
      loanSpecificConditions: [
        "Sample rule: Co-applicant credit score and income stability evaluated.",
      ],
    },

    // ==================== HOME LOANS ====================
    {
      productId: "sbi-home",
      bankId: "sbi",
      loanCategory: "Home Loan",
      productName: "SBI Sample Home Loan Tier",
      interestRateMin: 8.5,
      interestRateMax: 9.65,
      interestRateVerified: false,
      processingFee: "Not available (Sample profile)",
      minMonthlyIncome: 25000,
      minCreditScore: 700,
      maxDtiRatio: 50,
      minAge: 21,
      maxAge: 65,
      allowedEmploymentTypes: ["Salaried", "Self-Employed", "Pensioner / Retiree"],
      minEmploymentYears: 2,
      minLoanAmount: 300000,
      maxLoanAmount: 50000000,
      minTenureMonths: 36,
      maxTenureMonths: 360,
      loanSpecificConditions: [
        "Sample rule: Property legal & technical valuation and LTV limits apply.",
      ],
    },
    {
      productId: "hdfc-home",
      bankId: "hdfc",
      loanCategory: "Home Loan",
      productName: "HDFC Sample Home Loan Tier",
      interestRateMin: 8.7,
      interestRateMax: 9.8,
      interestRateVerified: false,
      processingFee: "Not available (Sample profile)",
      minMonthlyIncome: 30000,
      minCreditScore: 715,
      maxDtiRatio: 50,
      minAge: 21,
      maxAge: 65,
      allowedEmploymentTypes: ["Salaried", "Self-Employed"],
      minEmploymentYears: 2,
      minLoanAmount: 500000,
      maxLoanAmount: 50000000,
      minTenureMonths: 36,
      maxTenureMonths: 360,
      loanSpecificConditions: [
        "Sample rule: Property title check and down payment margin (10%-25%) apply.",
      ],
    },
    {
      productId: "icici-home",
      bankId: "icici",
      loanCategory: "Home Loan",
      productName: "ICICI Sample Home Loan Tier",
      interestRateMin: 8.75,
      interestRateMax: 9.95,
      interestRateVerified: false,
      processingFee: "Not available (Sample profile)",
      minMonthlyIncome: 30000,
      minCreditScore: 710,
      maxDtiRatio: 50,
      minAge: 21,
      maxAge: 65,
      allowedEmploymentTypes: ["Salaried", "Self-Employed"],
      minEmploymentYears: 2,
      minLoanAmount: 500000,
      maxLoanAmount: 50000000,
      minTenureMonths: 36,
      maxTenureMonths: 360,
      loanSpecificConditions: [
        "Sample rule: Property appraisal and FOIR check mandatory.",
      ],
    },
    {
      productId: "axis-home",
      bankId: "axis",
      loanCategory: "Home Loan",
      productName: "Axis Sample Home Loan Tier",
      interestRateMin: 8.75,
      interestRateMax: 10.1,
      interestRateVerified: false,
      processingFee: "Not available (Sample profile)",
      minMonthlyIncome: 28000,
      minCreditScore: 700,
      maxDtiRatio: 50,
      minAge: 21,
      maxAge: 65,
      allowedEmploymentTypes: ["Salaried", "Self-Employed"],
      minEmploymentYears: 2,
      minLoanAmount: 300000,
      maxLoanAmount: 50000000,
      minTenureMonths: 36,
      maxTenureMonths: 360,
      loanSpecificConditions: [
        "Sample rule: Co-applicant income may be pooled for higher housing eligibility.",
      ],
    },
    {
      productId: "bob-home",
      bankId: "bob",
      loanCategory: "Home Loan",
      productName: "Bank of Baroda Sample Home Loan Tier",
      interestRateMin: 8.45,
      interestRateMax: 9.9,
      interestRateVerified: false,
      processingFee: "Not available (Sample profile)",
      minMonthlyIncome: 25000,
      minCreditScore: 690,
      maxDtiRatio: 50,
      minAge: 21,
      maxAge: 65,
      allowedEmploymentTypes: ["Salaried", "Self-Employed", "Pensioner / Retiree"],
      minEmploymentYears: 2,
      minLoanAmount: 300000,
      maxLoanAmount: 50000000,
      minTenureMonths: 36,
      maxTenureMonths: 360,
      loanSpecificConditions: [
        "Sample rule: Approved property project or independent valuation required.",
      ],
    },
    {
      productId: "pnb-home",
      bankId: "pnb",
      loanCategory: "Home Loan",
      productName: "PNB Sample Home Loan Tier",
      interestRateMin: 8.5,
      interestRateMax: 9.85,
      interestRateVerified: false,
      processingFee: "Not available (Sample profile)",
      minMonthlyIncome: 22000,
      minCreditScore: 685,
      maxDtiRatio: 50,
      minAge: 21,
      maxAge: 65,
      allowedEmploymentTypes: ["Salaried", "Self-Employed", "Pensioner / Retiree"],
      minEmploymentYears: 2,
      minLoanAmount: 300000,
      maxLoanAmount: 30000000,
      minTenureMonths: 36,
      maxTenureMonths: 360,
      loanSpecificConditions: [
        "Sample rule: Age at loan maturity generally capped at retirement/70 years.",
      ],
    },
    {
      productId: "canara-home",
      bankId: "canara",
      loanCategory: "Home Loan",
      productName: "Canara Sample Home Loan Tier",
      interestRateMin: 8.55,
      interestRateMax: 9.95,
      interestRateVerified: false,
      processingFee: "Not available (Sample profile)",
      minMonthlyIncome: 22000,
      minCreditScore: 685,
      maxDtiRatio: 50,
      minAge: 21,
      maxAge: 65,
      allowedEmploymentTypes: ["Salaried", "Self-Employed", "Pensioner / Retiree"],
      minEmploymentYears: 2,
      minLoanAmount: 300000,
      maxLoanAmount: 30000000,
      minTenureMonths: 36,
      maxTenureMonths: 360,
      loanSpecificConditions: [
        "Sample rule: Property collateral & clear title verification required.",
      ],
    },
    {
      productId: "kotak-home",
      bankId: "kotak",
      loanCategory: "Home Loan",
      productName: "Kotak Sample Home Loan Tier",
      interestRateMin: 8.75,
      interestRateMax: 9.85,
      interestRateVerified: false,
      processingFee: "Not available (Sample profile)",
      minMonthlyIncome: 30000,
      minCreditScore: 715,
      maxDtiRatio: 50,
      minAge: 21,
      maxAge: 65,
      allowedEmploymentTypes: ["Salaried", "Self-Employed"],
      minEmploymentYears: 2,
      minLoanAmount: 500000,
      maxLoanAmount: 50000000,
      minTenureMonths: 36,
      maxTenureMonths: 300,
      loanSpecificConditions: [
        "Sample rule: Income proof and property verification apply.",
      ],
    },

    // ==================== VEHICLE LOANS ====================
    {
      productId: "sbi-vehicle",
      bankId: "sbi",
      loanCategory: "Vehicle Loan",
      productName: "SBI Sample Vehicle Loan Tier",
      interestRateMin: 8.85,
      interestRateMax: 9.9,
      interestRateVerified: false,
      processingFee: "Not available (Sample profile)",
      minMonthlyIncome: 25000,
      minCreditScore: 690,
      maxDtiRatio: 45,
      minAge: 21,
      maxAge: 65,
      allowedEmploymentTypes: ["Salaried", "Self-Employed", "Pensioner / Retiree"],
      minEmploymentYears: 1,
      minLoanAmount: 100000,
      maxLoanAmount: 5000000,
      minTenureMonths: 12,
      maxTenureMonths: 84,
      loanSpecificConditions: [
        "Sample rule: Proforma invoice from authorized dealer & vehicle hypothecation required.",
      ],
    },
    {
      productId: "hdfc-vehicle",
      bankId: "hdfc",
      loanCategory: "Vehicle Loan",
      productName: "HDFC Sample Vehicle Loan Tier",
      interestRateMin: 9.2,
      interestRateMax: 11.25,
      interestRateVerified: false,
      processingFee: "Not available (Sample profile)",
      minMonthlyIncome: 25000,
      minCreditScore: 700,
      maxDtiRatio: 50,
      minAge: 21,
      maxAge: 65,
      allowedEmploymentTypes: ["Salaried", "Self-Employed"],
      minEmploymentYears: 1,
      minLoanAmount: 100000,
      maxLoanAmount: 5000000,
      minTenureMonths: 12,
      maxTenureMonths: 84,
      loanSpecificConditions: [
        "Sample rule: LTV typically 80%-90% of vehicle price depending on model.",
      ],
    },
    {
      productId: "icici-vehicle",
      bankId: "icici",
      loanCategory: "Vehicle Loan",
      productName: "ICICI Sample Vehicle Loan Tier",
      interestRateMin: 9.1,
      interestRateMax: 11.5,
      interestRateVerified: false,
      processingFee: "Not available (Sample profile)",
      minMonthlyIncome: 25000,
      minCreditScore: 700,
      maxDtiRatio: 50,
      minAge: 21,
      maxAge: 65,
      allowedEmploymentTypes: ["Salaried", "Self-Employed"],
      minEmploymentYears: 1,
      minLoanAmount: 100000,
      maxLoanAmount: 5000000,
      minTenureMonths: 12,
      maxTenureMonths: 84,
      loanSpecificConditions: [
        "Sample rule: Comprehensive vehicle insurance & dealer invoice required.",
      ],
    },
    {
      productId: "axis-vehicle",
      bankId: "axis",
      loanCategory: "Vehicle Loan",
      productName: "Axis Sample Vehicle Loan Tier",
      interestRateMin: 9.25,
      interestRateMax: 11.75,
      interestRateVerified: false,
      processingFee: "Not available (Sample profile)",
      minMonthlyIncome: 22000,
      minCreditScore: 690,
      maxDtiRatio: 50,
      minAge: 21,
      maxAge: 65,
      allowedEmploymentTypes: ["Salaried", "Self-Employed"],
      minEmploymentYears: 1,
      minLoanAmount: 100000,
      maxLoanAmount: 4500000,
      minTenureMonths: 12,
      maxTenureMonths: 84,
      loanSpecificConditions: [
        "Sample rule: New car or two-wheeler invoice verification required.",
      ],
    },
    {
      productId: "bob-vehicle",
      bankId: "bob",
      loanCategory: "Vehicle Loan",
      productName: "Bank of Baroda Sample Vehicle Loan Tier",
      interestRateMin: 8.95,
      interestRateMax: 10.65,
      interestRateVerified: false,
      processingFee: "Not available (Sample profile)",
      minMonthlyIncome: 20000,
      minCreditScore: 680,
      maxDtiRatio: 45,
      minAge: 21,
      maxAge: 65,
      allowedEmploymentTypes: ["Salaried", "Self-Employed", "Pensioner / Retiree"],
      minEmploymentYears: 1,
      minLoanAmount: 100000,
      maxLoanAmount: 4000000,
      minTenureMonths: 12,
      maxTenureMonths: 84,
      loanSpecificConditions: [
        "Sample rule: Hypothecation endorsement and income proof required.",
      ],
    },
    {
      productId: "pnb-vehicle",
      bankId: "pnb",
      loanCategory: "Vehicle Loan",
      productName: "PNB Sample Vehicle Loan Tier",
      interestRateMin: 8.95,
      interestRateMax: 10.5,
      interestRateVerified: false,
      processingFee: "Not available (Sample profile)",
      minMonthlyIncome: 20000,
      minCreditScore: 675,
      maxDtiRatio: 45,
      minAge: 21,
      maxAge: 65,
      allowedEmploymentTypes: ["Salaried", "Self-Employed", "Pensioner / Retiree"],
      minEmploymentYears: 1,
      minLoanAmount: 100000,
      maxLoanAmount: 3500000,
      minTenureMonths: 12,
      maxTenureMonths: 84,
      loanSpecificConditions: [
        "Sample rule: Margin money contribution verified at sanction.",
      ],
    },
    {
      productId: "canara-vehicle",
      bankId: "canara",
      loanCategory: "Vehicle Loan",
      productName: "Canara Sample Vehicle Loan Tier",
      interestRateMin: 9.0,
      interestRateMax: 10.8,
      interestRateVerified: false,
      processingFee: "Not available (Sample profile)",
      minMonthlyIncome: 20000,
      minCreditScore: 680,
      maxDtiRatio: 45,
      minAge: 21,
      maxAge: 65,
      allowedEmploymentTypes: ["Salaried", "Self-Employed", "Pensioner / Retiree"],
      minEmploymentYears: 1,
      minLoanAmount: 100000,
      maxLoanAmount: 3500000,
      minTenureMonths: 12,
      maxTenureMonths: 84,
      loanSpecificConditions: [
        "Sample rule: Vehicle registration & hypothecation required post-disbursal.",
      ],
    },
    {
      productId: "kotak-vehicle",
      bankId: "kotak",
      loanCategory: "Vehicle Loan",
      productName: "Kotak Sample Vehicle Loan Tier",
      interestRateMin: null,
      interestRateMax: null,
      interestRateVerified: false,
      processingFee: "Not available",
      minMonthlyIncome: 25000,
      minCreditScore: 700,
      maxDtiRatio: 45,
      minAge: 21,
      maxAge: 65,
      allowedEmploymentTypes: ["Salaried", "Self-Employed"],
      minEmploymentYears: 1,
      minLoanAmount: 100000,
      maxLoanAmount: 4000000,
      minTenureMonths: 12,
      maxTenureMonths: 72,
      loanSpecificConditions: [
        "Sample rule: Vehicle loan rate slab requires manual dealer/bank quote (unavailable in sample dataset).",
      ],
    },
  ];

  return specs;
}

function seedSampleBankCatalog(db: DatabaseSync): void {
  const existingCountRow = db
    .prepare("SELECT COUNT(*) as cnt FROM bank_profiles")
    .get();
  if (Number(existingCountRow?.cnt ?? 0) > 0) {
    return;
  }

  const nowIso = new Date().toISOString();

  const insertBank = db.prepare(`
    INSERT INTO bank_profiles (
      bank_id, bank_name, bank_code, category, official_source, last_verified_date, data_status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertSource = db.prepare(`
    INSERT INTO bank_information_sources (
      source_id, bank_id, source_label, source_url, notes, verified_at
    ) VALUES (?, ?, ?, ?, ?, ?)
  `);

  const insertVerificationLog = db.prepare(`
    INSERT INTO data_verification_logs (
      log_id, bank_id, verified_by, verification_status, verified_at
    ) VALUES (?, ?, ?, ?, ?)
  `);

  for (const bank of SEED_BANKS) {
    insertBank.run(
      bank.bankId,
      bank.bankName,
      bank.bankCode,
      bank.category,
      bank.officialSource,
      SAMPLE_DATE,
      "sample",
      nowIso
    );

    const domainMatch = bank.officialSource.match(/([a-z0-9.-]+\.[a-z]{2,})/i);
    const sourceUrl = domainMatch ? `https://${domainMatch[1]}` : "Not available";

    insertSource.run(
      `src-${bank.bankId}`,
      bank.bankId,
      `${bank.bankName} Sample Reference`,
      sourceUrl,
      "Development sample profile. Confirm official rates, fees, and eligibility rules directly with the lender before applying.",
      SAMPLE_DATE
    );

    insertVerificationLog.run(
      `vlog-${bank.bankId}`,
      bank.bankId,
      "System Seed (Sample Catalog)",
      "sample",
      nowIso
    );
  }

  const insertProduct = db.prepare(`
    INSERT INTO bank_loan_products (
      product_id, bank_id, loan_category, product_name,
      interest_rate_min, interest_rate_max, interest_rate_verified,
      processing_fee, official_source, last_verified_date, data_status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertCriteria = db.prepare(`
    INSERT INTO eligibility_criteria (
      criteria_id, product_id, min_monthly_income, min_credit_score, max_dti_ratio,
      min_age, max_age, allowed_employment_types, min_employment_years,
      min_loan_amount, max_loan_amount, min_tenure_months, max_tenure_months,
      loan_specific_conditions, data_status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const bankSourceMap = new Map(SEED_BANKS.map((b) => [b.bankId, b.officialSource]));

  for (const spec of buildSampleProducts()) {
    insertProduct.run(
      spec.productId,
      spec.bankId,
      spec.loanCategory,
      spec.productName,
      spec.interestRateMin,
      spec.interestRateMax,
      spec.interestRateVerified ? 1 : 0,
      spec.processingFee,
      bankSourceMap.get(spec.bankId) ?? "Sample Reference",
      SAMPLE_DATE,
      "sample"
    );

    insertCriteria.run(
      `crit-${spec.productId}`,
      spec.productId,
      spec.minMonthlyIncome,
      spec.minCreditScore,
      spec.maxDtiRatio,
      spec.minAge,
      spec.maxAge,
      JSON.stringify(spec.allowedEmploymentTypes),
      spec.minEmploymentYears,
      spec.minLoanAmount,
      spec.maxLoanAmount,
      spec.minTenureMonths,
      spec.maxTenureMonths,
      JSON.stringify(spec.loanSpecificConditions),
      "sample"
    );
  }
}

function mapCriteriaRow(row: Record<string, unknown>): BankEligibilityCriteria {
  return {
    criteriaId: String(row.criteria_id),
    productId: String(row.product_id),
    minMonthlyIncome: row.min_monthly_income === null ? null : Number(row.min_monthly_income),
    minCreditScore: row.min_credit_score === null ? null : Number(row.min_credit_score),
    maxDtiRatio: row.max_dti_ratio === null ? null : Number(row.max_dti_ratio),
    minAge: row.min_age === null ? null : Number(row.min_age),
    maxAge: row.max_age === null ? null : Number(row.max_age),
    allowedEmploymentTypes: JSON.parse(String(row.allowed_employment_types)) as EmploymentType[],
    minEmploymentYears:
      row.min_employment_years === null ? null : Number(row.min_employment_years),
    minLoanAmount: row.min_loan_amount === null ? null : Number(row.min_loan_amount),
    maxLoanAmount: row.max_loan_amount === null ? null : Number(row.max_loan_amount),
    minTenureMonths: row.min_tenure_months === null ? null : Number(row.min_tenure_months),
    maxTenureMonths: row.max_tenure_months === null ? null : Number(row.max_tenure_months),
    loanSpecificConditions: JSON.parse(String(row.loan_specific_conditions)) as string[],
    dataStatus: String(row.data_status) as BankDataStatus,
  };
}

export function listBankProfiles(loanCategory?: LoanCategory): BankProfile[] {
  const db = getDb();
  const bankRows = db
    .prepare("SELECT * FROM bank_profiles ORDER BY bank_name ASC")
    .all();

  const productSql = loanCategory
    ? `SELECT p.*, c.* FROM bank_loan_products p
       JOIN eligibility_criteria c ON c.product_id = p.product_id
       WHERE p.loan_category = ?
       ORDER BY p.product_name ASC`
    : `SELECT p.*, c.* FROM bank_loan_products p
       JOIN eligibility_criteria c ON c.product_id = p.product_id
       ORDER BY p.loan_category ASC, p.product_name ASC`;

  const productRows = loanCategory
    ? db.prepare(productSql).all(loanCategory)
    : db.prepare(productSql).all();

  const sourceRows = db
    .prepare("SELECT * FROM bank_information_sources")
    .all();

  const productsByBank = new Map<string, BankLoanProduct[]>();
  for (const row of productRows) {
    const bankId = String(row.bank_id);
    const list = productsByBank.get(bankId) ?? [];
    list.push({
      productId: String(row.product_id),
      bankId,
      loanCategory: String(row.loan_category) as LoanCategory,
      productName: String(row.product_name),
      interestRateMin: row.interest_rate_min === null ? null : Number(row.interest_rate_min),
      interestRateMax: row.interest_rate_max === null ? null : Number(row.interest_rate_max),
      interestRateVerified: Number(row.interest_rate_verified) === 1,
      processingFee: String(row.processing_fee),
      officialSource: String(row.official_source),
      lastVerifiedDate: String(row.last_verified_date),
      dataStatus: String(row.data_status) as BankDataStatus,
      criteria: mapCriteriaRow(row),
    });
    productsByBank.set(bankId, list);
  }

  const sourcesByBank = new Map<string, BankInformationSource[]>();
  for (const row of sourceRows) {
    const bankId = String(row.bank_id);
    const list = sourcesByBank.get(bankId) ?? [];
    list.push({
      sourceId: String(row.source_id),
      bankId,
      sourceLabel: String(row.source_label),
      sourceUrl: String(row.source_url),
      notes: String(row.notes),
      verifiedAt: String(row.verified_at),
    });
    sourcesByBank.set(bankId, list);
  }

  return bankRows.map((b) => {
    const bankId = String(b.bank_id);
    return {
      bankId,
      bankName: String(b.bank_name),
      bankCode: String(b.bank_code),
      category: String(b.category) as "Public Sector Bank" | "Private Sector Bank",
      officialSource: String(b.official_source),
      lastVerifiedDate: String(b.last_verified_date),
      dataStatus: String(b.data_status) as BankDataStatus,
      products: productsByBank.get(bankId) ?? [],
      sources: sourcesByBank.get(bankId) ?? [],
    };
  });
}

export function getBankProfileById(bankId: string): BankProfile | null {
  const all = listBankProfiles();
  return all.find((b) => b.bankId === bankId) ?? null;
}

export function saveComparisonResult(record: SavedComparisonRecord): void {
  const db = getDb();
  const stmt = db.prepare(`
    INSERT INTO comparison_results (
      result_id, mode, loan_category, requested_amount, preferred_tenure_months,
      selected_bank_id, ml_risk_tier, ml_probability_pct, summary_json, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  stmt.run(
    record.resultId,
    record.mode,
    record.loanCategory,
    record.requestedAmount,
    record.preferredTenureMonths,
    record.selectedBankId,
    record.mlRiskTier,
    record.mlProbabilityPct,
    JSON.stringify(record.summary),
    record.createdAt
  );
}

export function getComparisonResultById(resultId: string): SavedComparisonRecord | null {
  const db = getDb();
  const row = db
    .prepare("SELECT * FROM comparison_results WHERE result_id = ?")
    .get(resultId);
  if (!row) return null;

  return {
    resultId: String(row.result_id),
    mode: String(row.mode) as "individual" | "compare_all",
    loanCategory: String(row.loan_category) as LoanCategory,
    requestedAmount: row.requested_amount === null ? null : Number(row.requested_amount),
    preferredTenureMonths:
      row.preferred_tenure_months === null ? null : Number(row.preferred_tenure_months),
    selectedBankId: row.selected_bank_id === null ? null : String(row.selected_bank_id),
    mlRiskTier: row.ml_risk_tier === null ? null : String(row.ml_risk_tier),
    mlProbabilityPct:
      row.ml_probability_pct === null ? null : Number(row.ml_probability_pct),
    createdAt: String(row.created_at),
    summary: JSON.parse(String(row.summary_json)) as SavedComparisonRecord["summary"],
  };
}
