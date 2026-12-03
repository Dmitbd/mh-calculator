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

type ModeBreakdownRow = {
  key: string;
  label: string;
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
): { rows: RankingRow[]; totalReports: number } {
  const entries = new Map<string, { heroes: string[]; reports: number; stages: Set<string> }>();
  let totalReports = 0;

  for (const report of reports) {
    const stage = report.mode === "campaign"
      ? `campaign/${stageNumber(report)}`
      : [report.mode, report.track, report.chapter, report.level].join("/");
    totalReports += report.count;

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

  return { rows, totalReports };
}

type LevelUsage = { level: number; hits: number; total: number };

export function getCampaignChapters(reports: readonly Report[], heroes: readonly string[]) {
  const chapters = new Map<number, { hits: number; total: number; levels: Map<number, LevelUsage> }>();
  for (const report of reports) {
    if (report.mode !== "campaign" || report.chapter === null) continue;

    const chapter = chapters.get(report.chapter) ?? { hits: 0, total: 0, levels: new Map<number, LevelUsage>() };
    const level = chapter.levels.get(report.level) ?? { level: report.level, hits: 0, total: 0 };
    chapter.total += report.count;
    level.total += report.count;
    if (heroes.every((hero) => report.heroes.includes(hero))) {
      chapter.hits += report.count;
      level.hits += report.count;
    }
    chapter.levels.set(report.level, level);
    chapters.set(report.chapter, chapter);
  }

  return [...chapters]
    .filter(([, { hits }]) => hits > 0)
    .sort(([a], [b]) => b - a)
    .map(([chapter, { hits, total, levels }]) => {
      const usedLevels = [...levels.values()].filter((level) => level.hits > 0);
      return {
        chapter,
        hits,
        total,
        levels: usedLevels.map(({ level }) => level).sort((a, b) => a - b),
        repeats: usedLevels.filter((level) => level.hits > 1)
          .sort((a, b) => b.hits - a.hits || a.level - b.level),
      };
    });
}

export function getModeBreakdown(
  reports: readonly Report[],
  heroes: readonly string[],
): ModeBreakdownRow[] {
  const groups = new Map<string, ModeBreakdownRow>();
  for (const report of reports) {
    if (report.mode === "campaign") continue;
    const key = report.mode;
    const group = groups.get(key) ?? { key, label: modeLabels[key], total: 0, hits: 0 };
    group.total += report.count;
    if (heroes.every((hero) => report.heroes.includes(hero))) group.hits += report.count;
    groups.set(key, group);
  }
  return [...groups.values()]
    .filter(({ hits }) => hits > 0)
    .sort((a, b) => b.total - a.total || a.label.localeCompare(b.label, "ru"));
}
