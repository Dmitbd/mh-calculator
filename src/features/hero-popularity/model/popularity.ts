export const modeLabels = {
  campaign: "Кампания",
  zone: "Зоны",
  chronicles: "Хроники",
  legacy: "Наследие",
  guardians: "Хранители",
  other: "Прочие бои",
} as const;

export const campaignStageLimit = 60;
export type ReportMode = keyof typeof modeLabels;
export type ModeFilter = "campaign" | "other";
export type RankingKind = "heroes" | "teams" | "cores";
export type RankingSort = "reports" | "stages";

export type Report = {
  mode: ReportMode;
  chapter: number | null;
  level: number;
  track: string | null;
  count: number;
  heroes: string[];
};

export type StageRange = { from: number | null; to: number | null };
export const allStages: StageRange = { from: null, to: null };
type RangeResult =
  | { ok: true; range: StageRange }
  | { ok: false; error: "invalid" | "reversed" };

export type RankingRow = {
  key: string;
  heroes: string[];
  reports: number;
  stages: number;
};

export type BreakdownRow = {
  key: string;
  label: string;
  chapter: number | null;
  total: number;
  hits: number;
};

function parseBoundary(input: string, lastLevel: number): number | null {
  const clean = input.trim();
  if (!clean) return null;
  const match = /^(\d{1,3})(?:\s*[-–—]\s*(\d{1,2}))?$/.exec(clean);
  if (!match) return NaN;

  const chapter = Number(match[1]);
  const level = Number(match[2] ?? lastLevel);
  if (chapter < 1 || level < 1 || level > campaignStageLimit) return NaN;
  return chapter * 100 + level;
}

export function parseRange(from: string, to: string): RangeResult {
  const start = parseBoundary(from, 1);
  const end = parseBoundary(to, campaignStageLimit);
  if (Number.isNaN(start) || Number.isNaN(end)) {
    return { ok: false, error: "invalid" };
  }
  if (start !== null && end !== null && start > end) {
    return { ok: false, error: "reversed" };
  }
  return { ok: true, range: { from: start, to: end } };
}

function stageNumber(report: Report): number {
  return (report.chapter ?? 0) * 100 + report.level;
}

export function filterReports(
  reports: readonly Report[],
  mode: ModeFilter,
  range: StageRange,
): Report[] {
  if (mode === "other") return reports.filter((report) => report.mode !== "campaign");
  return reports.filter((report) => {
    const stage = stageNumber(report);
    return report.mode === "campaign" &&
      (range.from === null || stage >= range.from) &&
      (range.to === null || stage <= range.to);
  });
}

function getCombinations(heroes: string[], kind: RankingKind): string[][] {
  if (kind === "heroes") return heroes.map((id) => [id]);
  if (kind === "teams") return [heroes];

  const combinations: string[][] = [];
  for (let first = 0; first < heroes.length - 2; first += 1) {
    for (let second = first + 1; second < heroes.length - 1; second += 1) {
      for (let third = second + 1; third < heroes.length; third += 1) {
        combinations.push([heroes[first], heroes[second], heroes[third]]);
      }
    }
  }
  return combinations;
}

export function getRanking(
  reports: readonly Report[],
  kind: RankingKind,
  sort: RankingSort,
): { rows: RankingRow[]; totalReports: number; totalStages: number; totalHeroes: number } {
  const entries = new Map<string, { heroes: string[]; reports: number; stages: Set<string> }>();
  const heroesUsed = new Set<string>();
  const stages = new Set<string>();
  let totalReports = 0;

  for (const report of reports) {
    const stage = [report.mode, report.track, report.chapter, report.level].join("/");
    stages.add(stage);
    totalReports += report.count;
    report.heroes.forEach((hero) => heroesUsed.add(hero));

    for (const members of getCombinations(report.heroes, kind)) {
      const key = members.join(",");
      let entry = entries.get(key);
      if (!entry) {
        entry = { heroes: members, reports: 0, stages: new Set() };
        entries.set(key, entry);
      }
      entry.reports += report.count;
      entry.stages.add(stage);
    }
  }

  const rows = Array.from(entries, ([key, entry]) => ({
    key,
    heroes: entry.heroes,
    reports: entry.reports,
    stages: entry.stages.size,
  })).sort((a, b) => {
    const countDifference = b.reports - a.reports;
    const stageDifference = b.stages - a.stages;
    const difference = sort === "reports"
      ? countDifference || stageDifference
      : stageDifference || countDifference;
    return difference || a.key.localeCompare(b.key);
  });

  return { rows, totalReports, totalStages: stages.size, totalHeroes: heroesUsed.size };
}

export function getBreakdown(
  reports: readonly Report[],
  heroes: readonly string[],
  mode: ModeFilter,
  selectedChapter: number | null,
): BreakdownRow[] {
  const chapters = new Set(reports.map((report) => report.chapter));
  const byChapter = mode === "campaign" && selectedChapter === null && chapters.size > 1;
  const groups = new Map<string, BreakdownRow>();

  for (const report of reports) {
    if (selectedChapter !== null && report.chapter !== selectedChapter) continue;
    const key = mode === "other"
      ? report.mode
      : String(byChapter ? report.chapter : stageNumber(report));
    let group = groups.get(key);
    if (!group) {
      const label = mode === "other"
        ? modeLabels[report.mode]
        : byChapter ? `Глава ${report.chapter}` : `${report.chapter}–${report.level}`;
      group = { key, label, chapter: byChapter ? report.chapter : null, total: 0, hits: 0 };
      groups.set(key, group);
    }
    group.total += report.count;
    if (heroes.every((hero) => report.heroes.includes(hero))) group.hits += report.count;
  }

  return [...groups.values()].sort((a, b) => {
    if (mode === "other") return b.total - a.total || a.label.localeCompare(b.label, "ru");
    return byChapter ? Number(b.key) - Number(a.key) : Number(a.key) - Number(b.key);
  });
}
