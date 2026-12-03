import { Fragment, memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Platform, Pressable, StyleSheet, Text, TextInput, View, useWindowDimensions } from "react-native";

import { getHeroById, heroRoles } from "@/features/game-data/heroes";
import { AppImage } from "@/shared/ui/AppImage";

import { reports } from "../data/reports";
import {
  allStages,
  filterReports,
  getCampaignChapters,
  getModeBreakdown,
  getRanking,
  parseRange,
  type ModeFilter,
  type RankingRow,
  type RankingSort,
  type Report,
} from "../model/popularity";

const wideLayoutMinWidth = 1024;
const rowsPerWindow = 24;
const number = new Intl.NumberFormat("ru");
const levelForms = new Intl.PluralRules("ru");
const modes = { campaign: "Кампания", other: "Другое" } as const;
const views = { heroes: "Герои", lineups: "Построения" } as const;
const lineupSizes = { teams: "По 5", cores: "По 3" } as const;
const roles: Readonly<Record<string, string>> = {
  all: "Все роли",
  ...Object.fromEntries(heroRoles.map(({ id, name }) => [id, name.ru])),
};
const sorts = { reports: "Использовался", stages: "Пройденные уровни" } as const;

const formatCount = (value: number) => number.format(value).replace(/\s/g, " ");
function formatLevelCount(count: number) {
  const form = levelForms.select(count);
  const noun = form === "one" ? "уровень" : form === "few" ? "уровня" : "уровней";
  return `${formatCount(count)} ${noun}`;
}
const normalize = (value: string) => value.toLocaleLowerCase("ru").replace(/ё/g, "е");
const heroLabel = (id: string) => getHeroById(id)?.name.ru ?? id;
const rosterLabel = (ids: string[]) => ids.map(heroLabel).join(", ");

function Choices<T extends string>({
  options, value, onChange,
}: {
  options: Record<T, string>;
  value: T;
  onChange: (choice: T) => void;
}) {
  return (
    <View style={styles.choices}>
      {(Object.keys(options) as T[]).map((choice) => {
        const active = choice === value;
        return (
          <Pressable
            key={choice}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(choice)}
            style={[styles.choice, active && styles.activeChoice]}
          >
            <Text style={[styles.choiceText, active && styles.activeChoiceText]}>
              {options[choice]}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function HeroPortrait({ id, testID }: { id: string; testID?: string }) {
  return (
    <AppImage
      accessible={false}
      accessibilityLabel={heroLabel(id)}
      source={getHeroById(id)?.icon}
      borderRadius={20}
      loadingMode="static"
      height={40}
      width={40}
      testID={testID}
    />
  );
}

function Roster({ ids, detail = false }: { ids: string[]; detail?: boolean }) {
  if (ids.length === 1) {
    return (
      <>
        <HeroPortrait id={ids[0]} />
        <Text style={detail ? styles.detailName : styles.entryName}>{heroLabel(ids[0])}</Text>
      </>
    );
  }
  return (
    <View style={styles.lineup} testID="popularity-lineup">
      {ids.map((id) => (
        <View key={id} style={styles.lineupMember} testID="popularity-member">
          <HeroPortrait id={id} testID="popularity-member-icon" />
          <Text style={styles.lineupName}>{heroLabel(id)}</Text>
        </View>
      ))}
    </View>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <View accessible accessibilityLabel={`${label}, ${value}`} style={styles.metric}>
      <Text style={styles.caption}>{label}</Text>
      <Text style={styles.metricValue}>{value}</Text>
    </View>
  );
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
    <View style={styles.chartRow}>
      {label && <Text style={styles.chartLabel}>{label}</Text>}
      <ShareBar hits={hits} total={total} />
      <Text style={styles.chartCount}>{formatCount(hits)} / {formatCount(total)}</Text>
    </View>
  );
}

function CampaignChapters({ selection, heroes }: { selection: Report[]; heroes: string[] }) {
  const chapters = useMemo(() => getCampaignChapters(selection, heroes), [selection, heroes]);
  const member = heroes.length === 1 ? "героем" : "составом";

  return (
    <>
      <Text accessibilityRole="header" style={styles.subheading}>По главам</Text>
      <Text style={styles.caption}>Боёв с {member} / всего.</Text>
      <View style={styles.chapters} testID="popularity-chapters">
        {chapters.map(({ chapter, levels, hits, total }) => (
          <View key={chapter} style={styles.chapter} testID={`popularity-chapter-${chapter}`}>
            <View style={styles.chapterMetadata}>
              <Text style={styles.chapterTitle}>Глава {chapter}</Text>
              <Text style={styles.caption}>{formatLevelCount(levels.length)}</Text>
            </View>
            <UsageLine hits={hits} total={total} />
            <View style={styles.levels} testID="popularity-chapter-levels">
              {levels.map((level) => (
                <Text key={level} style={styles.level}>{chapter}–{level}</Text>
              ))}
            </View>
          </View>
        ))}
      </View>
    </>
  );
}

function OtherModes({ selection, heroes }: { selection: Report[]; heroes: string[] }) {
  const groups = useMemo(() => getModeBreakdown(selection, heroes), [selection, heroes]);
  const member = heroes.length === 1 ? "героем" : "составом";
  return (
    <>
      <Text accessibilityRole="header" style={styles.subheading}>По режимам</Text>
      <Text style={styles.caption}>Боёв с {member} / всего.</Text>
      <View style={styles.chartRows}>
        {groups.map((group) => (
          <UsageLine key={group.key} label={group.label} hits={group.hits} total={group.total} />
        ))}
      </View>
    </>
  );
}

function Breakdown({
  row, selection, mode, showSummary,
}: {
  row: RankingRow;
  selection: Report[];
  mode: ModeFilter;
  showSummary: boolean;
}) {
  return (
    <View style={[styles.panel, styles.detail]} testID="popularity-detail">
      {showSummary && (
        <>
          <Text accessibilityRole="header" style={styles.eyebrow}>Где используют</Text>
          <View style={styles.detailTitle}>
            <Roster ids={row.heroes} detail />
          </View>
          <View style={styles.metricStrip}>
            <Metric label="Использовался" value={formatCount(row.reports)} />
            <Metric label="Пройденные уровни" value={formatCount(row.stages)} />
          </View>
        </>
      )}
      {mode === "campaign" ? (
        <CampaignChapters selection={selection} heroes={row.heroes} />
      ) : (
        <OtherModes selection={selection} heroes={row.heroes} />
      )}
    </View>
  );
}

const RankingCard = memo(function RankingCard({
  row, rank, wide, selected, onSelect,
}: {
  row: RankingRow;
  rank: number;
  wide: boolean;
  selected: boolean;
  onSelect: (key: string) => void;
}) {
  const name = rosterLabel(row.heroes);
  const testID = `popularity-item-${row.key}`;
  const style = [styles.entry, selected && styles.selectedEntry];
  const content = (
    <>
      <View style={styles.entryHeader}>
        <View style={styles.entryTitle}>
          <Text style={[styles.rank, row.heroes.length > 1 && styles.lineupRank]}>{rank}</Text>
          <Roster ids={row.heroes} />
        </View>
        {!wide && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Инфо — ${name}`}
            aria-expanded={selected}
            onPress={() => onSelect(row.key)}
            style={[styles.choice, styles.infoButton, selected && styles.activeChoice]}
          >
            <Text style={[styles.choiceText, styles.activeChoiceText]}>Инфо</Text>
            <View style={[styles.chevron, selected && styles.chevronUp]} />
          </Pressable>
        )}
      </View>
      <View style={styles.entryStats}>
        <View style={[styles.entryStat, !wide && styles.stackedStat]}>
          <Text style={styles.caption}>Использовался</Text>
          <Text style={styles.entryCount}>{formatCount(row.reports)}</Text>
        </View>
        <View style={[styles.entryStat, !wide && styles.stackedStat]}>
          <Text style={styles.caption}>Пройденные уровни</Text>
          <Text style={styles.entryCount}>{formatCount(row.stages)}</Text>
        </View>
      </View>
    </>
  );

  if (wide) {
    return (
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={name}
        accessibilityHint="Показать, где используют"
        accessibilityState={{ selected }}
        onPress={() => onSelect(row.key)}
        style={style}
      >
        {content}
      </Pressable>
    );
  }

  return <View testID={testID} style={style}>{content}</View>;
});

function LineupWindow({
  first, estimatedHeight, renderRows, getScrollRoot,
}: {
  first: boolean;
  estimatedHeight: number;
  renderRows: () => ReactNode;
  getScrollRoot: () => Element | null;
}) {
  const element = useRef<View>(null);
  const measuredHeight = useRef<number | null>(null);
  const [visible, setVisible] = useState(first);

  useEffect(() => {
    if (first) return;
    // React Native Web attaches the View ref to its host DOM element.
    const node = element.current as unknown as HTMLElement;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setVisible(true);
      } else if (!node.contains(node.ownerDocument.activeElement)) {
        measuredHeight.current = node.offsetHeight;
        setVisible(false);
      }
    }, { root: getScrollRoot(), rootMargin: "1000px 0px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, [first, getScrollRoot]);

  return (
    <View ref={element} style={visible ? styles.entries : { height: measuredHeight.current ?? estimatedHeight }}>
      {visible && renderRows()}
    </View>
  );
}

export function PopularityContent({ onRevealDetails, headerHeight, getScrollRoot }: {
  onRevealDetails: (offset: number) => void;
  headerHeight: number;
  getScrollRoot: () => Element | null;
}) {
  const { width, height } = useWindowDimensions();
  const wide = width >= wideLayoutMinWidth;
  const sidebar = useRef<View>(null);
  const workspaceOffset = useRef(0);
  const [mode, setMode] = useState<ModeFilter>("campaign");
  const [view, setView] = useState<keyof typeof views>("heroes");
  const [lineupSize, setLineupSize] = useState<keyof typeof lineupSizes>("teams");
  const [role, setRole] = useState("all");
  const kind = view === "heroes" ? view : lineupSize;
  const [sort, setSort] = useState<RankingSort>("reports");
  const [query, setQuery] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [range, setRange] = useState(allStages);
  const [rangeError, setRangeError] = useState("");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  const selection = useMemo(() => filterReports(reports, mode, range), [mode, range]);
  const { rows, totalReports } = useMemo(
    () => getRanking(selection, kind, sort), [selection, kind, sort],
  );
  const matching = useMemo(() => {
    const words = normalize(query).trim().split(/\s+/).filter(Boolean);
    const roleRanking = view === "heroes" && role !== "all"
      ? rows.filter(({ heroes }) => getHeroById(heroes[0])?.role === role)
      : rows;
    return roleRanking.map((row, index) => ({ row, rank: index + 1 })).filter(({ row }) => {
      if (!words.length) return true;
      const names = row.heroes.map((id) => {
        const hero = getHeroById(id);
        return hero ? `${hero.name.ru} ${hero.name.en}` : id;
      }).join(" ");
      return words.every((word) => normalize(names).includes(word));
    });
  }, [query, role, rows, view]);
  const selected = matching.find(({ row }) => row.key === selectedKey)?.row ??
    (wide ? matching[0]?.row : undefined);
  const selectRow = useCallback((key: string) => {
    setSelectedKey((previous) => !wide && previous === key ? null : key);
    if (wide) {
      const target = sidebar.current;
      target?.measureInWindow((_x, y) => {
        if (y >= headerHeight && y < height) return;
        onRevealDetails(workspaceOffset.current);
        if (Platform.OS === "web") (target as unknown as HTMLElement).focus({ preventScroll: true });
      });
    }
  }, [wide, headerHeight, height, onRevealDetails]);

  const applyRange = () => {
    const result = parseRange(from, to);
    if (!result.ok) {
      setRangeError(result.error === "reversed"
        ? "Начальный этап позже конечного."
        : "Укажи главу или этап, например 64 или 64-21.");
      return;
    }
    setRange(result.range);
    setRangeError("");
  };
  const resetRange = () => {
    setFrom("");
    setTo("");
    setRange(allStages);
    setRangeError("");
  };
  const detail = selected && (
    <Breakdown
      key={`${mode}|${range.from}|${range.to}|${selected.key}`}
      row={selected}
      selection={selection}
      mode={mode}
      showSummary={wide}
    />
  );
  const itemWith = kind === "heroes" ? "этим героем" : "этим составом";
  const renderRow = ({ row, rank }: (typeof matching)[number]) => (
    <Fragment key={row.key}>
      <RankingCard row={row} rank={rank} wide={wide} selected={selected?.key === row.key} onSelect={selectRow} />
      {!wide && selected?.key === row.key && detail}
    </Fragment>
  );
  const windowLineups = kind !== "heroes" && matching.length > rowsPerWindow &&
    Platform.OS === "web" && typeof IntersectionObserver !== "undefined";
  // Estimate the space of unvisited groups until the browser measures their cards.
  const estimatedRowHeight = width < 410 ? (kind === "teams" ? 270 : 200) : 150;

  return (
    <>
      <View style={styles.panel}>
        <Text accessibilityRole="header" style={styles.heading}>Популярность по проходкам</Text>
        <Choices options={modes} value={mode} onChange={(next) => { setMode(next); setSelectedKey(null); }} />
        {mode === "campaign" ? (
          <View style={styles.range}>
            <View style={styles.rangeRow}>
              <View style={styles.field}>
                <Text style={styles.label}>От этапа</Text>
                <TextInput
                  accessibilityLabel="От этапа"
                  autoCapitalize="none"
                  autoCorrect={false}
                  maxLength={12}
                  onChangeText={setFrom}
                  onSubmitEditing={applyRange}
                  placeholder="Например, 64-21"
                  placeholderTextColor="#756551"
                  value={from}
                  style={styles.input}
                />
              </View>
              <View style={styles.field}>
                <Text style={styles.label}>До этапа</Text>
                <TextInput
                  accessibilityLabel="До этапа"
                  autoCapitalize="none"
                  autoCorrect={false}
                  maxLength={12}
                  onChangeText={setTo}
                  onSubmitEditing={applyRange}
                  placeholder="Например, 65-10"
                  placeholderTextColor="#756551"
                  value={to}
                  style={styles.input}
                />
              </View>
              <View style={styles.actions}>
                <Pressable accessibilityRole="button" onPress={applyRange} style={styles.primary}>
                  <Text style={styles.primaryText}>Применить</Text>
                </Pressable>
                <Pressable accessibilityRole="button" onPress={resetRange} style={styles.choice}>
                  <Text style={styles.choiceText}>Сбросить</Text>
                </Pressable>
              </View>
            </View>
            {!!rangeError && <Text accessibilityRole="alert" style={styles.notice}>{rangeError}</Text>}
          </View>
        ) : (
          <Text style={styles.notice}>Данные о других режимах неполные. Рейтинг учитывает только собранные проходки.</Text>
        )}
      </View>

      {totalReports > 0 && totalReports < 20 && (
        <Text style={styles.notice}>В выборке меньше 20 проходок. Рейтинг может сильно меняться от нескольких новых боёв.</Text>
      )}

      <View
        style={[styles.workspace, wide && styles.workspaceWide]}
        onLayout={({ nativeEvent }) => { workspaceOffset.current = nativeEvent.layout.y; }}
      >
        <View style={[styles.panel, styles.ranking]} testID="popularity-ranking">
          <Choices options={views} value={view} onChange={(next) => { setView(next); setSelectedKey(null); }} />
          {view === "heroes" ? (
            <View testID="popularity-roles">
              <Choices options={roles} value={role} onChange={(next) => { setRole(next); setSelectedKey(null); }} />
            </View>
          ) : (
            <View testID="popularity-sizes">
              <Choices options={lineupSizes} value={lineupSize} onChange={(next) => { setLineupSize(next); setSelectedKey(null); }} />
            </View>
          )}
          <View testID="popularity-sort">
            <Choices options={sorts} value={sort} onChange={setSort} />
          </View>
          <TextInput
            accessibilityLabel="Поиск по героям"
            autoCorrect={false}
            onChangeText={setQuery}
            placeholder="Найти героя по имени"
            placeholderTextColor="#756551"
            value={query}
            style={styles.input}
          />
          <Text style={styles.copy}>
            <Text style={styles.strong}>Использовался</Text> — сколько победных проходок было с {itemWith}. Повторные прохождения учитываются.
          </Text>
          <Text style={styles.copy}>
            <Text style={styles.strong}>Пройденные уровни</Text> — сколько разных уровней прошли с {itemWith}. Каждый уровень считается один раз.
          </Text>
          {kind === "teams" && <Text style={styles.caption}>В пятёрках учитывается набор героев без позиций.</Text>}
          {kind === "cores" && <Text style={styles.caption}>Тройка может повторяться в разных пятёрках. Позиции героев не учитываются.</Text>}
          <View style={styles.entries} key={windowLineups ? JSON.stringify([mode, range, kind, sort, query]) : undefined}>
            {windowLineups ? Array.from({ length: Math.ceil(matching.length / rowsPerWindow) }, (_, index) => {
              const start = index * rowsPerWindow;
              const windowRows = matching.slice(start, start + rowsPerWindow);
              return (
                <LineupWindow key={start}
                  first={start === 0}
                  getScrollRoot={getScrollRoot}
                  estimatedHeight={windowRows.length * estimatedRowHeight}
                  renderRows={() => windowRows.map(renderRow)}
                />
              );
            }) : matching.map(renderRow)}
          </View>
          {matching.length === 0 && (
            <Text style={styles.copy}>
              {totalReports ? "По этому запросу ничего не найдено." : "В выбранном диапазоне нет проходок."}
            </Text>
          )}
        </View>

        {wide && detail && <View ref={sidebar} tabIndex={-1} style={styles.sidebar}>{detail}</View>}
      </View>
    </>
  );
}

const ink = "#39291f";
const muted = "#655645";
const accent = "#8b3e22";
const line = "#d9caba";

const styles = StyleSheet.create({
  panel: { padding: 16, gap: 12, borderWidth: 1, borderColor: line, borderRadius: 16, backgroundColor: "#fffaf2", minWidth: 0 },
  heading: { fontSize: 24, lineHeight: 29, fontWeight: "800", color: ink },
  subheading: { fontSize: 17, fontWeight: "800", color: ink },
  copy: { fontSize: 14, lineHeight: 20, color: muted },
  caption: { fontSize: 13, lineHeight: 18, color: muted },
  strong: { fontWeight: "700", color: ink },
  choices: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  choice: { alignItems: "center", justifyContent: "center", alignSelf: "flex-start", minHeight: 42, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, borderWidth: 1, borderColor: line, backgroundColor: "#fffdf9" },
  activeChoice: { borderColor: accent, backgroundColor: "#f6e5d8" },
  choiceText: { color: ink, fontWeight: "700", fontSize: 13 },
  activeChoiceText: { color: "#743018" },
  range: { gap: 8 },
  rangeRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "flex-end", gap: 8 },
  field: { flex: 1, minWidth: 108, gap: 4, maxWidth: 245 },
  label: { fontSize: 13, lineHeight: 18, fontWeight: "700", color: ink },
  input: { borderWidth: 1, borderColor: line, borderRadius: 10, backgroundColor: "#fffdf9", color: ink, minHeight: 44, paddingHorizontal: 10, paddingVertical: 7, fontSize: 14 },
  actions: { flexDirection: "row", gap: 6 },
  primary: { alignItems: "center", justifyContent: "center", minHeight: 44, borderRadius: 10, paddingHorizontal: 13, backgroundColor: accent },
  primaryText: { color: "#fffaf2", fontSize: 13, fontWeight: "800" },
  notice: { color: "#6f3618", backgroundColor: "#f7e7d6", padding: 10, borderRadius: 8, fontSize: 13, lineHeight: 19 },
  metricStrip: { flexDirection: "row", gap: 8 },
  metric: { flex: 1, minWidth: 0, gap: 3, justifyContent: "space-between" },
  metricValue: { fontSize: 21, lineHeight: 25, fontWeight: "800", color: ink, fontVariant: ["tabular-nums"] },
  workspace: { gap: 14 },
  workspaceWide: { flexDirection: "row", alignItems: "flex-start" },
  sidebar: { flex: 1.1, minWidth: 0 },
  ranking: { flex: 1, minWidth: 0 },
  entries: { gap: 6 },
  entry: { gap: 6, padding: 9, borderRadius: 11, borderWidth: 1, borderColor: line, backgroundColor: "#fffdf9" },
  selectedEntry: { borderColor: accent, backgroundColor: "#f8ecdf" },
  entryHeader: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  entryTitle: { flex: 1, minWidth: 0, flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 6, rowGap: 4 },
  rank: { minWidth: 17, fontVariant: ["tabular-nums"], color: muted, fontSize: 12 },
  entryName: { flex: 1, minWidth: 76, color: ink, fontSize: 15, fontWeight: "700", lineHeight: 20 },
  entryStats: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 6 },
  entryStat: { flex: 1, flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", gap: 4, minWidth: 130 },
  stackedStat: { flexDirection: "column", alignItems: "flex-start", gap: 2 },
  entryCount: { color: "#783b23", fontWeight: "800", fontSize: 15, fontVariant: ["tabular-nums"] },
  lineup: { flex: 1, minWidth: 0, flexDirection: "row", flexWrap: "wrap", gap: 6 },
  lineupRank: { alignSelf: "flex-start", marginTop: 11 },
  lineupMember: { flexBasis: 68, flexGrow: 1, maxWidth: 106, gap: 3, alignItems: "center" },
  lineupName: { width: "100%", textAlign: "center", fontSize: 12, lineHeight: 16, fontWeight: "700", color: ink },
  track: { height: 6, minWidth: 0, flexGrow: 1, backgroundColor: "#e8d9c7", borderRadius: 5, overflow: "hidden" },
  fill: { height: 6, borderRadius: 5, backgroundColor: "#a45334" },
  detail: { width: "100%" },
  detailTitle: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 7 },
  detailName: { flex: 1, minWidth: 104, color: ink, fontWeight: "800", fontSize: 19, lineHeight: 23 },
  eyebrow: { fontSize: 13, color: muted, fontWeight: "700" },
  chapters: { gap: 6 },
  chapter: { borderWidth: 1, borderColor: line, borderRadius: 10, padding: 8, gap: 8, backgroundColor: "#fffdf9" },
  chapterMetadata: { gap: 2 },
  chapterTitle: { fontSize: 14, fontWeight: "800", color: ink },
  infoButton: { flexDirection: "row", gap: 7, borderColor: "#bd9177" },
  chevron: { width: 7, height: 7, borderRightWidth: 1.5, borderBottomWidth: 1.5, borderColor: accent, transform: [{ rotate: "45deg" }] },
  chevronUp: { transform: [{ rotate: "225deg" }] },
  levels: { flexDirection: "row", flexWrap: "wrap", gap: 4 },
  level: { fontSize: 13, color: ink, backgroundColor: "#f4e9dc", borderRadius: 6, paddingVertical: 3, paddingHorizontal: 6, fontVariant: ["tabular-nums"] },
  chartRows: { gap: 3 },
  chartRow: { minHeight: 32, flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 2 },
  chartLabel: { width: 83, fontSize: 12, color: muted },
  chartCount: { width: 65, textAlign: "right", fontVariant: ["tabular-nums"], color: muted, fontSize: 12 },
});
