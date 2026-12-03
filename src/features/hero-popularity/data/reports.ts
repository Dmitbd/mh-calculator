import { heroes } from "@/features/game-data/heroes";
import { campaignStageLimit, modeLabels, type Report, type ReportMode } from "../model/popularity";
import snapshot from "./report-counts.json";

function isPositiveInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

function isMode(value: unknown): value is ReportMode {
  return typeof value === "string" && Object.hasOwn(modeLabels, value);
}

function isTrack(value: unknown): value is string | null {
  return value === null || value === "light" || value === "dark" || value === "nature";
}

export function parseReports(source: unknown, knownHeroes: ReadonlySet<string>): Report[] {
  if (typeof source !== "object" || source === null || Object.keys(source).length !== 2 ||
      !("heroIds" in source) || !("reports" in source)) {
    throw new Error("Invalid popularity snapshot shape");
  }

  const heroIds: unknown = source.heroIds;
  const rows: unknown = source.reports;
  if (!Array.isArray(heroIds) || heroIds.length < 5 || new Set(heroIds).size !== heroIds.length ||
      !heroIds.every((id) => typeof id === "string" && knownHeroes.has(id)) ||
      !Array.isArray(rows) || rows.length === 0) {
    throw new Error("Invalid popularity snapshot index");
  }

  return rows.map((row: unknown): Report => {
    if (!Array.isArray(row) || row.length !== 6) throw new Error("Invalid report row");
    const [mode, chapter, level, track, count, roster] = row as unknown[];
    if (!isMode(mode) || !isPositiveInteger(level) || !isPositiveInteger(count) || !isTrack(track)) {
      throw new Error("Invalid report metadata");
    }
    if (mode === "campaign" || mode === "zone") {
      if (!isPositiveInteger(chapter) || level > campaignStageLimit) throw new Error("Invalid chapter stage");
    } else if (chapter !== null) {
      throw new Error("Unexpected report chapter");
    }
    if (!Array.isArray(roster) || roster.length !== 5 || new Set(roster).size !== 5 ||
        !roster.every((index) => Number.isInteger(index) && index >= 0 && index < heroIds.length)) {
      throw new Error("Invalid report roster");
    }
    return {
      mode,
      chapter,
      level,
      track,
      count,
      heroes: roster.map((index) => heroIds[index] as string).sort(),
    };
  });
}

export const reports = parseReports(snapshot, new Set(heroes.map(({ id }) => id)));

export const latestCampaignChapter = reports.reduce(
  (latest, report) => report.mode === "campaign" ? Math.max(latest, report.chapter ?? 0) : latest,
  0,
);
