// ===========================================================================
// Blood report analysis — the clinic's interpretation rules.
//
// For every marker outside its range, the analysis says what the range is,
// what the client's value is, whether it's high or low, and the likely causes
// (and, for vitamin D / B12, the clinic's standard supplement advice).
//
// Ranges come from lib/bloodMarkers.ts, the same ranges used for the
// Low/Normal/High badges in PMS and on the client portal.
// Causes/advice come from the clinic's written analysis logic (2026-12-08).
// To add or change a cause, edit ANALYSIS_RULES; markers without a rule still
// get flagged, just with no causes listed.
// ===========================================================================

import { BLOOD_MARKERS, BloodMarkerKey, getMarkerRange, MarkerProfile } from './bloodMarkers';

type Direction = 'low' | 'high';

interface DirectionRule {
  causes?: string[];
  /** Stated as-is, instead of a causes list (e.g. "Major sign of insulin resistance"). */
  meaning?: string;
  advice?: string;
}

type MarkerRule = Partial<Record<Direction, DirectionRule>>;

const HB_CAUSES = [
  'liver dysfunction', 'protein deficiency', 'inflammation', 'iron deficiency', 'copper deficiency',
  'selenium deficiency', 'vitamin E deficiency', 'magnesium deficiency', 'B12 deficiency',
  'folate deficiency', 'B6 deficiency', 'vitamin A deficiency',
];
const RBC_INDEX_CAUSES = [
  'iron deficiency', 'copper deficiency', 'zinc deficiency', 'vitamin A deficiency',
  'vitamin C deficiency', 'B6 deficiency',
];

// Listed in the order the analysis reads (the clinic's order); findings follow it.
export const ANALYSIS_RULES: Partial<Record<BloodMarkerKey, MarkerRule>> = {
  homocysteine: { high: { causes: ['oxidative stress', 'renal dysfunction', 'methylation dysfunction', 'B12, B6 and folate deficiency'] } },
  insulin_fasting: { high: { meaning: 'Major sign of insulin resistance' } },
  hemoglobin: { low: { causes: ['liver dysfunction', 'hypothyroidism', ...HB_CAUSES.slice(1)] } },
  hematocrit: { low: { causes: HB_CAUSES } },
  mcv: { low: { causes: RBC_INDEX_CAUSES } },
  mch: { low: { causes: RBC_INDEX_CAUSES } },
  mchc: { low: { causes: RBC_INDEX_CAUSES } },
  lymphocytes: { high: { causes: ['hypoadrenalism', 'viral infections'] } },
  hba1c: { high: { causes: ['insulin resistance', 'hyperadrenal function'] } },
  creatinine: { low: { causes: ['decreased muscle mass', 'poor dietary protein intake'] } },
  // BUN is stored in `urea` (bun is an extraction alias of urea).
  urea: { high: { causes: ['high protein intake', 'dehydration', 'mild fatty liver', 'catabolic stress'] } },
  calcium: { low: { causes: ['magnesium deficiency', 'vitamin D deficiency', 'poor protein intake'] } },
  globulin: { high: { causes: ['inflammation', 'hyperlipidemia', 'iron deficiency', 'increased estrogen'] } },
  potassium: { high: { causes: ['hyperglycemia', 'hypoaldosteronism'] } },
  bilirubin: { low: { causes: ['oxidative stress', 'zinc deficiency'] } },
  sgpt: { high: { causes: ['mild liver dysfunction'] } },
  phosphorus: { high: { causes: ['vitamin D deficiency', 'excess processed food intake'] } },
  hdl: { low: { causes: ['low dietary fat intake', 'insulin resistance'] } },
  hs_crp: { high: { causes: ['inflammation', 'anemia'] } },
  tsh: { high: { causes: ['stress', 'low production of T3 and T4'] } },
  iron: { low: { causes: ['micronutrient deficiencies', 'poor intake', 'poor absorption', 'anemia'] } },
  iron_saturation: { low: { causes: ['iron deficiency', 'anemia', 'chronic infection'] } },
  vitamin_d: { low: { advice: 'Take Vitamin D 60,000 IU once a week for 1 month, then once a month.' } },
  vitamin_b12: { low: { advice: 'Take Vitamin B12 1500 mcg for 2 months.' } },
  insulin_post_prandial: { high: { meaning: 'Major sign of insulin resistance' } },
};

// Reported together as one finding when two or more of them are low.
const RBC_INDICES: BloodMarkerKey[] = ['mcv', 'mch', 'mchc'];

export interface BloodFinding {
  keys: BloodMarkerKey[];
  label: string;
  value: string;
  unit: string;
  range: string;
  status: Direction;
  causes: string[];
  meaning?: string;
  advice?: string;
}

export interface BloodAnalysis {
  findings: BloodFinding[];
  /** Markers with a value that are inside their range. */
  inRange: number;
  /** Markers with a value but no range for this client (not judged). */
  unjudged: number;
}

const fmt = (n: number) => String(Math.round(n * 100) / 100);

export function rangeText(low: number | null, high: number | null, unit: string): string {
  const u = unit ? ` ${unit}` : '';
  if (low !== null && high !== null) return `${fmt(low)}–${fmt(high)}${u}`;
  if (high !== null) return `${fmt(high)}${u} or below`;
  if (low !== null) return `${fmt(low)}${u} or above`;
  return '';
}

export function analyzeBloodValues(
  values: Partial<Record<string, unknown>> | null | undefined,
  profile: MarkerProfile = {},
): BloodAnalysis {
  const findings: BloodFinding[] = [];
  let inRange = 0;
  let unjudged = 0;
  if (!values) return { findings, inRange, unjudged };

  // The clinic's order first, then any other flagged marker in bloodMarkers.ts order.
  const ruleOrder = Object.keys(ANALYSIS_RULES) as BloodMarkerKey[];
  const rank = (k: BloodMarkerKey) => { const i = ruleOrder.indexOf(k); return i < 0 ? ruleOrder.length : i; };
  const ordered = BLOOD_MARKERS.map((d, i) => ({ d, i })).sort((a, b) => rank(a.d.key) - rank(b.d.key) || a.i - b.i).map(({ d }) => d);

  ordered.forEach((def) => {
    const raw = values[def.key];
    if (raw === null || raw === undefined || raw === '') return;
    const value = Number(raw);
    if (Number.isNaN(value)) return;
    const { low, high } = getMarkerRange(def, profile);
    if (low === null && high === null) { unjudged++; return; }
    const status: Direction | null = low !== null && value < low ? 'low' : high !== null && value > high ? 'high' : null;
    if (!status) { inRange++; return; }
    const rule = ANALYSIS_RULES[def.key]?.[status];
    findings.push({
      keys: [def.key],
      label: def.label,
      value: fmt(value),
      unit: def.unit,
      range: rangeText(low, high, def.unit),
      status,
      causes: rule?.causes ?? [],
      meaning: rule?.meaning,
      advice: rule?.advice,
    });
  });

  // MCV / MCH / MCHC low together → one finding, as the clinic writes it.
  const lowIndices = findings.filter((f) => f.status === 'low' && RBC_INDICES.includes(f.keys[0]));
  if (lowIndices.length >= 2) {
    const first = findings.indexOf(lowIndices[0]);
    const merged: BloodFinding = {
      keys: lowIndices.map((f) => f.keys[0]),
      label: lowIndices.map((f) => f.label).join(', '),
      value: lowIndices.map((f) => `${f.label} ${f.value}`).join(', '),
      unit: '',
      range: lowIndices.map((f) => `${f.label} ${f.range}`).join(', '),
      status: 'low',
      causes: RBC_INDEX_CAUSES,
    };
    const rest = findings.filter((f) => !lowIndices.includes(f));
    rest.splice(first, 0, merged);
    return { findings: rest, inRange, unjudged };
  }
  return { findings, inRange, unjudged };
}

/** One line in the clinic's style: range, value, high/low, causes, advice. */
export function findingSentence(f: BloodFinding): string {
  const plural = f.keys.length > 1;
  const valuePart = plural
    ? `${f.label} are ${f.status} (${f.value}; ranges: ${f.range}).`
    : `${f.label} range is ${f.range}, it's ${f.value}${f.unit ? ` ${f.unit}` : ''}: ${f.status}.`;
  const why = f.meaning
    ? ` ${f.meaning}.`
    : f.causes.length
      ? ` Possible causes: ${f.causes.join(', ')}.`
      : '';
  const advice = f.advice ? ` ${f.advice}` : '';
  return `${valuePart}${why}${advice}`;
}

/** Plain-text analysis, e.g. for the AI diet plan prompt. */
export function bloodAnalysisText(analysis: BloodAnalysis, reportDate?: string | null): string {
  const head = `Latest blood report analysis${reportDate ? ` (report dated ${reportDate})` : ''}:`;
  if (analysis.findings.length === 0) return `${head}\nAll recorded markers are within range.`;
  return [head, ...analysis.findings.map((f) => `- ${findingSentence(f)}`)].join('\n');
}

export function ageFromDob(dob?: string | null): number | null {
  if (!dob) return null;
  const d = new Date(dob);
  if (Number.isNaN(d.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - d.getFullYear();
  if (now.getMonth() < d.getMonth() || (now.getMonth() === d.getMonth() && now.getDate() < d.getDate())) age--;
  return age;
}

/** Sex/age for range lookup from a `clients` row (DOB first, then the stored age). */
export function clientMarkerProfile(client?: { gender?: string | null; date_of_birth?: string | null; age?: number | null } | null): MarkerProfile {
  return { sex: client?.gender ?? null, age: ageFromDob(client?.date_of_birth) ?? client?.age ?? null };
}
