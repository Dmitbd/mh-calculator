import { Fragment, memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Platform, Pressable, StyleSheet, Text, TextInput, View, useWindowDimensions } from "react-native";

import { getHeroById, heroRoles } from "@/features/game-data/heroes";
import { AppImage } from "@/shared/ui/AppImage";

import { reports } from "../data/reports";
import {
  allStages, filterReports, getRanking, type ModeFilter, type RankingRow, type RankingSort, type StageRange,
} from "../model/popularity";
import { PopularityBreakdown, type RankingLayout } from "./PopularityBreakdown";
import { Chevron, PopularityFilters, PopularitySelect, type Option, type StageBounds } from "./PopularityControls";
import { colors } from "./popularityColors";

const rowsPerWindow = 24;
const numbers = new Intl.NumberFormat("ru");
const emptyBounds: StageBounds = { from: "", to: "" };
const modes: Option<ModeFilter>[] = [{ value: "campaign", label: "Кампания" }, { value: "other", label: "Другое" }];
const views = { heroes: "Герои", lineups: "Построения" } as const;
const lineupSizes: Option<"teams" | "cores">[] = [{ value: "teams", label: "По 5" }, { value: "cores", label: "По 3" }];
const roles = [{ value: "all", label: "Все роли" }, ...heroRoles.map(({ id, name }) => ({ value: id, label: name.ru }))];
const roleNames = new Map(roles.map(({ value, label }) => [value, label]));
const metricLabels = { reports: "Проходки", stages: "Разные уровни" } as const;

const formatCount = (value: number) => numbers.format(value).replace(/\s/g, " ");
const normalize = (value: string) => value.toLocaleLowerCase("ru").replace(/ё/g, "е");
const heroLabel = (id: string) => getHeroById(id)?.name.ru ?? id;
const rosterLabel = (ids: string[]) => ids.map(heroLabel).join(", ");
const formatBounds = ({ from, to }: StageBounds) => from && to ? `${from} — ${to}` : from ? `От ${from}` : `До ${to}`;

function Choices({ value, onChange }: { value: keyof typeof views; onChange: (choice: keyof typeof views) => void }) {
  return (
    <View style={styles.choices}>
      {(["heroes", "lineups"] as const).map((choice) => (
        <Pressable
          key={choice}
          accessibilityRole="button"
          accessibilityState={{ selected: choice === value }}
          aria-pressed={choice === value}
          onPress={() => onChange(choice)}
          style={[styles.choice, choice === value && styles.activeChoice]}
        >
          <Text style={styles.choiceText}>{views[choice]}</Text>
        </Pressable>
      ))}
    </View>
  );
}

function HeroPortrait({ id, size, testID }: { id: string; size: number; testID?: string }) {
  return (
    <AppImage
      accessible={false}
      accessibilityLabel={heroLabel(id)}
      source={getHeroById(id)?.icon}
      borderRadius={size / 2}
      loadingMode="static"
      height={size}
      width={size}
      testID={testID}
    />
  );
}

function Roster({ ids, layout }: { ids: string[]; layout: RankingLayout }) {
  if (ids.length === 1) {
    return (
      <>
        <HeroPortrait id={ids[0]} size={28} />
        <Text style={styles.entryName}>{heroLabel(ids[0])}</Text>
      </>
    );
  }
  return (
    <View style={[styles.lineup, layout === "desktop" && styles.wideLineup]} testID="popularity-lineup">
      {ids.map((id) => (
        <View key={id} style={[styles.lineupMember, layout === "desktop" && styles.namedMember]} testID="popularity-member">
          <HeroPortrait id={id} size={layout === "phone" ? 20 : 26} testID="popularity-member-icon" />
          {layout === "desktop" && <Text style={styles.lineupName}>{heroLabel(id)}</Text>}
        </View>
      ))}
    </View>
  );
}

function DetailRoster({ ids }: { ids: string[] }) {
  return (
    <View style={styles.detailRoster}>
      {ids.map((id) => (
        <View key={id} style={styles.detailMember}>
          <HeroPortrait id={id} size={19} />
          <Text style={styles.lineupName}>{heroLabel(id)}</Text>
        </View>
      ))}
    </View>
  );
}

function metricStyle(layout: RankingLayout, extraNarrow: boolean) {
  if (layout === "desktop") return styles.desktopMetric;
  if (layout === "tablet") return styles.tabletMetric;
  return extraNarrow ? styles.smallMetric : styles.metric;
}

function SortButton({ metric, layout, extraNarrow, active, onPress }: {
  metric: RankingSort;
  layout: RankingLayout;
  extraNarrow: boolean;
  active: boolean;
  onPress: (value: RankingSort) => void;
}) {
  const title = metric === "stages" && layout === "phone" ? "Уровни" : metricLabels[metric];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ selected: active }}
      aria-pressed={active}
      onPress={() => onPress(metric)}
      style={[styles.sort, metricStyle(layout, extraNarrow)]}
    >
      <Text style={[styles.columnLabel, styles.metricLabel, active && styles.emphasis]}>{title}</Text>
      {active && <Text accessible={false} style={[styles.columnLabel, styles.emphasis]}>↓</Text>}
    </Pressable>
  );
}

const RankingEntry = memo(function RankingEntry({
  row, rank, layout, extraNarrow, sort, selected, onSelect,
}: {
  row: RankingRow;
  rank: number;
  layout: RankingLayout;
  extraNarrow: boolean;
  sort: RankingSort;
  selected: boolean;
  onSelect: (key: string) => void;
}) {
  const role = row.heroes.length === 1 && getHeroById(row.heroes[0])?.role;
  const metric = metricStyle(layout, extraNarrow);
  return (
    <View style={[styles.entry, selected && styles.selectedEntry]} testID={`popularity-item-${row.key}`}>
      <Text numberOfLines={1} style={[styles.rank, row.heroes.length > 1 && styles.lineupRank]}>{rank}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Инфо — ${rosterLabel(row.heroes)}`}
        accessibilityState={{ expanded: selected }}
        aria-expanded={selected}
        onPress={() => onSelect(row.key)}
        style={styles.identity}
      >
        <Roster ids={row.heroes} layout={layout} />
        <Chevron direction={selected ? "down" : "right"} />
      </Pressable>
      {layout === "desktop" && role && <Text style={styles.roleColumn}>{roleNames.get(role)}</Text>}
      <Text role="group" accessibilityLabel={`${metricLabels.reports}, ${formatCount(row.reports)}`}
        style={[metric, styles.count, sort === "reports" && styles.emphasis]}>{formatCount(row.reports)}</Text>
      <Text role="group" accessibilityLabel={`${metricLabels.stages}, ${formatCount(row.stages)}`}
        style={[metric, styles.count, sort === "stages" && styles.emphasis]}>{formatCount(row.stages)}</Text>
    </View>
  );
});

function ActiveFilter({ name, onRemove }: { name: string; onRemove: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Снять фильтр «${name}»`} onPress={onRemove} style={[styles.choice, styles.chip]}>
      <Text style={styles.choiceText}>{name}</Text>
      <Text accessible={false} style={styles.columnLabel}>×</Text>
    </Pressable>
  );
}
function RankingWindow({
  keepMounted, estimatedHeight, renderRows, getScrollRoot,
}: {
  keepMounted: boolean;
  estimatedHeight: number;
  renderRows: () => ReactNode;
  getScrollRoot: () => Element | null;
}) {
  const element = useRef<View>(null);
  const measuredHeight = useRef<number | null>(null);
  const [visible, setVisible] = useState(keepMounted);

  useEffect(() => {
    if (keepMounted) return;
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
  }, [keepMounted, getScrollRoot]);

  const mounted = keepMounted || visible;
  return (
    <View ref={element} style={mounted ? styles.entries : { height: measuredHeight.current ?? estimatedHeight }}>
      {mounted && renderRows()}
    </View>
  );
}


export function PopularityContent({ getScrollRoot }: { getScrollRoot: () => Element | null }) {
  const { width } = useWindowDimensions();
  const [measuredWidth, setMeasuredWidth] = useState(0);
  const available = Math.min(measuredWidth || width - 24, width - 24);
  const layout: RankingLayout = available >= 960 ? "desktop" : available >= 640 ? "tablet" : "phone";
  const extraNarrow = available < 312;
  const stackFilters = available < 296;
  const filterTrigger = useRef<View>(null);
  const filterPanel = useRef<View>(null);
  const [mode, setMode] = useState<ModeFilter>("campaign");
  const [view, setView] = useState<keyof typeof views>("heroes");
  const [lineupSize, setLineupSize] = useState<"teams" | "cores">("teams");
  const [role, setRole] = useState("all");
  const [sort, setSort] = useState<RankingSort>("reports");
  const [query, setQuery] = useState("");
  const [bounds, setBounds] = useState(emptyBounds);
  const [range, setRange] = useState(allStages);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [opened, setOpened] = useState<{ key: string; chapter?: number } | null>(null);
  const selectedKey = opened?.key ?? null;
  const isCampaign = mode === "campaign";
  const isHeroView = view === "heroes";
  const kind = isHeroView ? view : lineupSize;
  const showRange = isCampaign && (bounds.from !== "" || bounds.to !== "");
  const showRole = isHeroView && role !== "all";

  const selection = useMemo(() => filterReports(reports, mode, range), [mode, range]);
  const { rows, totalReports } = useMemo(() => getRanking(selection, kind, sort), [selection, kind, sort]);
  const matching = useMemo(() => {
    const words = normalize(query).trim().split(/\s+/).filter(Boolean);
    const roleRanking = isHeroView && role !== "all"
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
  }, [query, role, rows, isHeroView]);

  useEffect(() => {
    if (!filtersOpen || Platform.OS !== "web" || typeof document === "undefined") return;
    const trigger = filterTrigger.current as unknown as HTMLElement;
    const panel = filterPanel.current as unknown as HTMLElement;
    const dismissOutside = ({ target }: Event) => {
      if (target instanceof Node && !trigger.contains(target) && !panel.contains(target)) setFiltersOpen(false);
    };
    const dismissOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      setFiltersOpen(false);
      trigger.focus({ preventScroll: true });
    };
    document.addEventListener("pointerdown", dismissOutside);
    document.addEventListener("focusin", dismissOutside);
    document.addEventListener("keydown", dismissOnEscape);
    return () => {
      document.removeEventListener("pointerdown", dismissOutside);
      document.removeEventListener("focusin", dismissOutside);
      document.removeEventListener("keydown", dismissOnEscape);
    };
  }, [filtersOpen]);

  const selectRow = useCallback((key: string) => {
    setOpened((previous) => previous?.key === key ? null : { key });
  }, []);

  function changeRange(next: StageRange) {
    if (opened?.chapter !== undefined && (next.from !== range.from || next.to !== range.to)) {
      setOpened({ key: opened.key });
    }
    setRange(next);
  }

  function clearRange() {
    setBounds(emptyBounds);
    changeRange(allStages);
  }

  function changeRole(next: string) {
    setRole(next);
    if (role !== next) setOpened(null);
  }

  function closeFilters() {
    setFiltersOpen(false);
    if (Platform.OS === "web") {
      (filterTrigger.current as unknown as HTMLElement | null)?.focus({ preventScroll: true });
    }
  }

  function applyFilters(nextBounds: StageBounds, nextRange: StageRange | null, nextRole: string | null) {
    if (nextRange) {
      setBounds(nextBounds);
      changeRange(nextRange);
    }
    if (nextRole !== null) changeRole(nextRole);
    closeFilters();
  }

  // Sorting may move a hero to another window and search can remove the
  // windows entirely. Keep the open hero's chapter above both render paths.
  const phoneChapter = isHeroView && layout === "phone" && Platform.OS === "web" && opened
    ? { value: opened.chapter, choose: (chapter: number) => setOpened({ key: opened.key, chapter }) }
    : undefined;
  const renderRow = ({ row, rank }: (typeof matching)[number]) => (
    <Fragment key={row.key}>
      <RankingEntry row={row} rank={rank} layout={layout} extraNarrow={extraNarrow} sort={sort}
        selected={selectedKey === row.key} onSelect={selectRow} />
      {selectedKey === row.key && (
        <PopularityBreakdown key={`${mode}|${range.from}|${range.to}`} row={row} selection={selection} mode={mode}
          layout={layout} phoneChapter={phoneChapter} roster={!isHeroView && <DetailRoster ids={row.heroes} />} />
      )}
    </Fragment>
  );
  const windowRowsEnabled = (!isHeroView || layout === "phone") && matching.length > rowsPerWindow &&
    Platform.OS === "web" && typeof IntersectionObserver !== "undefined";
  const itemWith = isHeroView ? "этим героем" : "этим составом";

  return (
    <View
      testID="popularity-ranking"
      onLayout={({ nativeEvent }) => setMeasuredWidth(nativeEvent.layout.width)}
      style={[styles.panel, extraNarrow && styles.narrowPanel]}
    >
      {filtersOpen && Platform.OS !== "web" && (
        <Pressable accessibilityRole="button" accessibilityLabel="Закрыть фильтры" onPress={closeFilters} style={styles.nativeBackdrop} />
      )}
      <View style={styles.controls}>
        <View style={styles.intro}>
          <Text accessibilityRole="header" style={styles.heading}>Популярность по проходкам</Text>
          <View style={styles.mode}>
            <PopularitySelect label="Режим" value={mode} options={modes} onChange={(next) => {
              setMode(next); setOpened(null); setFiltersOpen(false);
            }} testID="popularity-mode" />
          </View>
        </View>
        <View style={[styles.toolbar, layout !== "phone" && styles.toolbarWide]}>
          <View style={styles.nav}>
            <Choices value={view} onChange={(next) => { setView(next); setOpened(null); setFiltersOpen(false); }} />
            {!isHeroView && (
              <View style={styles.size} testID="popularity-sizes">
                <PopularitySelect label="Размер состава" value={lineupSize} options={lineupSizes} onChange={(next) => {
                  setLineupSize(next); setOpened(null);
                }} testID="popularity-size" />
              </View>
            )}
          </View>
          <View style={[styles.searchBar, layout !== "phone" && styles.searchBarWide]}>
            <TextInput
              accessibilityLabel="Поиск по героям"
              autoCorrect={false}
              onChangeText={setQuery}
              placeholder={isHeroView ? "Найти героя" : "Герой в составе"}
              placeholderTextColor={colors.muted}
              value={query}
              style={styles.search}
            />
            {(isHeroView || isCampaign) && (
              <Pressable
                ref={filterTrigger}
                accessibilityRole="button"
                accessibilityState={{ expanded: filtersOpen }}
                aria-expanded={filtersOpen}
                aria-controls={filtersOpen ? "popularity-filters" : undefined}
                onPress={() => setFiltersOpen((open) => !open)}
                style={[styles.choice, styles.filterButton, filtersOpen && styles.activeChoice]}
              >
                <Text style={styles.choiceText}>Фильтры</Text>
                <Chevron direction={filtersOpen ? "up" : "down"} />
              </Pressable>
            )}
          </View>
        </View>
        {filtersOpen && (
          <PopularityFilters campaign={isCampaign} role={isHeroView ? role : null} roles={roles} bounds={bounds}
            anchor={filterPanel} narrow={available < 352} extraNarrow={extraNarrow} stacked={stackFilters} wide={layout !== "phone"}
            onApply={applyFilters} onReset={() => {
              if (isCampaign) clearRange();
              else changeRole("all");
              closeFilters();
            }} />
        )}
      </View>

      <View style={[styles.results, stackFilters && styles.stackedResults]} testID="popularity-table">
        <View style={styles.context}>
          {(isCampaign || showRole) && (
            <View style={styles.scope}>
              {isCampaign && (showRange
                ? <ActiveFilter name={formatBounds(bounds)} onRemove={clearRange} />
                : <Text style={styles.caption}>Все этапы</Text>)}
              {showRole && <ActiveFilter name={roleNames.get(role) ?? role} onRemove={() => changeRole("all")} />}
            </View>
          )}
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: helpOpen }} aria-expanded={helpOpen} onPress={() => setHelpOpen((open) => !open)} style={styles.help}>
            <Chevron direction={helpOpen ? "down" : "right"} />
            <Text style={styles.caption}>Как считаются показатели</Text>
          </Pressable>
        </View>
        {!isCampaign && <Text style={styles.notice}>Данные о других режимах неполные. Рейтинг учитывает только собранные проходки.</Text>}
        {totalReports > 0 && totalReports < 20 && (
          <Text style={styles.notice}>В выборке меньше 20 проходок. Рейтинг может сильно меняться от нескольких новых боёв.</Text>
        )}
        {helpOpen && (
          <View style={styles.helpContent}>
            <Text style={styles.copy}>Проходки — сколько победных проходок было с {itemWith}. Повторные прохождения учитываются.</Text>
            <Text style={styles.copy}>Разные уровни — сколько разных уровней прошли с {itemWith}. Каждый уровень считается один раз.</Text>
            {kind === "teams" && <Text style={styles.caption}>В пятёрках учитывается набор героев без позиций.</Text>}
            {kind === "cores" && <Text style={styles.caption}>Тройка может повторяться в разных пятёрках. Позиции героев не учитываются.</Text>}
          </View>
        )}
        <View style={styles.columns} testID="popularity-sort">
          <Text style={[styles.rank, !isHeroView && styles.lineupRank, styles.columnLabel]}>#</Text>
          <Text style={[styles.itemColumn, styles.columnLabel]}>{isHeroView ? "Герой" : "Состав"}</Text>
          {isHeroView && layout === "desktop" && <Text style={[styles.roleColumn, styles.columnLabel]}>Роль</Text>}
          <SortButton metric="reports" layout={layout} extraNarrow={extraNarrow} active={sort === "reports"} onPress={setSort} />
          <SortButton metric="stages" layout={layout} extraNarrow={extraNarrow} active={sort === "stages"} onPress={setSort} />
        </View>
        <View style={styles.entries} key={windowRowsEnabled ? JSON.stringify([mode, range, kind, role, sort, query, layout, extraNarrow]) : undefined}>
          {windowRowsEnabled ? Array.from({ length: Math.ceil(matching.length / rowsPerWindow) }, (_, index) => {
            const start = index * rowsPerWindow;
            const windowRows = matching.slice(start, start + rowsPerWindow);
            // Preserve the expanded block's height even when touch scrolling
            // moves focus away from the open entry.
            const expanded = layout === "phone" && selectedKey !== null &&
              windowRows.some(({ row }) => row.key === selectedKey);
            return (
              <RankingWindow key={start} keepMounted={start === 0 || expanded} getScrollRoot={getScrollRoot}
                estimatedHeight={windowRows.length * (layout === "desktop" ? 58 : 45)}
                renderRows={() => windowRows.map(renderRow)} />
            );
          }) : matching.map(renderRow)}
        </View>
        {matching.length === 0 && (
          <Text style={styles.empty}>
            {totalReports ? "По этому запросу ничего не найдено." : "В выбранном диапазоне нет проходок."}
          </Text>
        )}

      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { padding: 10, borderWidth: 1, borderColor: colors.line, borderRadius: 16, backgroundColor: colors.surface, minWidth: 0 },
  narrowPanel: { paddingHorizontal: 6 },
  heading: { flex: 1, minWidth: 0, fontSize: 18, lineHeight: 23, fontWeight: "800", color: colors.ink },
  caption: { fontSize: 13, lineHeight: 18, color: colors.muted },
  copy: { fontSize: 14, lineHeight: 20, color: colors.muted },
  nativeBackdrop: { ...StyleSheet.absoluteFill, zIndex: 1 },
  controls: { zIndex: 2, position: "relative", gap: 7 },
  intro: { flexDirection: "row", alignItems: "center", gap: 8 },
  mode: { width: 112 },
  toolbar: { gap: 6 },
  toolbarWide: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  nav: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 6 },
  size: { width: 76 },
  choices: { flexDirection: "row", alignItems: "center", gap: 3, backgroundColor: colors.detail, borderRadius: 9, padding: 2 },
  choice: { alignItems: "center", justifyContent: "center", minHeight: 44, borderRadius: 8, paddingHorizontal: 7, borderWidth: 1, borderColor: colors.controlBorder, backgroundColor: colors.field },
  activeChoice: { borderColor: colors.accent, backgroundColor: colors.selected },
  choiceText: { color: colors.ink, fontWeight: "700", fontSize: 13 },
  searchBar: { flexDirection: "row", alignItems: "center", gap: 8 },
  searchBarWide: { flex: 1, maxWidth: 410 },
  search: { flex: 1, minWidth: 0, minHeight: 44, borderWidth: 1, borderColor: colors.controlBorder, borderRadius: 8, backgroundColor: colors.field, color: colors.ink, paddingHorizontal: 9, paddingVertical: 6, fontSize: 16 },
  filterButton: { flexDirection: "row", gap: 4 },
  results: { minHeight: 215 },
  stackedResults: { minHeight: 252 },
  context: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 5, marginTop: 2 },
  scope: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 5, minHeight: 44 },
  chip: { flexDirection: "row", gap: 5 },
  notice: { color: colors.warning, backgroundColor: colors.selected, padding: 6, borderRadius: 6, fontSize: 12, lineHeight: 17, marginTop: 4 },
  columns: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 1, borderBottomWidth: 1, borderColor: colors.line },
  columnLabel: { fontSize: 12, lineHeight: 16, color: colors.muted, fontWeight: "600" },
  itemColumn: { flex: 1, minWidth: 0 },
  roleColumn: { width: 122, fontSize: 13, color: colors.muted, paddingLeft: 4 },
  sort: { minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 2 },
  metricLabel: { flexShrink: 1, textAlign: "right" },
  entries: { minWidth: 0 },
  entry: { flexDirection: "row", alignItems: "center", gap: 4, minHeight: 44, paddingHorizontal: 1, borderBottomWidth: 1, borderColor: colors.line },
  selectedEntry: { backgroundColor: colors.detail },
  identity: { flex: 1, minWidth: 0, minHeight: 44, flexDirection: "row", alignItems: "center", gap: 4, paddingVertical: 3 },
  lineupRank: { width: 34 },
  rank: { width: 23, fontVariant: ["tabular-nums"], color: colors.muted, fontSize: 12 },
  entryName: { flexShrink: 1, minWidth: 0, color: colors.ink, fontSize: 14, fontWeight: "700", lineHeight: 18 },
  metric: { width: 64 },
  smallMetric: { width: 57 },
  tabletMetric: { width: 104 },
  desktopMetric: { width: 124 },
  count: { textAlign: "right", color: colors.ink, fontSize: 14, fontVariant: ["tabular-nums"] },
  emphasis: { color: colors.accent, fontWeight: "800" },
  lineup: { flexDirection: "row", flexWrap: "wrap", gap: 3, flexShrink: 1, minWidth: 0 },
  wideLineup: { flex: 1, gap: 8, alignItems: "flex-start" },
  lineupMember: { alignItems: "flex-start" },
  namedMember: { flex: 1, minWidth: 0, maxWidth: 111, gap: 3 },
  lineupName: { fontSize: 12, lineHeight: 15, color: colors.ink, fontWeight: "600", flexShrink: 1 },
  detailRoster: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  detailMember: { flexDirection: "row", alignItems: "center", gap: 4 },
  help: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 5, minHeight: 44 },
  helpContent: { gap: 5, paddingBottom: 5 },
  empty: { color: colors.muted, fontSize: 14, paddingVertical: 8 },
});
