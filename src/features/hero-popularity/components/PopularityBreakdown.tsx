import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import type { ModeFilter, RankingRow, Report } from "../model/popularity";
import { getCampaignChapters, getModeBreakdown } from "../model/popularity";
import { Chevron, PopularitySelect } from "./PopularityControls";
import { colors } from "./popularityColors";

export type RankingLayout = "phone" | "tablet" | "desktop";

const counts = new Intl.NumberFormat("ru");
const plurals = new Intl.PluralRules("ru");
const stageWidth = 48;
const stageHeight = 24;
const stageGap = 4;
const formatCount = (value: number) => counts.format(value).replace(/\s/g, " ");

type Chapter = ReturnType<typeof getCampaignChapters>[number];

function levelCount(count: number) {
  const form = plurals.select(count);
  const noun = form === "one" ? "уровень" : form === "few" ? "уровня" : "уровней";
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

function ChapterCard({ item, expanded, onToggle, picker }: {
  item: Chapter;
  expanded: boolean;
  onToggle?: () => void;
  picker?: React.ReactNode;
}) {
  const { chapter, levels, hits, total } = item;
  const title = `Глава ${chapter}`;
  return (
    <View style={styles.chapter} testID={`popularity-chapter-${chapter}`}>
      {onToggle ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={title}
          accessibilityState={{ expanded }}
          aria-expanded={expanded}
          aria-describedby={`popularity-level-count-${chapter} popularity-chapter-count-${chapter}`}
          accessibilityHint={`${levelCount(levels.length)}, боёв с участием: ${formatCount(hits)} из ${formatCount(total)}`}
          onPress={onToggle}
          style={styles.chapterToggle}
        >
          <Chevron direction={expanded ? "down" : "right"} />
          <View style={styles.chapterName}>
            <Text style={styles.chapterTitle}>{title}</Text>
            <Text nativeID={`popularity-level-count-${chapter}`} style={styles.caption}>{levelCount(levels.length)}</Text>
          </View>
          <Text nativeID={`popularity-chapter-count-${chapter}`} style={styles.count}>{formatCount(hits)} / {formatCount(total)}</Text>
        </Pressable>
      ) : (
        <>
          <View style={styles.chapterHeader}>
            {picker ?? <Text style={styles.chapterTitle}>{title}</Text>}
            <Text style={styles.caption}>{levelCount(levels.length)}</Text>
          </View>
          <UsageLine hits={hits} total={total} />
        </>
      )}
      {onToggle && expanded && <ShareBar hits={hits} total={total} />}
      {expanded && (
        <View style={styles.levels} testID="popularity-chapter-levels">
          {levels.map((level) => <Text key={level} style={styles.level}>{chapter}–{level}</Text>)}
        </View>
      )}
    </View>
  );
}

function CampaignChapters({ chapters, layout }: { chapters: Chapter[]; layout: RankingLayout }) {
  const [chapterNumber, setChapterNumber] = useState(chapters[0]?.chapter);
  const [comparisonNumber, setComparisonNumber] = useState(chapters[1]?.chapter);
  const [phoneOpen, setPhoneOpen] = useState<number>();
  const [chapterWidth, setChapterWidth] = useState(0);
  const chapter = chapters.find((item) => item.chapter === chapterNumber) ?? chapters[0];
  const comparison = chapters.find((item) => item.chapter === comparisonNumber && item !== chapter)
    ?? chapters.find((item) => item !== chapter);
  const choices = chapters.map((item) => ({ value: String(item.chapter), label: `Глава ${item.chapter}` }));
  if (!chapter) return null;

  if (layout === "desktop") {
    return (
      <View style={styles.desktopChapters} testID="popularity-chapters">
        <ChapterCard item={chapter} expanded picker={chapters.length > 2 ? (
          <View style={styles.chapterPicker}>
            <PopularitySelect label="Левая глава" value={String(chapter.chapter)}
              options={choices.filter(({ value }) => value !== String(comparison?.chapter))}
              onChange={(value) => setChapterNumber(Number(value))} />
          </View>
        ) : undefined} />
        {comparison && <ChapterCard item={comparison} expanded picker={chapters.length > 2 ? (
          <View style={styles.chapterPicker}>
            <PopularitySelect label="Правая глава" value={String(comparison.chapter)}
              options={choices.filter(({ value }) => value !== String(chapter.chapter))}
              onChange={(value) => setComparisonNumber(Number(value))} />
          </View>
        ) : undefined} />}
      </View>
    );
  }

  if (layout === "tablet") {
    const recent = chapters.slice(0, 4);
    if (!recent.includes(chapter)) recent[recent.length - 1] = chapter;
    const columns = Math.max(1, Math.floor((chapterWidth - 16 + stageGap) / (stageWidth + stageGap)));
    const mostLevels = Math.max(...chapters.map(({ levels }) => levels.length));
    const minimumHeight = 60 + Math.ceil(mostLevels / columns) * (stageHeight + stageGap);
    return (
      <View style={styles.tabletChapters} testID="popularity-chapters">
        {chapters.length > 1 && (
          <View style={styles.chapterNavigation}>
            {recent.map((item) => (
              <Pressable
                key={item.chapter}
                accessibilityRole="button"
                accessibilityLabel={`Глава ${item.chapter}`}
                accessibilityState={{ selected: chapter === item }}
                aria-pressed={chapter === item}
                aria-describedby={`popularity-chapter-nav-levels-${item.chapter}`}
                accessibilityHint={levelCount(item.levels.length)}
                onPress={() => setChapterNumber(item.chapter)}
                style={[styles.chapterLink, chapter === item && styles.currentChapter]}
              >
                <Text style={styles.chapterTitle}>Глава {item.chapter}</Text>
                <Text nativeID={`popularity-chapter-nav-levels-${item.chapter}`} style={styles.caption}>{levelCount(item.levels.length)}</Text>
              </Pressable>
            ))}
            {chapters.length > recent.length && <PopularitySelect label="Все главы" value={String(chapter.chapter)} options={choices}
              onChange={(value) => setChapterNumber(Number(value))} />}
          </View>
        )}
        <View
          onLayout={({ nativeEvent }) => setChapterWidth(nativeEvent.layout.width)}
          style={[styles.tabletChapter, chapterWidth > 0 && { minHeight: minimumHeight }]}
        >
          <ChapterCard item={chapter} expanded />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.chapterList} testID="popularity-chapters">
      {[chapter, comparison].filter((item): item is Chapter => Boolean(item)).map((item) => (
        <ChapterCard
          key={item.chapter}
          item={item}
          expanded={phoneOpen === item.chapter}
          onToggle={() => setPhoneOpen(phoneOpen === item.chapter ? undefined : item.chapter)}
        />
      ))}
      {chapters.length > 2 && (
        <View style={styles.chapterPicker}>
          <PopularitySelect label="Выбрать главу" value={String(chapter.chapter)} options={choices} onChange={(value) => {
            const next = Number(value);
            setChapterNumber(next);
            setPhoneOpen(next);
          }} />
        </View>
      )}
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
      <Text accessibilityRole="header" style={styles.heading}>{mode === "campaign" ? "По главам" : "По режимам"}</Text>
      <Text style={styles.caption}>Боёв с {withMember} / всего.</Text>
      {mode === "campaign" ? <CampaignChapters chapters={chapters} layout={layout} /> : (
        <View style={styles.chapterList}>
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
  desktopChapters: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  tabletChapters: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  tabletChapter: { flex: 1, minWidth: 0 },
  chapterNavigation: { width: 140, gap: 4 },
  chapterLink: { minHeight: 44, padding: 5, borderWidth: 1, borderColor: "transparent", borderRadius: 8, justifyContent: "center" },
  currentChapter: { backgroundColor: colors.selected, borderColor: colors.controlBorder },
  chapter: { flex: 1, minWidth: 0, borderTopWidth: 1, borderColor: colors.line, paddingTop: 4, gap: 4 },
  chapterHeader: { minHeight: 20, flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 5 },
  chapterToggle: { flexDirection: "row", alignItems: "center", minHeight: 44, gap: 4 },
  chapterName: { flex: 1, minWidth: 0, flexDirection: "row", flexWrap: "wrap", gap: 4, alignItems: "baseline" },
  chapterTitle: { color: colors.ink, fontWeight: "800", fontSize: 14 },
  chapterPicker: { width: 128 },
  levels: { flexDirection: "row", flexWrap: "wrap", gap: stageGap },
  level: { backgroundColor: colors.field, color: colors.ink, borderRadius: 4, width: stageWidth, height: stageHeight, lineHeight: stageHeight, textAlign: "center", fontSize: 12, fontVariant: ["tabular-nums"] },
  usage: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 20 },
  track: { height: 6, minWidth: 0, flexGrow: 1, backgroundColor: colors.line, borderRadius: 5, overflow: "hidden" },
  fill: { height: 6, borderRadius: 5, backgroundColor: colors.accent },
  modeLabel: { width: 88, fontSize: 13, color: colors.muted },
  count: { minWidth: 65, textAlign: "right", color: colors.accent, fontWeight: "700", fontSize: 13, fontVariant: ["tabular-nums"] },
});
