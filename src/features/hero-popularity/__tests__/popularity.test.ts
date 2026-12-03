import {
  filterReports,
  getCampaignChapters,
  getModeBreakdown,
  getRanking,
  parseRange,
  type Report,
} from "../model/popularity";
import { reports, parseReports } from "../data/reports";

const reportsForTest: Report[] = [
  { mode: "campaign", chapter: 63, level: 60, track: null, count: 1, heroes: ["a", "b", "c", "d", "e"] },
  { mode: "campaign", chapter: 64, level: 21, track: null, count: 2, heroes: ["a", "b", "c", "d", "e"] },
  { mode: "campaign", chapter: 64, level: 21, track: null, count: 1, heroes: ["a", "b", "c", "f", "g"] },
  { mode: "campaign", chapter: 64, level: 22, track: null, count: 1, heroes: ["b", "c", "d", "f", "g"] },
  { mode: "campaign", chapter: 65, level: 1, track: null, count: 1, heroes: ["a", "b", "c", "d", "e"] },
  { mode: "chronicles", chapter: null, level: 135, track: "light", count: 1, heroes: ["a", "b", "c", "d", "e"] },
  { mode: "chronicles", chapter: null, level: 135, track: "dark", count: 2, heroes: ["a", "b", "c", "d", "e"] },
  { mode: "legacy", chapter: null, level: 135, track: null, count: 2, heroes: ["a", "b", "c", "d", "e"] },
];

test("filters campaign stages inclusively, including full chapters, and ignores that range in Other", () => {
  const range = parseRange(" 64–21 ", "65");
  expect(range).toEqual({ ok: true, range: { from: 6421, to: 6560 } });
  if (!range.ok) throw new Error("expected valid range");

  expect(filterReports(reportsForTest, "campaign", range.range)).toEqual(reportsForTest.slice(1, 5));
  expect(filterReports(reportsForTest, "other", range.range)).toEqual(reportsForTest.slice(5));
  expect(parseRange("64", "64-21")).toEqual({ ok: true, range: { from: 6401, to: 6421 } });
  expect(parseRange("", "")).toEqual({ ok: true, range: { from: null, to: null } });
  expect(parseRange("65", "64")).toEqual({ ok: false, error: "reversed" });
  expect(parseRange("64-61", "")).toEqual({ ok: false, error: "invalid" });
  expect(parseRange("0", "")).toEqual({ ok: false, error: "invalid" });
  expect(parseRange("", "x")).toEqual({ ok: false, error: "invalid" });
});

test("counts all reports and distinct stages separately for heroes, teams and cores", () => {
  const campaign = filterReports(reportsForTest, "campaign", { from: 6421, to: 6422 });
  const result = getRanking(campaign, "heroes", "reports");

  expect(result).toMatchObject({ totalReports: 4 });
  expect(result.rows.find(row => row.key === "a")).toMatchObject({ reports: 3, stages: 1 });
  expect(result.rows.find(row => row.key === "d")).toMatchObject({ reports: 3, stages: 2 });
  expect(getRanking(campaign, "heroes", "stages").rows.map(row => row.key).slice(0, 3)).toEqual(["b", "c", "d"]);
  expect(getRanking(campaign, "teams", "reports").rows[0]).toMatchObject({ reports: 2, stages: 1 });
  expect(getRanking(campaign, "cores", "reports").rows.find(row => row.key === "a,b,c")).toMatchObject({ reports: 3, stages: 1 });
  const other = filterReports(reportsForTest, "other", { from: null, to: null });
  expect(getRanking(other, "heroes", "reports")).toMatchObject({
    totalReports: 5, rows: expect.arrayContaining([expect.objectContaining({ key: "a", stages: 3 })]),
  });
});

test("counts chapter and stage battles while listing each stage once", () => {
  expect(getCampaignChapters(reportsForTest, ["a", "b", "c"])).toEqual([
    { chapter: 65, levels: [1], hits: 1, total: 1, repeats: [] },
    { chapter: 64, levels: [21], hits: 3, total: 4, repeats: [{ level: 21, hits: 3, total: 3 }] },
    { chapter: 63, levels: [60], hits: 1, total: 1, repeats: [] },
  ]);
  expect(getCampaignChapters(reportsForTest, ["f"])).toEqual([
    { chapter: 64, levels: [21, 22], hits: 2, total: 4, repeats: [] },
  ]);
  expect(getCampaignChapters(reportsForTest, ["missing"])).toEqual([]);
});

test("groups other modes by their battle sample instead of mixing them into campaign chapters", () => {
  expect(getModeBreakdown(reportsForTest, ["f"])).toEqual([]);
  expect(getModeBreakdown(reportsForTest, ["a"])).toEqual([
    { key: "chronicles", label: "Хроники", total: 3, hits: 3 },
    { key: "legacy", label: "Наследие", total: 2, hits: 2 },
  ]);
});

test("the public snapshot carries all reviewed reports and only supported hero ids", () => {
  const campaign = filterReports(reports, "campaign", { from: null, to: null });
  expect(reports.reduce((sum, report) => sum + report.count, 0)).toBe(7542);
  expect(getRanking(campaign, "heroes", "reports")).toMatchObject({
    totalReports: 7200,
    rows: expect.arrayContaining([expect.objectContaining({ key: "susanoo", reports: 4564, stages: 1732 })]),
  });
  const stagesByChapter = getCampaignChapters(campaign, ["susanoo"]);
  expect(stagesByChapter).toHaveLength(37);
  expect(stagesByChapter.reduce((count, { levels }) => count + levels.length, 0)).toBe(1732);
  const chapter69 = stagesByChapter.find(({ chapter }) => chapter === 69);
  expect(chapter69?.levels).toHaveLength(29);
  expect(chapter69).toMatchObject({ hits: 39, total: 172 });
  expect(chapter69?.repeats).toHaveLength(10);
  expect(chapter69?.repeats[0]).toEqual({ level: 1, hits: 2, total: 2 });

  const repeatedStage = filterReports(campaign, "campaign", { from: 5119, to: 5119 });
  expect(getRanking(repeatedStage, "heroes", "reports").rows).toContainEqual({
    key: "susanoo", heroes: ["susanoo"], reports: 2, stages: 1,
  });
  expect(getCampaignChapters(repeatedStage, ["susanoo"])).toEqual([
    { chapter: 51, levels: [19], hits: 2, total: 4, repeats: [{ level: 19, hits: 2, total: 4 }] },
  ]);

  const parsed = parseRange("64-21", "64-21");
  if (!parsed.ok) throw new Error("expected valid range");
  const filtered = filterReports(campaign, "campaign", parsed.range);
  expect(getRanking(filtered, "heroes", "reports")).toMatchObject({
    totalReports: 5, rows: expect.arrayContaining([expect.objectContaining({ key: "susanoo", stages: 1 })]),
  });
});

test("rejects malformed roster snapshots before they reach the screen", () => {
  const heroIds = ["alice", "bob", "charlie", "diana", "eve"];
  const known = new Set(heroIds);
  const roster = [0, 1, 2, 3, 4];
  expect(parseReports({ heroIds, reports: [["campaign", 64, 21, null, 2, roster]] }, known)).toEqual([
    { mode: "campaign", chapter: 64, level: 21, track: null, count: 2, heroes: heroIds },
  ]);
  const invalid = [
    null, { heroIds, reports: [] }, { heroIds: [...heroIds, "unknown"], reports: [] },
    { heroIds: [...heroIds, "alice"], reports: [] },
    ...[
      ["?", 64, 21, null, 2, roster], ["campaign", null, 21, null, 2, roster],
      ["campaign", 64, 61, null, 2, roster], ["campaign", 64, 21, false, 2, roster],
      ["campaign", 64, 21, null, 0, roster], ["campaign", 64, 21, null, 2, [0, 0, 1, 2, 3]],
      ["campaign", 64, 21, null, 2, [0, 1, 2, 3, 5]], ["campaign", 64, 21, null, 2, null],
      ["legacy", 3, 21, null, 2, roster], ["legacy", null, 0, null, 2, roster],
      ["legacy", null, 21, "wrong", 2, roster],
    ].map(row => ({ heroIds, reports: [row] })),
  ];
  for (const input of invalid) expect(() => parseReports(input, known)).toThrow();
});
