import { useMemo, useState } from "react";
import { router } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { loadHeroBuildSnapshotFallback } from "@/features/builds";
import { useHeroBuildSource } from "../hooks/useHeroBuildSource";
import { StatusToast } from "@/shared/ui/StatusToast";
import { heroes, heroesWithBuilds } from "@/features/game-data/heroes";
import { HeroListCard } from "@/features/heroes/components/HeroListCard";
import { HeroListFiltersPanel } from "@/features/heroes/components/HeroListFiltersPanel";
import {
  EMPTY_HERO_LIST_FILTERS,
  filterHeroes,
} from "@/features/heroes/utils/heroListFilters";
import { groupHeroesByZone } from "@/features/heroes/utils/heroListGrouping";
import { getHeroCatalogCriticalImageSources } from "@/features/heroes/utils/heroCriticalImages";

import { useCriticalImagePreload } from "@/shared/lib/imagePreload";
import { ScreenHeader, SCREEN_HEADER_HEIGHT } from "@/shared/ui/ScreenHeader";
import { ScreenLoader } from "@/shared/ui/ScreenLoader";

const SCREEN_PADDING = 24;
const localHeroIds = heroesWithBuilds.map(({ id }) => id);

function selectHeroIds(snapshot: Awaited<ReturnType<typeof loadHeroBuildSnapshotFallback>>) {
  return snapshot.snapshot.heroBuilds.map(({ heroId }) => heroId);
}

/** Экран выбора героя — фильтруемый список героев с готовыми билдами */
export function HeroSelectScreen() {
  const { top, bottom } = useSafeAreaInsets();
  const [filters, setFilters] = useState(EMPTY_HERO_LIST_FILTERS);
  const { resource: heroBuildsSource, notice, retry } = useHeroBuildSource(
    localHeroIds,
    selectHeroIds,
  );

  const zoneGroups = useMemo(() => {
    const buildReadyHeroIds = new Set(heroBuildsSource.data ?? []);
    const buildReadyHeroes = heroes.filter((hero) => buildReadyHeroIds.has(hero.id));
    const filtered = filterHeroes(buildReadyHeroes, filters);
    return groupHeroesByZone(filtered);
  }, [heroBuildsSource.data, filters]);
  const criticalImageSources = useMemo(
    () =>
      getHeroCatalogCriticalImageSources(
        zoneGroups.flatMap((group) => group.heroes),
      ),
    [zoneGroups],
  );

  const criticalImagesReady = useCriticalImagePreload(criticalImageSources, {
    enabled: heroBuildsSource.source !== "checking",
    readinessKey: heroBuildsSource.source,
    resetOnReadinessKeyChange: false,
  });
  const isInitialContentLoading =
    heroBuildsSource.source === "checking" || !criticalImagesReady;

  const openHero = (heroId: string) => {
    router.push({ pathname: "/heroes/[heroId]", params: { heroId } });
  };

  return (
    <View style={styles.screen}>
      <ScreenHeader title="Билды героев" fallbackHref="/" />
      <ScrollView
        contentContainerStyle={[
          styles.container,
          {
            paddingTop: SCREEN_HEADER_HEIGHT + top + 10,
            paddingBottom: SCREEN_PADDING + bottom,
          },
        ]}
      >
        <View style={styles.buildNotice}>
          <Text style={styles.buildNoticeText}>
            Используйте билды как отправную точку, а не как строгую инструкцию.
            Адаптируйте их под конкретную ситуацию.
          </Text>
        </View>

        {isInitialContentLoading ? null : (
          <HeroListFiltersPanel filters={filters} onChange={setFilters} />
        )}

        {isInitialContentLoading ? (
          <ScreenLoader
            label={
              heroBuildsSource.source === "checking"
                ? "Загружаем билды"
                : "Подготавливаем иконки"
            }
          />
        ) : null}

        {!isInitialContentLoading && retry ? (
          <Pressable
            accessibilityRole="button"
            onPress={retry}
            style={styles.retryButton}
          >
            <Text style={styles.retryText}>Повторить</Text>
          </Pressable>
        ) : null}

        {isInitialContentLoading ? null : zoneGroups.length > 0 ? (
          zoneGroups.map((group) => (
            <View key={group.zoneId} style={styles.zone}>
              <Text style={styles.zoneTitle}>{group.title}</Text>
              <View style={styles.zoneList}>
                {group.heroes.map((hero) => (
                  <HeroListCard hero={hero} key={hero.id} onPress={openHero} />
                ))}
              </View>
            </View>
          ))
        ) : (
          <View style={styles.emptyState}>
            <Text style={styles.emptyText}>
              Нет героев с готовыми билдами по выбранным фильтрам.
            </Text>
          </View>
        )}
      </ScrollView>
      {notice ? <StatusToast {...notice} bottomInset={bottom} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#140d0b",
  },
  container: {
    flexGrow: 1,
    gap: 20,
    paddingHorizontal: SCREEN_PADDING,
  },
  buildNotice: {
    borderRadius: 12,
    borderWidth: 1,
    borderLeftWidth: 3,
    borderColor: "#5a412b",
    borderLeftColor: "#caa877",
    backgroundColor: "#1d130f",
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  buildNoticeText: {
    color: "#d7c19a",
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 20,
  },
  zone: {
    gap: 10,
  },
  zoneTitle: {
    color: "#caa877",
    fontSize: 14,
    fontWeight: "800",
    textTransform: "uppercase",
  },
  zoneList: {
    gap: 12,
  },
  emptyState: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#3a2a1d",
    backgroundColor: "#1d130f",
    paddingHorizontal: 16,
    paddingVertical: 24,
  },
  emptyText: {
    color: "#d7c19a",
    fontSize: 15,
    fontWeight: "600",
    textAlign: "center",
  },
  retryButton: {
    minHeight: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#8a6a44",
    backgroundColor: "#2c2118",
    paddingHorizontal: 18,
  },
  retryText: {
    color: "#f6d59a",
    fontSize: 14,
    fontWeight: "900",
  },
});
