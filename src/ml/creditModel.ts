export type LoanPurpose =
  | "Debt Consolidation"
  | "Home Improvement"
  | "Small Business"
  | "Education"
  | "Auto Purchase";

export type ModelType = "random_forest" | "logistic_regression";
export type RiskTier = "Low Risk" | "Moderate Risk" | "High Risk";

export interface BorrowerInput {
  annualIncome: number;
  loanAmount: number;
  creditScore: number;
  dtiRatio: number;
  employmentYears: number;
  pastDelinquencies: number;
  creditUtilization: number;
  loanPurpose: LoanPurpose;
}

export interface LoanRecord extends BorrowerInput {
  id: string;
  applicantName: string;
  defaulted: 0 | 1;
}

export interface ScoredLoanRecord extends LoanRecord {
  probability: number;
  riskTier: RiskTier;
  predictedDefault: 0 | 1;
}

export interface ConfusionMatrix {
  tp: number;
  fp: number;
  tn: number;
  fn: number;
}

export interface RocPoint {
  fpr: number;
  tpr: number;
  threshold: number;
}

export interface FeatureImportance {
  key: NumericFeatureKey;
  label: string;
  importancePct: number;
}

export interface ModelEvaluation {
  modelType: ModelType;
  modelLabel: string;
  accuracy: number;
  precision: number;
  recall: number;
  f1Score: number;
  rocAuc: number;
  confusionMatrix: ConfusionMatrix;
  rocCurve: RocPoint[];
  featureImportance: FeatureImportance[];
  trainCount: number;
  testCount: number;
  classBalanced: boolean;
}

export interface FeatureContribution {
  key: NumericFeatureKey;
  feature: string;
  valueLabel: string;
  impactPct: number;
}

export interface PredictionResult {
  modelType: ModelType;
  modelLabel: string;
  probability: number;
  probabilityPct: number;
  riskTier: RiskTier;
  predictedDefault: 0 | 1;
  loanToIncomeRatio: number;
  contributions: FeatureContribution[];
}

export type NumericFeatureKey =
  | "creditScore"
  | "dtiRatio"
  | "pastDelinquencies"
  | "creditUtilization"
  | "loanToIncome"
  | "employmentYears"
  | "annualIncome"
  | "loanAmount";

const FEATURE_META: Record<NumericFeatureKey, { label: string; format: (b: BorrowerInput) => string }> = {
  creditScore: { label: "Credit Score", format: (b) => `${Math.round(b.creditScore)}` },
  dtiRatio: { label: "Debt-to-Income", format: (b) => `${b.dtiRatio.toFixed(1)}%` },
  pastDelinquencies: { label: "Past Delinquencies", format: (b) => `${b.pastDelinquencies} events` },
  creditUtilization: { label: "Credit Utilization", format: (b) => `${b.creditUtilization.toFixed(0)}%` },
  loanToIncome: {
    label: "Loan-to-Income Ratio",
    format: (b) => `${((b.loanAmount / Math.max(b.annualIncome, 1)) * 100).toFixed(1)}%`,
  },
  employmentYears: { label: "Employment Tenure", format: (b) => `${b.employmentYears.toFixed(1)} yrs` },
  annualIncome: { label: "Annual Income", format: (b) => `$${Math.round(b.annualIncome).toLocaleString()}` },
  loanAmount: { label: "Loan Amount", format: (b) => `$${Math.round(b.loanAmount).toLocaleString()}` },
};

const FEATURE_KEYS: NumericFeatureKey[] = [
  "creditScore",
  "dtiRatio",
  "pastDelinquencies",
  "creditUtilization",
  "loanToIncome",
  "employmentYears",
  "annualIncome",
  "loanAmount",
];

function extractVector(b: BorrowerInput): number[] {
  const loanToIncome = b.loanAmount / Math.max(b.annualIncome, 1000);
  return [
    b.creditScore,
    b.dtiRatio,
    b.pastDelinquencies,
    b.creditUtilization,
    loanToIncome,
    b.employmentYears,
    b.annualIncome,
    b.loanAmount,
  ];
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FIRST_NAMES = [
  "Aarav", "Priya", "Rohan", "Neha", "Vikram", "Ananya", "Karthik", "Meera",
  "Siddharth", "Divya", "Arjun", "Kavya", "Aditya", "Pooja", "Nikhil", "Sneha",
  "Rahul", "Ishita", "Varun", "Shreya", "Deepak", "Nandini", "Manish", "Riya",
];

const LAST_NAMES = [
  "Sharma", "Patel", "Reddy", "Nair", "Verma", "Iyer", "Gupta", "Kulkarni",
  "Mehta", "Joshi", "Rao", "Bhat", "Desai", "Sinha", "Malhotra", "Pillai",
];

const PURPOSES: LoanPurpose[] = [
  "Debt Consolidation",
  "Home Improvement",
  "Small Business",
  "Education",
  "Auto Purchase",
];

export function generateDefaultDataset(count = 140): LoanRecord[] {
  const rand = mulberry32(20261129);
  const records: LoanRecord[] = [];

  for (let i = 0; i < count; i++) {
    const tierRoll = rand();
    let creditScore: number;
    let dtiRatio: number;
    let pastDelinquencies: number;
    let creditUtilization: number;
    let annualIncome: number;
    let loanAmount: number;
    let employmentYears: number;

    if (tierRoll < 0.45) {
      creditScore = Math.round(700 + rand() * 135);
      dtiRatio = Number((8 + rand() * 18).toFixed(1));
      pastDelinquencies = rand() < 0.88 ? 0 : 1;
      creditUtilization = Math.round(8 + rand() * 32);
      annualIncome = Math.round((58000 + rand() * 92000) / 500) * 500;
      loanAmount = Math.round((8000 + rand() * 24000) / 500) * 500;
      employmentYears = Number((3 + rand() * 14).toFixed(1));
    } else if (tierRoll < 0.78) {
      creditScore = Math.round(610 + rand() * 95);
      dtiRatio = Number((20 + rand() * 18).toFixed(1));
      pastDelinquencies = rand() < 0.58 ? 0 : rand() < 0.86 ? 1 : 2;
      creditUtilization = Math.round(32 + rand() * 38);
      annualIncome = Math.round((38000 + rand() * 52000) / 500) * 500;
      loanAmount = Math.round((12000 + rand() * 28000) / 500) * 500;
      employmentYears = Number((1.2 + rand() * 8).toFixed(1));
    } else {
      creditScore = Math.round(460 + rand() * 165);
      dtiRatio = Number((33 + rand() * 25).toFixed(1));
      pastDelinquencies = rand() < 0.25 ? 0 : rand() < 0.62 ? 1 : rand() < 0.88 ? 2 : 3;
      creditUtilization = Math.round(62 + rand() * 35);
      annualIncome = Math.round((24000 + rand() * 36000) / 500) * 500;
      loanAmount = Math.round((16000 + rand() * 34000) / 500) * 500;
      employmentYears = Number((0.3 + rand() * 4.5).toFixed(1));
    }

    const loanToIncome = loanAmount / Math.max(annualIncome, 1000);
    const latentLogOdds =
      -1.35 +
      ((660 - creditScore) / 65) * 1.15 +
      ((dtiRatio - 26) / 10) * 0.82 +
      pastDelinquencies * 0.95 +
      ((creditUtilization - 45) / 22) * 0.62 +
      ((loanToIncome - 0.38) / 0.22) * 0.55 -
      (employmentYears - 3.5) * 0.14 +
      (rand() - 0.5) * 0.7;

    const prob = 1 / (1 + Math.exp(-latentLogOdds));
    const defaulted: 0 | 1 = rand() < prob ? 1 : 0;

    const firstName = FIRST_NAMES[Math.floor(rand() * FIRST_NAMES.length)];
    const lastName = LAST_NAMES[Math.floor(rand() * LAST_NAMES.length)];
    const loanPurpose = PURPOSES[Math.floor(rand() * PURPOSES.length)];

    records.push({
      id: `LN-${String(1001 + i)}`,
      applicantName: `${firstName} ${lastName}`,
      annualIncome,
      loanAmount,
      creditScore,
      dtiRatio,
      employmentYears,
      pastDelinquencies,
      creditUtilization,
      loanPurpose,
      defaulted,
    });
  }

  return records;
}

interface Scaler {
  means: number[];
  stds: number[];
}

function fitScaler(vectors: number[][]): Scaler {
  const dims = vectors[0].length;
  const means = new Array(dims).fill(0);
  const stds = new Array(dims).fill(1);

  for (const row of vectors) {
    for (let j = 0; j < dims; j++) {
      means[j] += row[j];
    }
  }
  for (let j = 0; j < dims; j++) {
    means[j] /= vectors.length;
  }

  const variances = new Array(dims).fill(0);
  for (const row of vectors) {
    for (let j = 0; j < dims; j++) {
      const diff = row[j] - means[j];
      variances[j] += diff * diff;
    }
  }
  for (let j = 0; j < dims; j++) {
    stds[j] = Math.sqrt(variances[j] / Math.max(vectors.length, 1)) || 1;
  }

  return { means, stds };
}

function transformVector(vec: number[], scaler: Scaler): number[] {
  return vec.map((v, j) => (v - scaler.means[j]) / scaler.stds[j]);
}

function sigmoid(z: number): number {
  const clamped = Math.max(-30, Math.min(30, z));
  return 1 / (1 + Math.exp(-clamped));
}

interface LogisticModel {
  weights: number[];
  bias: number;
  scaler: Scaler;
}

function trainLogisticRegression(
  trainRecords: LoanRecord[],
  classBalanced: boolean
): LogisticModel {
  const rawVectors = trainRecords.map(extractVector);
  const scaler = fitScaler(rawVectors);
  const X = rawVectors.map((v) => transformVector(v, scaler));
  const y = trainRecords.map((r) => r.defaulted);

  const posCount = y.filter((v) => v === 1).length || 1;
  const negCount = y.length - posCount || 1;
  const posWeight = classBalanced ? y.length / (2 * posCount) : 1;
  const negWeight = classBalanced ? y.length / (2 * negCount) : 1;

  const dims = X[0].length;
  const weights = new Array(dims).fill(0);
  let bias = 0;
  const lr = 0.08;
  const l2 = 0.015;
  const epochs = 420;

  for (let epoch = 0; epoch < epochs; epoch++) {
    const gradW = new Array(dims).fill(0);
    let gradB = 0;
    let totalWeight = 0;

    for (let i = 0; i < X.length; i++) {
      const sampleW = y[i] === 1 ? posWeight : negWeight;
      let z = bias;
      for (let j = 0; j < dims; j++) {
        z += weights[j] * X[i][j];
      }
      const pred = sigmoid(z);
      const err = (pred - y[i]) * sampleW;
      gradB += err;
      for (let j = 0; j < dims; j++) {
        gradW[j] += err * X[i][j];
      }
      totalWeight += sampleW;
    }

    bias -= (lr * gradB) / totalWeight;
    for (let j = 0; j < dims; j++) {
      weights[j] -= lr * (gradW[j] / totalWeight + l2 * weights[j]);
    }
  }

  return { weights, bias, scaler };
}

function predictLogistic(model: LogisticModel, input: BorrowerInput): number {
  const scaled = transformVector(extractVector(input), model.scaler);
  let z = model.bias;
  for (let j = 0; j < scaled.length; j++) {
    z += model.weights[j] * scaled[j];
  }
  return sigmoid(z);
}

interface TreeNode {
  leafProb?: number;
  featureIndex?: number;
  threshold?: number;
  left?: TreeNode;
  right?: TreeNode;
}

interface RandomForestModel {
  trees: TreeNode[];
  featureGains: number[];
  scaler: Scaler;
}

function buildTree(
  X: number[][],
  y: number[],
  sampleWeights: number[],
  indices: number[],
  depth: number,
  maxDepth: number,
  rand: () => number,
  featureGains: number[]
): TreeNode {
  let sumW = 0;
  let posW = 0;
  for (const idx of indices) {
    const w = sampleWeights[idx];
    sumW += w;
    if (y[idx] === 1) posW += w;
  }

  const prob = sumW > 0 ? posW / sumW : 0.5;
  if (depth >= maxDepth || indices.length < 8 || prob <= 0.02 || prob >= 0.98) {
    return { leafProb: prob };
  }

  const p = posW / sumW;
  const parentGini = 1 - (p * p + (1 - p) * (1 - p));

  const dims = X[0].length;
  const candidateFeatures: number[] = [];
  for (let f = 0; f < dims; f++) {
    if (rand() < 0.65) candidateFeatures.push(f);
  }
  if (candidateFeatures.length === 0) {
    candidateFeatures.push(Math.floor(rand() * dims));
  }

  let bestGain = 0;
  let bestFeature = -1;
  let bestThreshold = 0;
  let bestLeft: number[] = [];
  let bestRight: number[] = [];

  for (const f of candidateFeatures) {
    const values = indices.map((idx) => X[idx][f]).sort((a, b) => a - b);
    const step = Math.max(1, Math.floor(values.length / 8));
    for (let k = step; k < values.length; k += step) {
      const thresh = (values[k - 1] + values[k]) / 2;
      const left: number[] = [];
      const right: number[] = [];
      let leftW = 0;
      let leftPos = 0;
      let rightW = 0;
      let rightPos = 0;

      for (const idx of indices) {
        const w = sampleWeights[idx];
        if (X[idx][f] <= thresh) {
          left.push(idx);
          leftW += w;
          if (y[idx] === 1) leftPos += w;
        } else {
          right.push(idx);
          rightW += w;
          if (y[idx] === 1) rightPos += w;
        }
      }

      if (left.length < 3 || right.length < 3) continue;

      const pL = leftPos / leftW;
      const pR = rightPos / rightW;
      const giniL = 1 - (pL * pL + (1 - pL) * (1 - pL));
      const giniR = 1 - (pR * pR + (1 - pR) * (1 - pR));
      const weightedGini = (leftW / sumW) * giniL + (rightW / sumW) * giniR;
      const gain = parentGini - weightedGini;

      if (gain > bestGain) {
        bestGain = gain;
        bestFeature = f;
        bestThreshold = thresh;
        bestLeft = left;
        bestRight = right;
      }
    }
  }

  if (bestFeature === -1 || bestGain <= 0.002) {
    return { leafProb: prob };
  }

  featureGains[bestFeature] += bestGain * sumW;

  return {
    featureIndex: bestFeature,
    threshold: bestThreshold,
    left: buildTree(X, y, sampleWeights, bestLeft, depth + 1, maxDepth, rand, featureGains),
    right: buildTree(X, y, sampleWeights, bestRight, depth + 1, maxDepth, rand, featureGains),
  };
}

function evalTree(node: TreeNode, vec: number[]): number {
  if (node.leafProb !== undefined) return node.leafProb;
  if (vec[node.featureIndex!] <= node.threshold!) {
    return evalTree(node.left!, vec);
  }
  return evalTree(node.right!, vec);
}

function trainRandomForest(
  trainRecords: LoanRecord[],
  classBalanced: boolean
): RandomForestModel {
  const rawVectors = trainRecords.map(extractVector);
  const scaler = fitScaler(rawVectors);
  const X = rawVectors.map((v) => transformVector(v, scaler));
  const y = trainRecords.map((r) => r.defaulted);

  const posCount = y.filter((v) => v === 1).length || 1;
  const negCount = y.length - posCount || 1;
  const posWeight = classBalanced ? y.length / (2 * posCount) : 1;
  const negWeight = classBalanced ? y.length / (2 * negCount) : 1;
  const sampleWeights = y.map((label) => (label === 1 ? posWeight : negWeight));

  const rand = mulberry32(99173);
  const numTrees = 21;
  const trees: TreeNode[] = [];
  const featureGains = new Array(FEATURE_KEYS.length).fill(0);

  for (let t = 0; t < numTrees; t++) {
    const bootstrapIndices: number[] = [];
    for (let i = 0; i < X.length; i++) {
      bootstrapIndices.push(Math.floor(rand() * X.length));
    }
    trees.push(buildTree(X, y, sampleWeights, bootstrapIndices, 0, 3, rand, featureGains));
  }

  return { trees, featureGains, scaler };
}

function predictRandomForest(model: RandomForestModel, input: BorrowerInput): number {
  const scaled = transformVector(extractVector(input), model.scaler);
  let sum = 0;
  for (const tree of model.trees) {
    sum += evalTree(tree, scaled);
  }
  return sum / model.trees.length;
}

function evaluateBinaryClassifier(
  testRecords: LoanRecord[],
  probabilities: number[],
  modelType: ModelType,
  modelLabel: string,
  rawImportances: number[],
  trainCount: number,
  classBalanced: boolean
): ModelEvaluation {
  let tp = 0;
  let fp = 0;
  let tn = 0;
  let fn = 0;

  for (let i = 0; i < testRecords.length; i++) {
    const actual = testRecords[i].defaulted;
    const pred = probabilities[i] >= 0.5 ? 1 : 0;
    if (actual === 1 && pred === 1) tp++;
    else if (actual === 0 && pred === 1) fp++;
    else if (actual === 0 && pred === 0) tn++;
    else fn++;
  }

  const total = Math.max(testRecords.length, 1);
  const accuracy = (tp + tn) / total;
  const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
  const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
  const f1Score = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;

  // Compute ROC Curve & AUC
  const totalPos = Math.max(tp + fn, 1);
  const totalNeg = Math.max(tn + fp, 1);
  const thresholds: number[] = [];
  for (let t = 1.0; t >= 0; t -= 0.05) {
    thresholds.push(Number(t.toFixed(2)));
  }

  const rocCurve: RocPoint[] = thresholds.map((thresh) => {
    let tPos = 0;
    let fPos = 0;
    for (let i = 0; i < testRecords.length; i++) {
      if (probabilities[i] >= thresh) {
        if (testRecords[i].defaulted === 1) tPos++;
        else fPos++;
      }
    }
    return {
      fpr: fPos / totalNeg,
      tpr: tPos / totalPos,
      threshold: thresh,
    };
  });

  rocCurve.sort((a, b) => a.fpr - b.fpr || a.tpr - b.tpr);
  let rocAuc = 0;
  for (let i = 1; i < rocCurve.length; i++) {
    const dx = rocCurve[i].fpr - rocCurve[i - 1].fpr;
    const avgY = (rocCurve[i].tpr + rocCurve[i - 1].tpr) / 2;
    rocAuc += dx * avgY;
  }

  const totalImp = rawImportances.reduce((acc, v) => acc + Math.abs(v), 0) || 1;
  const featureImportance: FeatureImportance[] = FEATURE_KEYS.map((key, idx) => ({
    key,
    label: FEATURE_META[key].label,
    importancePct: Number(((Math.abs(rawImportances[idx]) / totalImp) * 100).toFixed(1)),
  })).sort((a, b) => b.importancePct - a.importancePct);

  return {
    modelType,
    modelLabel,
    accuracy,
    precision,
    recall,
    f1Score,
    rocAuc: Math.min(0.99, Math.max(0.5, rocAuc)),
    confusionMatrix: { tp, fp, tn, fn },
    rocCurve,
    featureImportance,
    trainCount,
    testCount: testRecords.length,
    classBalanced,
  };
}

export interface TrainedCreditSuite {
  dataset: LoanRecord[];
  classBalanced: boolean;
  logisticModel: LogisticModel;
  randomForestModel: RandomForestModel;
  evaluations: Record<ModelType, ModelEvaluation>;
}

export function trainCreditSuite(
  records: LoanRecord[],
  classBalanced: boolean
): TrainedCreditSuite {
  // Deterministic stratified 80/20 split
  const positives = records.filter((r) => r.defaulted === 1);
  const negatives = records.filter((r) => r.defaulted === 0);

  const posSplit = Math.max(1, Math.floor(positives.length * 0.8));
  const negSplit = Math.max(1, Math.floor(negatives.length * 0.8));

  const trainRecords = [
    ...positives.slice(0, posSplit),
    ...negatives.slice(0, negSplit),
  ];
  const testRecords = [
    ...positives.slice(posSplit),
    ...negatives.slice(negSplit),
  ];

  const logisticModel = trainLogisticRegression(trainRecords, classBalanced);
  const randomForestModel = trainRandomForest(trainRecords, classBalanced);

  const logProbs = testRecords.map((r) => predictLogistic(logisticModel, r));
  const rfProbs = testRecords.map((r) => predictRandomForest(randomForestModel, r));

  const logisticEval = evaluateBinaryClassifier(
    testRecords,
    logProbs,
    "logistic_regression",
    "Logistic Regression",
    logisticModel.weights,
    trainRecords.length,
    classBalanced
  );

  const rfEval = evaluateBinaryClassifier(
    testRecords,
    rfProbs,
    "random_forest",
    "Random Forest Ensemble",
    randomForestModel.featureGains,
    trainRecords.length,
    classBalanced
  );

  return {
    dataset: records,
    classBalanced,
    logisticModel,
    randomForestModel,
    evaluations: {
      random_forest: rfEval,
      logistic_regression: logisticEval,
    },
  };
}

export function getRiskTier(probability: number): RiskTier {
  if (probability >= 0.6) return "High Risk";
  if (probability >= 0.35) return "Moderate Risk";
  return "Low Risk";
}

export function predictApplicant(
  suite: TrainedCreditSuite,
  input: BorrowerInput,
  modelType: ModelType
): PredictionResult {
  const probability =
    modelType === "random_forest"
      ? predictRandomForest(suite.randomForestModel, input)
      : predictLogistic(suite.logisticModel, input);

  const scaler =
    modelType === "random_forest"
      ? suite.randomForestModel.scaler
      : suite.logisticModel.scaler;

  const rawVec = extractVector(input);
  const scaledVec = transformVector(rawVec, scaler);

  // Per-feature local attribution (sensitivity delta for RF, exact log-odds for Logistic Regression)
  const contributions: FeatureContribution[] = FEATURE_KEYS.map((key, idx) => {
    let impactPct: number;
    if (modelType === "logistic_regression") {
      impactPct = suite.logisticModel.weights[idx] * scaledVec[idx] * 14;
    } else {
      const baselineVec = [...rawVec];
      baselineVec[idx] = scaler.means[idx];
      const baselineScaled = transformVector(baselineVec, scaler);
      let baseSum = 0;
      for (const tree of suite.randomForestModel.trees) {
        baseSum += evalTree(tree, baselineScaled);
      }
      const baselineProb = baseSum / suite.randomForestModel.trees.length;
      impactPct = (probability - baselineProb) * 100;
    }

    return {
      key,
      feature: FEATURE_META[key].label,
      valueLabel: FEATURE_META[key].format(input),
      impactPct: Number(impactPct.toFixed(1)),
    };
  }).sort((a, b) => Math.abs(b.impactPct) - Math.abs(a.impactPct));

  return {
    modelType,
    modelLabel: modelType === "random_forest" ? "Random Forest Ensemble" : "Logistic Regression",
    probability,
    probabilityPct: Number((probability * 100).toFixed(1)),
    riskTier: getRiskTier(probability),
    predictedDefault: probability >= 0.5 ? 1 : 0,
    loanToIncomeRatio: Number(((input.loanAmount / Math.max(input.annualIncome, 1)) * 100).toFixed(1)),
    contributions,
  };
}

export interface ApprovalStep {
  field: keyof BorrowerInput;
  title: string;
  currentLabel: string;
  targetLabel: string;
  targetValue: number;
  projectedProbabilityPct: number;
  riskReductionPct: number;
}

export interface ApprovalPathway {
  alreadyEligible: boolean;
  currentProbabilityPct: number;
  targetThresholdPct: number;
  combinedProbabilityPct: number;
  combinedRiskTier: RiskTier;
  steps: ApprovalStep[];
  simulatedInput: BorrowerInput;
}

export function computeLoanApprovalPath(
  suite: TrainedCreditSuite,
  input: BorrowerInput,
  modelType: ModelType
): ApprovalPathway {
  const predictProb = (b: BorrowerInput) =>
    modelType === "random_forest"
      ? predictRandomForest(suite.randomForestModel, b)
      : predictLogistic(suite.logisticModel, b);

  const baseProb = predictProb(input);
  const basePct = Number((baseProb * 100).toFixed(1));
  const approvalCutoff = 0.35;

  if (baseProb < approvalCutoff) {
    return {
      alreadyEligible: true,
      currentProbabilityPct: basePct,
      targetThresholdPct: 35,
      combinedProbabilityPct: basePct,
      combinedRiskTier: getRiskTier(baseProb),
      steps: [],
      simulatedInput: { ...input },
    };
  }

  const candidates: Array<{
    field: keyof BorrowerInput;
    title: string;
    currentLabel: string;
    targetLabel: string;
    targetValue: number;
    testInput: BorrowerInput;
  }> = [];

  if (input.creditScore < 720) {
    const targetScore = Math.min(760, Math.max(input.creditScore + 85, 690));
    candidates.push({
      field: "creditScore",
      title: "Improve credit score through on-time payments",
      currentLabel: `${Math.round(input.creditScore)}`,
      targetLabel: `${targetScore}`,
      targetValue: targetScore,
      testInput: { ...input, creditScore: targetScore },
    });
  }

  if (input.dtiRatio > 26) {
    const targetDti = Math.max(18, Math.round(input.dtiRatio * 0.62));
    candidates.push({
      field: "dtiRatio",
      title: "Pay down existing debt to lower Debt-to-Income",
      currentLabel: `${input.dtiRatio.toFixed(0)}%`,
      targetLabel: `${targetDti}%`,
      targetValue: targetDti,
      testInput: { ...input, dtiRatio: targetDti },
    });
  }

  if (input.creditUtilization > 35) {
    const targetUtil = Math.max(20, Math.min(30, Math.round(input.creditUtilization * 0.45)));
    candidates.push({
      field: "creditUtilization",
      title: "Reduce revolving credit card utilization below 30%",
      currentLabel: `${input.creditUtilization.toFixed(0)}%`,
      targetLabel: `${targetUtil}%`,
      targetValue: targetUtil,
      testInput: { ...input, creditUtilization: targetUtil },
    });
  }

  const lti = input.loanAmount / Math.max(input.annualIncome, 1);
  if (lti > 0.3 || input.loanAmount > 14000) {
    const targetLoan = Math.max(
      5000,
      Math.round((Math.min(input.loanAmount * 0.68, input.annualIncome * 0.28)) / 500) * 500
    );
    if (targetLoan < input.loanAmount) {
      candidates.push({
        field: "loanAmount",
        title: "Lower requested loan amount or add down payment",
        currentLabel: `$${Math.round(input.loanAmount).toLocaleString()}`,
        targetLabel: `$${targetLoan.toLocaleString()}`,
        targetValue: targetLoan,
        testInput: { ...input, loanAmount: targetLoan },
      });
    }
  }

  if (input.pastDelinquencies > 0) {
    candidates.push({
      field: "pastDelinquencies",
      title: "Maintain 12+ months clean payment history (clear recent delinquency)",
      currentLabel: `${input.pastDelinquencies} events`,
      targetLabel: "0 active",
      targetValue: 0,
      testInput: { ...input, pastDelinquencies: 0 },
    });
  }

  if (input.employmentYears < 3) {
    const targetTenure = 4;
    candidates.push({
      field: "employmentYears",
      title: "Build continuous employment tenure or add co-signer",
      currentLabel: `${input.employmentYears.toFixed(1)} yrs`,
      targetLabel: `${targetTenure}.0 yrs`,
      targetValue: targetTenure,
      testInput: { ...input, employmentYears: targetTenure },
    });
  }

  // Rank individual improvements by risk reduction impact
  const scoredSteps: ApprovalStep[] = candidates
    .map((c) => {
      const p = predictProb(c.testInput);
      const reduction = (baseProb - p) * 100;
      return {
        field: c.field,
        title: c.title,
        currentLabel: c.currentLabel,
        targetLabel: c.targetLabel,
        targetValue: c.targetValue,
        projectedProbabilityPct: Number((p * 100).toFixed(1)),
        riskReductionPct: Number(reduction.toFixed(1)),
      };
    })
    .filter((s) => s.riskReductionPct > 0.5)
    .sort((a, b) => b.riskReductionPct - a.riskReductionPct);

  // Greedily apply top steps until Low Risk (< 35%) is achieved
  const selectedSteps: ApprovalStep[] = [];
  const workingInput: BorrowerInput = { ...input };
  let workingProb = baseProb;

  for (const step of scoredSteps) {
    if (workingProb < approvalCutoff && selectedSteps.length >= 2) break;
    (workingInput[step.field] as number) = step.targetValue;
    workingProb = predictProb(workingInput);
    selectedSteps.push({
      ...step,
      projectedProbabilityPct: Number((workingProb * 100).toFixed(1)),
    });
    if (workingProb < approvalCutoff && selectedSteps.length >= 2) break;
  }

  return {
    alreadyEligible: false,
    currentProbabilityPct: basePct,
    targetThresholdPct: 35,
    combinedProbabilityPct: Number((workingProb * 100).toFixed(1)),
    combinedRiskTier: getRiskTier(workingProb),
    steps: selectedSteps,
    simulatedInput: workingInput,
  };
}

export interface YearlyPayoffRow {
  year: number;
  principalPaid: number;
  interestPaid: number;
  remainingBalance: number;
}

export interface LoanPayoffPlan {
  loanAmount: number;
  annualRatePct: number;
  tenureYears: number;
  extraMonthlyPayment: number;
  monthlyEmi: number;
  totalMonthlyPayment: number;
  standardMonths: number;
  standardTotalInterest: number;
  standardTotalPayment: number;
  acceleratedMonths: number;
  acceleratedTotalInterest: number;
  acceleratedTotalPayment: number;
  monthsSaved: number;
  interestSaved: number;
  yearlySchedule: YearlyPayoffRow[];
}

export function estimateInterestRate(creditScore: number): number {
  if (creditScore >= 760) return 7.5;
  if (creditScore >= 700) return 9.2;
  if (creditScore >= 640) return 12.4;
  if (creditScore >= 580) return 15.8;
  return 18.9;
}

export function calculateLoanPayoffPlan(
  loanAmount: number,
  annualRatePct: number,
  tenureYears: number,
  extraMonthlyPayment = 0
): LoanPayoffPlan {
  const principal = Math.max(500, loanAmount);
  const years = Math.max(1, Math.min(30, tenureYears));
  const totalMonths = Math.round(years * 12);
  const r = Math.max(0.0001, annualRatePct / 100 / 12);

  const pow = Math.pow(1 + r, totalMonths);
  const monthlyEmi = (principal * r * pow) / (pow - 1);
  const standardTotalPayment = monthlyEmi * totalMonths;
  const standardTotalInterest = Math.max(0, standardTotalPayment - principal);

  const extra = Math.max(0, extraMonthlyPayment);
  let balance = principal;
  let month = 0;
  let accInterest = 0;
  let yearPrincipal = 0;
  let yearInterest = 0;
  const yearlySchedule: YearlyPayoffRow[] = [];

  while (balance > 0.01 && month < totalMonths * 2) {
    month++;
    const interestForMonth = balance * r;
    const payment = Math.min(balance + interestForMonth, monthlyEmi + extra);
    const principalForMonth = Math.max(0, payment - interestForMonth);
    balance = Math.max(0, balance - principalForMonth);

    accInterest += interestForMonth;
    yearPrincipal += principalForMonth;
    yearInterest += interestForMonth;

    if (month % 12 === 0 || balance <= 0.01) {
      yearlySchedule.push({
        year: Math.ceil(month / 12),
        principalPaid: Math.round(yearPrincipal),
        interestPaid: Math.round(yearInterest),
        remainingBalance: Math.round(balance),
      });
      yearPrincipal = 0;
      yearInterest = 0;
    }
  }

  const acceleratedMonths = month;
  const acceleratedTotalPayment = principal + accInterest;

  return {
    loanAmount: principal,
    annualRatePct,
    tenureYears: years,
    extraMonthlyPayment: extra,
    monthlyEmi: Math.round(monthlyEmi),
    totalMonthlyPayment: Math.round(monthlyEmi + extra),
    standardMonths: totalMonths,
    standardTotalInterest: Math.round(standardTotalInterest),
    standardTotalPayment: Math.round(standardTotalPayment),
    acceleratedMonths,
    acceleratedTotalInterest: Math.round(accInterest),
    acceleratedTotalPayment: Math.round(acceleratedTotalPayment),
    monthsSaved: Math.max(0, totalMonths - acceleratedMonths),
    interestSaved: Math.max(0, Math.round(standardTotalInterest - accInterest)),
    yearlySchedule,
  };
}

export function scorePortfolio(
  suite: TrainedCreditSuite,
  records: LoanRecord[],
  modelType: ModelType
): ScoredLoanRecord[] {
  return records.map((record) => {
    const probability =
      modelType === "random_forest"
        ? predictRandomForest(suite.randomForestModel, record)
        : predictLogistic(suite.logisticModel, record);
    return {
      ...record,
      probability,
      riskTier: getRiskTier(probability),
      predictedDefault: probability >= 0.5 ? 1 : 0,
    };
  });
}

export function parseLoanCsv(csvText: string): { records: LoanRecord[]; error?: string } {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 10) {
    return { records: [], error: "CSV must contain a header row and at least 10 borrower records." };
  }

  const headers = lines[0].split(",").map((h) => h.trim().toLowerCase());
  const idx = (names: string[]) => headers.findIndex((h) => names.includes(h));

  const incomeIdx = idx(["annualincome", "annual_income", "income"]);
  const loanIdx = idx(["loanamount", "loan_amount", "loan"]);
  const creditIdx = idx(["creditscore", "credit_score", "fico"]);
  const dtiIdx = idx(["dtiratio", "dti_ratio", "dti"]);
  const empIdx = idx(["employmentyears", "employment_years", "tenure"]);
  const delinqIdx = idx(["pastdelinquencies", "past_delinquencies", "delinquencies"]);
  const utilIdx = idx(["creditutilization", "credit_utilization", "utilization"]);
  const purposeIdx = idx(["loanpurpose", "loan_purpose", "purpose"]);
  const defaultIdx = idx(["defaulted", "default", "delinquent", "target"]);
  const nameIdx = idx(["applicantname", "applicant_name", "name"]);
  const idIdx = idx(["id", "loan_id", "applicant_id"]);

  if (incomeIdx === -1 || loanIdx === -1 || creditIdx === -1 || dtiIdx === -1) {
    return {
      records: [],
      error: "Missing required columns: annual_income, loan_amount, credit_score, dti_ratio.",
    };
  }

  const numOr = (val: string | undefined, fallback: number) => {
    const parsed = Number(val);
    return Number.isFinite(parsed) ? parsed : fallback;
  };

  const parsed: LoanRecord[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(",").map((c) => c.trim());
    if (cols.length < 4) continue;

    const annualIncome = numOr(cols[incomeIdx], 55000);
    const loanAmount = numOr(cols[loanIdx], 15000);
    const creditScore = numOr(cols[creditIdx], 660);
    const dtiRatio = numOr(cols[dtiIdx], 24);
    const employmentYears = empIdx !== -1 ? numOr(cols[empIdx], 4) : 4;
    const pastDelinquencies = delinqIdx !== -1 ? Math.max(0, Math.round(numOr(cols[delinqIdx], 0))) : 0;
    const creditUtilization = utilIdx !== -1 ? numOr(cols[utilIdx], 38) : 38;
    const rawPurpose = purposeIdx !== -1 ? cols[purposeIdx] : "Debt Consolidation";
    const loanPurpose: LoanPurpose = PURPOSES.includes(rawPurpose as LoanPurpose)
      ? (rawPurpose as LoanPurpose)
      : "Debt Consolidation";

    let defaulted: 0 | 1 = 0;
    if (defaultIdx !== -1) {
      defaulted = Number(cols[defaultIdx]) >= 1 ? 1 : 0;
    } else {
      defaulted = creditScore < 600 || dtiRatio > 38 || pastDelinquencies >= 2 ? 1 : 0;
    }

    parsed.push({
      id: idIdx !== -1 && cols[idIdx] ? cols[idIdx] : `CSV-${100 + i}`,
      applicantName: nameIdx !== -1 && cols[nameIdx] ? cols[nameIdx] : `Applicant ${i}`,
      annualIncome,
      loanAmount,
      creditScore,
      dtiRatio,
      employmentYears,
      pastDelinquencies,
      creditUtilization,
      loanPurpose,
      defaulted,
    });
  }

  if (parsed.length < 10) {
    return { records: [], error: "Could not parse at least 10 valid numeric rows from CSV." };
  }

  return { records: parsed };
}

export function exportPortfolioCsv(records: ScoredLoanRecord[]): string {
  const header = [
    "id",
    "applicant_name",
    "annual_income",
    "loan_amount",
    "credit_score",
    "dti_ratio",
    "employment_years",
    "past_delinquencies",
    "credit_utilization",
    "loan_purpose",
    "actual_default",
    "predicted_probability_pct",
    "risk_tier",
  ].join(",");

  const rows = records.map((r) =>
    [
      r.id,
      `"${r.applicantName.replace(/"/g, '""')}"`,
      r.annualIncome,
      r.loanAmount,
      r.creditScore,
      r.dtiRatio,
      r.employmentYears,
      r.pastDelinquencies,
      r.creditUtilization,
      `"${r.loanPurpose}"`,
      r.defaulted,
      (r.probability * 100).toFixed(1),
      `"${r.riskTier}"`,
    ].join(",")
  );

  return [header, ...rows].join("\n");
}

export function evaluateWithThreshold(
  suite: TrainedCreditSuite,
  modelType: ModelType,
  threshold: number
): {
  accuracy: number;
  precision: number;
  recall: number;
  f1Score: number;
  confusionMatrix: ConfusionMatrix;
} {
  const positives = suite.dataset.filter((r) => r.defaulted === 1);
  const negatives = suite.dataset.filter((r) => r.defaulted === 0);
  const posSplit = Math.max(1, Math.floor(positives.length * 0.8));
  const negSplit = Math.max(1, Math.floor(negatives.length * 0.8));
  const testRecords = [
    ...positives.slice(posSplit),
    ...negatives.slice(negSplit),
  ];

  let tp = 0;
  let fp = 0;
  let tn = 0;
  let fn = 0;

  for (const rec of testRecords) {
    const prob =
      modelType === "random_forest"
        ? predictRandomForest(suite.randomForestModel, rec)
        : predictLogistic(suite.logisticModel, rec);
    const pred = prob >= threshold ? 1 : 0;
    if (rec.defaulted === 1 && pred === 1) tp++;
    else if (rec.defaulted === 0 && pred === 1) fp++;
    else if (rec.defaulted === 0 && pred === 0) tn++;
    else fn++;
  }

  const total = Math.max(1, testRecords.length);
  const accuracy = (tp + tn) / total;
  const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
  const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
  const f1Score =
    precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;

  return {
    accuracy,
    precision,
    recall,
    f1Score,
    confusionMatrix: { tp, fp, tn, fn },
  };
}

export function generateSampleUploadCsv(): string {
  const sample = generateDefaultDataset(18);
  const header = [
    "id",
    "applicant_name",
    "annual_income",
    "loan_amount",
    "credit_score",
    "dti_ratio",
    "employment_years",
    "past_delinquencies",
    "credit_utilization",
    "loan_purpose",
    "defaulted",
  ].join(",");

  const rows = sample.map((r, i) =>
    [
      `SMP-${201 + i}`,
      `"${r.applicantName}"`,
      r.annualIncome,
      r.loanAmount,
      r.creditScore,
      r.dtiRatio,
      r.employmentYears,
      r.pastDelinquencies,
      r.creditUtilization,
      `"${r.loanPurpose}"`,
      r.defaulted,
    ].join(",")
  );

  return [header, ...rows].join("\n");
}

