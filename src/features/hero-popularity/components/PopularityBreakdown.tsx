import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import type { ModeFilter, RankingRow, Report } from "../model/popularity";
import { getCampaignChapters, getModeBreakdown } from "../model/popularity";
import { colors } from "./popularityColors";

export type RankingLayout = "phone" | "tablet" | "desktop";

const counts = new Intl.NumberFormat("ru");
const plurals = new Intl.PluralRules("ru");
const stageWidth = 48;
const stageHeight = 24;
const stageGap = 4;
const formatCount = (value: number) => counts.format(value).replace(/\s/g, " ");

type Chapter = ReturnType<typeof getCampaignChapters>[number];
const sideNames = { left: "Слева", right: "Справа" } as const;
type Side = keyof typeof sideNames;
const comparisonSides: Side[] = ["left", "right"];

function formatQuantity(count: number, one: string, few: string, many: string) {
  const form = plurals.select(count);
  const noun = form === "one" ? one : form === "few" ? few : many;
  return `${formatCount(count)} ${noun}`;
}

function ShareBar({ hits, total }: { hits: number; total: number }) {
  return (
    <View style={styles.track}>
      <View style={[styles.fill, { width: `${hits / total * 100}%` }]} />
    </View>
  );
}

function UsageLine({ label, hits, total }: { label?: string; hits: number; total: number }) {
  return (
    <View style={styles.usage}>
      {label && <Text style={styles.modeLabel}>{label}</Text>}
      <ShareBar hits={hits} total={total} />
      <Text style={styles.count}>{formatCount(hits)} / {formatCount(total)}</Text>
    </View>
  );
}

function ChapterCard({ item, side, reserveLevels }: {
  item: Chapter;
  side?: Side;
  reserveLevels: number;
}) {
  const { chapter, levels, hits, total } = item;
  const [levelWidth, setLevelWidth] = useState(0);
  const columns = Math.max(1, Math.floor((levelWidth + stageGap) / (stageWidth + stageGap)));
  const rows = Math.ceil(reserveLevels / columns);
  const minimumHeight = levelWidth > 0 && rows > 0 ? rows * (stageHeight + stageGap) - stageGap : undefined;

  return (
    <View style={styles.chapter} accessibilityLiveRegion="polite" aria-live="polite" testID={`popularity-chapter-${chapter}`}>
      <View style={styles.chapterHeader}>
        {side && <Text style={styles.sideLabel}>{sideNames[side]}</Text>}
        <Text accessibilityRole="header" style={styles.chapterTitle}>Глава {chapter}</Text>
        <Text style={styles.caption}>{formatQuantity(levels.length, "уровень", "уровня", "уровней")}</Text>
      </View>
      <UsageLine hits={hits} total={total} />
      <View
        style={[styles.levels, { minHeight: minimumHeight }]}
        onLayout={({ nativeEvent }) => setLevelWidth(nativeEvent.layout.width)}
        testID="popularity-chapter-levels"
      >
        {levels.map((level) => <Text key={level} style={styles.level}>{chapter}–{level}</Text>)}
      </View>
    </View>
  );
}

function CampaignChapters({ chapters, layout, withMember }: { chapters: Chapter[]; layout: RankingLayout; withMember: string }) {
  const [selection, setSelection] = useState<{ left?: number; right?: number }>({});
  const [target, setTarget] = useState<Side>("left");
  const chapter = chapters.find((item) => item.chapter === selection.left) ?? chapters[0];
  const comparison = chapters.find((item) => item.chapter === selection.right && item !== chapter)
    ?? chapters.find((item) => item !== chapter);
  if (!chapter) return null;
  const rightChapter = layout === "desktop" ? comparison : undefined;
  const reserveLevels = layout === "phone" ? 0 : Math.max(...chapters.map(({ levels }) => levels.length));

  function chooseChapter(next: number) {
    if (target === "right" && rightChapter) {
      setSelection({ left: next === chapter.chapter ? rightChapter.chapter : chapter.chapter, right: next });
    } else {
      setSelection({ left: next, right: next === comparison?.chapter ? chapter.chapter : comparison?.chapter });
    }
  }

  return (
    <View style={styles.campaign} testID="popularity-chapters">
      <View style={styles.campaignHeader}>
        <View>
          <Text accessibilityRole="header" style={styles.heading}>По главам</Text>
          <Text style={styles.caption}>{formatQuantity(chapters.length, "глава", "главы", "глав")}</Text>
        </View>
        {rightChapter && (
          <View style={styles.sidePicker} role="group" accessibilityLabel="Какую главу заменить">
            <Text style={styles.caption}>Менять</Text>
            {comparisonSides.map((side) => {
              const active = side === target;
              return (
                <Pressable key={side} accessibilityRole="button" accessibilityState={{ selected: active }} aria-pressed={active}
                  onPress={() => setTarget(side)} style={[styles.sideButton, active && styles.primaryTile]}>
                  <Text style={[styles.tileText, active && styles.primaryText]}>{sideNames[side]}</Text>
                </Pressable>
              );
            })}
          </View>
        )}
      </View>
      <View style={styles.chapterGrid} role="group" accessibilityLabel="Главы с данными" testID="popularity-chapter-options">
        {chapters.map((item) => {
          const primary = item === chapter;
          const secondary = item === rightChapter;
          const picked = primary || secondary;
          return (
            <Pressable key={item.chapter} accessibilityRole="button" accessibilityLabel={`Глава ${item.chapter}`}
              accessibilityState={{ selected: picked }} aria-pressed={picked} onPress={() => chooseChapter(item.chapter)}
              style={[styles.chapterTile, primary && styles.primaryTile, secondary && styles.secondaryTile]}>
              <Text style={[styles.tileText, primary && styles.primaryText, secondary && styles.secondaryText]}>{item.chapter}</Text>
              {rightChapter && picked && (
                <Text aria-hidden style={[styles.tileMarker, primary && styles.primaryText]}>{primary ? "Л" : "П"}</Text>
              )}
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.caption}>Боёв с {withMember} / всего.</Text>
      <View style={rightChapter ? styles.comparison : styles.chapterList} testID="popularity-selected-chapters">
        <ChapterCard item={chapter} reserveLevels={reserveLevels} side={rightChapter ? "left" : undefined} />
        {rightChapter && <ChapterCard item={rightChapter} reserveLevels={reserveLevels} side="right" />}
      </View>
    </View>
  );
}

export function PopularityBreakdown({ row, selection, mode, layout, roster }: {
  row: RankingRow;
  selection: Report[];
  mode: ModeFilter;
  layout: RankingLayout;
  roster?: React.ReactNode;
}) {
  const chapters = useMemo(() => mode === "campaign" ? getCampaignChapters(selection, row.heroes) : [], [mode, row.heroes, selection]);
  const modes = useMemo(() => mode === "other" ? getModeBreakdown(selection, row.heroes) : [], [mode, row.heroes, selection]);
  const withMember = row.heroes.length === 1 ? "героем" : "составом";
  return (
    <View style={styles.detail} testID="popularity-detail">
      {roster}
      {mode === "campaign" ? <CampaignChapters chapters={chapters} layout={layout} withMember={withMember} /> : (
        <View style={styles.chapterList}>
          <Text accessibilityRole="header" style={styles.heading}>По режимам</Text>
          <Text style={styles.caption}>Боёв с {withMember} / всего.</Text>
          {modes.map((item) => <UsageLine key={item.key} label={item.label} hits={item.hits} total={item.total} />)}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  detail: { backgroundColor: colors.detail, borderBottomWidth: 1, borderColor: colors.line, padding: 8, gap: 5 },
  heading: { color: colors.ink, fontSize: 16, fontWeight: "800" },
  caption: { color: colors.muted, fontSize: 12, lineHeight: 16 },
  chapterList: { gap: 5 },
  campaign: { gap: 8 },
  campaignHeader: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 8 },
  chapterGrid: { flexDirection: "row", flexWrap: "wrap", gap: 5 },
  chapterTile: { width: 44, height: 44, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.controlBorder, borderRadius: 7, backgroundColor: colors.field },
  primaryTile: { backgroundColor: colors.accent, borderColor: colors.accent },
  secondaryTile: { backgroundColor: colors.selected, borderColor: colors.accent },
  tileText: { color: colors.ink, fontSize: 14, fontWeight: "700", fontVariant: ["tabular-nums"] },
  primaryText: { color: colors.screen },
  secondaryText: { color: colors.accent },
  tileMarker: { position: "absolute", top: 1, right: 3, color: colors.accent, fontSize: 10, fontWeight: "700" },
  sidePicker: { flexDirection: "row", alignItems: "center", gap: 5 },
  sideButton: { minHeight: 44, justifyContent: "center", paddingHorizontal: 8, borderWidth: 1, borderColor: colors.controlBorder, borderRadius: 7, backgroundColor: colors.field },
  comparison: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  chapter: { flex: 1, minWidth: 0, borderWidth: 1, borderColor: colors.line, borderRadius: 8, padding: 8, gap: 4, backgroundColor: colors.field },
  chapterHeader: { minHeight: 20, flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 5 },
  sideLabel: { color: colors.accent, fontSize: 12, fontWeight: "700" },
  chapterTitle: { color: colors.ink, fontWeight: "800", fontSize: 14 },
  levels: { flexDirection: "row", flexWrap: "wrap", alignContent: "flex-start", gap: stageGap },
  level: { backgroundColor: colors.detail, color: colors.ink, borderRadius: 4, width: stageWidth, height: stageHeight, lineHeight: stageHeight, textAlign: "center", fontSize: 12, fontVariant: ["tabular-nums"] },
  usage: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 20 },
  track: { height: 6, minWidth: 0, flexGrow: 1, backgroundColor: colors.line, borderRadius: 5, overflow: "hidden" },
  fill: { height: 6, borderRadius: 5, backgroundColor: colors.accent },
  modeLabel: { width: 88, fontSize: 13, color: colors.muted },
  count: { minWidth: 65, textAlign: "right", color: colors.accent, fontWeight: "700", fontSize: 13, fontVariant: ["tabular-nums"] },
});
