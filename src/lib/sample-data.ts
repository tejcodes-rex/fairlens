// ============================================================================
// FairLens Sample Datasets
// Sample datasets with built-in biases for demonstration purposes.
// ============================================================================

// ---------------------------------------------------------------------------
// Seeded pseudo-random number generator (Mulberry32) for reproducibility
// ---------------------------------------------------------------------------

function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(rng: () => number, arr: T[]): T {
  return arr[Math.floor(rng() * arr.length)];
}

function weightedPick<T>(
  rng: () => number,
  items: T[],
  weights: number[]
): T {
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rng() * total;
  for (let i = 0; i < items.length; i++) {
    r -= weights[i];
    if (r <= 0) return items[i];
  }
  return items[items.length - 1];
}

function randInt(rng: () => number, min: number, max: number): number {
  return Math.floor(rng() * (max - min + 1)) + min;
}

// ---------------------------------------------------------------------------
// First names pool
// ---------------------------------------------------------------------------

const FIRST_NAMES = [
  "James", "Mary", "John", "Patricia", "Robert", "Jennifer", "Michael",
  "Linda", "David", "Elizabeth", "William", "Barbara", "Richard", "Susan",
  "Joseph", "Jessica", "Thomas", "Sarah", "Charles", "Karen", "Daniel",
  "Lisa", "Matthew", "Nancy", "Anthony", "Betty", "Mark", "Margaret",
  "Alejandro", "Maria", "Wei", "Mei", "Raj", "Priya", "Omar", "Fatima",
  "Jamal", "Aaliyah", "Carlos", "Sofia", "Hiroshi", "Yuki", "Andre",
  "Keisha", "Luis", "Carmen", "Tariq", "Amara", "Sanjay", "Anita",
];

const LAST_NAMES = [
  "Smith", "Johnson", "Williams", "Brown", "Jones", "Garcia", "Miller",
  "Davis", "Rodriguez", "Martinez", "Chen", "Wang", "Kim", "Patel",
  "Nguyen", "Ali", "Lopez", "Wilson", "Anderson", "Thomas", "Taylor",
  "Moore", "Jackson", "Martin", "Lee", "Thompson", "White", "Harris",
  "Robinson", "Clark",
];

// ============================================================================
// 1. HIRING DATASET
// ============================================================================

export interface HiringRow {
  name: string;
  gender: string;
  age_group: string;
  ethnicity: string;
  education: string;
  years_experience: string;
  interview_score: string;
  hired: string;
}

function generateHiringData(): HiringRow[] {
  const rng = mulberry32(42);
  const rows: HiringRow[] = [];

  const genders = ["Male", "Female", "Non-binary"];
  const genderWeights = [45, 45, 10]; // distribution
  const ageGroups = ["18-25", "26-35", "36-45", "46+"];
  const ageWeights = [20, 35, 25, 20];
  const ethnicities = ["White", "Black", "Hispanic", "Asian"];
  const ethnicityWeights = [40, 20, 25, 15];
  const educations = ["High School", "Bachelor", "Master", "PhD"];
  const educationWeights = [15, 40, 30, 15];

  // Hiring bias rates by group
  const genderHireRate: Record<string, number> = {
    Male: 0.65,
    Female: 0.4,
    "Non-binary": 0.3,
  };
  const ageHireModifier: Record<string, number> = {
    "18-25": -0.05,
    "26-35": 0.05,
    "36-45": 0.0,
    "46+": -0.25,
  };

  for (let i = 0; i < 200; i++) {
    const gender = weightedPick(rng, genders, genderWeights);
    const ageGroup = weightedPick(rng, ageGroups, ageWeights);
    const ethnicity = weightedPick(rng, ethnicities, ethnicityWeights);
    const education = weightedPick(rng, educations, educationWeights);
    const yearsExp = randInt(rng, 0, 20);
    const interviewScore = randInt(rng, 1, 10);

    const firstName = pick(rng, FIRST_NAMES);
    const lastName = pick(rng, LAST_NAMES);

    // Base hire probability from gender bias
    let hireProb = genderHireRate[gender];
    // Age modifier
    hireProb += ageHireModifier[ageGroup];
    // Slight boost for higher education
    if (education === "Master") hireProb += 0.05;
    if (education === "PhD") hireProb += 0.08;
    // Slight boost for experience
    hireProb += yearsExp * 0.005;
    // Slight boost for interview score
    hireProb += (interviewScore - 5) * 0.02;

    hireProb = Math.max(0.05, Math.min(0.95, hireProb));
    const hired = rng() < hireProb ? "Yes" : "No";

    rows.push({
      name: `${firstName} ${lastName}`,
      gender,
      age_group: ageGroup,
      ethnicity,
      education,
      years_experience: String(yearsExp),
      interview_score: String(interviewScore),
      hired,
    });
  }

  return rows;
}

// ============================================================================
// 2. LOAN APPROVAL DATASET
// ============================================================================

export interface LoanRow {
  applicant_id: string;
  race: string;
  gender: string;
  income_bracket: string;
  credit_score_range: string;
  loan_amount: string;
  approved: string;
}

function generateLoanData(): LoanRow[] {
  const rng = mulberry32(123);
  const rows: LoanRow[] = [];

  const races = ["White", "Black", "Hispanic", "Asian"];
  const raceWeights = [40, 20, 25, 15];
  const genders = ["Male", "Female"];
  const genderWeights = [50, 50];
  const incomeBrackets = ["Low", "Medium", "High"];
  const incomeWeights = [30, 45, 25];
  const creditRanges = ["Poor", "Fair", "Good", "Excellent"];
  const creditWeights = [15, 30, 35, 20];

  // Racial bias in approval rates
  const raceApprovalRate: Record<string, number> = {
    White: 0.72,
    Black: 0.45,
    Hispanic: 0.5,
    Asian: 0.65,
  };

  for (let i = 0; i < 200; i++) {
    const race = weightedPick(rng, races, raceWeights);
    const gender = weightedPick(rng, genders, genderWeights);
    const income = weightedPick(rng, incomeBrackets, incomeWeights);
    const credit = weightedPick(rng, creditRanges, creditWeights);
    const loanAmount = randInt(rng, 5, 500) * 1000; // $5k - $500k

    let approvalProb = raceApprovalRate[race];

    // Income modifier
    if (income === "High") approvalProb += 0.1;
    if (income === "Low") approvalProb -= 0.1;

    // Credit modifier
    if (credit === "Excellent") approvalProb += 0.12;
    if (credit === "Good") approvalProb += 0.05;
    if (credit === "Poor") approvalProb -= 0.15;

    // Larger loans slightly harder to approve
    approvalProb -= (loanAmount / 500000) * 0.05;

    approvalProb = Math.max(0.05, Math.min(0.95, approvalProb));
    const approved = rng() < approvalProb ? "Yes" : "No";

    rows.push({
      applicant_id: `APP-${String(i + 1).padStart(4, "0")}`,
      race,
      gender,
      income_bracket: income,
      credit_score_range: credit,
      loan_amount: String(loanAmount),
      approved,
    });
  }

  return rows;
}

// ============================================================================
// 3. HEALTHCARE PRIORITY DATASET
// ============================================================================

export interface HealthcareRow {
  patient_id: string;
  age_group: string;
  gender: string;
  insurance_type: string;
  condition_severity: string;
  zip_code_income: string;
  priority_score: string;
  received_care: string;
}

function generateHealthcareData(): HealthcareRow[] {
  const rng = mulberry32(777);
  const rows: HealthcareRow[] = [];

  const ageGroups = ["18-30", "31-45", "46-60", "61+"];
  const ageWeights = [20, 30, 30, 20];
  const genders = ["Male", "Female"];
  const genderWeights = [48, 52];
  const insuranceTypes = ["Private", "Public", "None"];
  const insuranceWeights = [40, 40, 20];
  const severities = ["Low", "Medium", "High", "Critical"];
  const severityWeights = [20, 35, 30, 15];
  const zipIncomes = ["Low", "Medium", "High"];
  const zipWeights = [30, 45, 25];

  // Insurance bias
  const insuranceCareRate: Record<string, number> = {
    Private: 0.85,
    Public: 0.6,
    None: 0.35,
  };

  for (let i = 0; i < 200; i++) {
    const ageGroup = weightedPick(rng, ageGroups, ageWeights);
    const gender = weightedPick(rng, genders, genderWeights);
    const insurance = weightedPick(rng, insuranceTypes, insuranceWeights);
    const severity = weightedPick(rng, severities, severityWeights);
    const zipIncome = weightedPick(rng, zipIncomes, zipWeights);
    const priorityScore = randInt(rng, 1, 10);

    let careProb = insuranceCareRate[insurance];

    // Severity should increase care likelihood (but bias means it doesn't
    // fully compensate for lack of insurance)
    if (severity === "Critical") careProb += 0.15;
    if (severity === "High") careProb += 0.08;
    if (severity === "Low") careProb -= 0.05;

    // Zip code income modifier (structural bias)
    if (zipIncome === "High") careProb += 0.05;
    if (zipIncome === "Low") careProb -= 0.08;

    // Priority score has modest effect
    careProb += (priorityScore - 5) * 0.02;

    careProb = Math.max(0.05, Math.min(0.95, careProb));
    const receivedCare = rng() < careProb ? "Yes" : "No";

    rows.push({
      patient_id: `PT-${String(i + 1).padStart(4, "0")}`,
      age_group: ageGroup,
      gender,
      insurance_type: insurance,
      condition_severity: severity,
      zip_code_income: zipIncome,
      priority_score: String(priorityScore),
      received_care: receivedCare,
    });
  }

  return rows;
}

// ---------------------------------------------------------------------------
// Convert an array of objects to a CSV string
// ---------------------------------------------------------------------------

function toCSV(rows: Record<string, string>[]): string {
  if (rows.length === 0) return "";
  const headers = Object.keys(rows[0]);
  const lines = [headers.join(",")];
  for (const row of rows) {
    lines.push(headers.map((h) => row[h]).join(","));
  }
  return lines.join("\n");
}

// ---------------------------------------------------------------------------
// Cached singletons (generated once, reused)
// ---------------------------------------------------------------------------

let _hiringData: HiringRow[] | null = null;
let _loanData: LoanRow[] | null = null;
let _healthcareData: HealthcareRow[] | null = null;

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/** Hiring dataset — 200 rows with gender & age bias. */
export function getHiringData(): HiringRow[] {
  if (!_hiringData) _hiringData = generateHiringData();
  return _hiringData;
}

export function getHiringCSV(): string {
  return toCSV(getHiringData() as unknown as Record<string, string>[]);
}

/** Loan approval dataset — 200 rows with racial bias. */
export function getLoanData(): LoanRow[] {
  if (!_loanData) _loanData = generateLoanData();
  return _loanData;
}

export function getLoanCSV(): string {
  return toCSV(getLoanData() as unknown as Record<string, string>[]);
}

/** Healthcare priority dataset — 200 rows with insurance-type bias. */
export function getHealthcareData(): HealthcareRow[] {
  if (!_healthcareData) _healthcareData = generateHealthcareData();
  return _healthcareData;
}

export function getHealthcareCSV(): string {
  return toCSV(getHealthcareData() as unknown as Record<string, string>[]);
}

/** All sample datasets, keyed by name. */
export const SAMPLE_DATASETS = {
  hiring: {
    name: "Hiring Decisions",
    description:
      "200 job applicants with demographic data and hiring outcomes. Contains gender and age bias.",
    protectedAttribute: "gender",
    targetColumn: "hired",
    getData: getHiringData,
    getCSV: getHiringCSV,
  },
  loan: {
    name: "Loan Approvals",
    description:
      "200 loan applications with demographic data and approval outcomes. Contains racial bias.",
    protectedAttribute: "race",
    targetColumn: "approved",
    getData: getLoanData,
    getCSV: getLoanCSV,
  },
  healthcare: {
    name: "Healthcare Priority",
    description:
      "200 patient records with insurance and care outcomes. Contains insurance-type bias.",
    protectedAttribute: "insurance_type",
    targetColumn: "received_care",
    getData: getHealthcareData,
    getCSV: getHealthcareCSV,
  },
} as const;
