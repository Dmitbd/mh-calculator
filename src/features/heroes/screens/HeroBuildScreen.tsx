import { useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  DivinitySkillLoadoutSection,
  getBuildSetFromSnapshot,
  getHeroBuildSupabaseClient,
  type HeroBuildTabPath,
} from "@/features/builds";
import {
  getCurrentAdminSession,
  type AdminSession,
} from "@/features/auth";
import {
  weaponAwakeningCombos,
  resolveWeaponAwakeningBonuses,
} from "@/features/game-data/weapon-awakening";
import {
  divinityBranches,
  divinitySkills,
} from "@/features/game-data/divinity";
import {
  getHeroById,
  getHeroBuildSet,
  getBuildAtPath,
  getTabByPath,
  sortBuildTabs,
} from "@/features/game-data/heroes";

import { ScreenHeader, SCREEN_HEADER_HEIGHT } from "@/shared/ui/ScreenHeader";
import { ScreenLoader } from "@/shared/ui/ScreenLoader";
import { useCriticalImagePreload } from "@/shared/lib/imagePreload";
import { StatusToast } from "@/shared/ui/StatusToast";
import { useHeroBuildSource } from "../hooks/useHeroBuildSource";

import { HeroMetadataRow } from "../components/HeroMetadataRow";
import { HeroBuildBranchSection } from "../components/hero-build/HeroBuildBranchSection";
import { HeroBuildEquipmentSection } from "../components/hero-build/HeroBuildEquipmentSection";
import { HeroBuildTabsSection } from "../components/hero-build/HeroBuildTabsSection";
import { HeroBuildWeaponAwakeningSection } from "../components/hero-build/HeroBuildWeaponAwakeningSection";
import { resolveHeroBuildTabs } from "../model/heroBuildLoading";
import { getHeroBuildTabViewModel } from "../model/heroBuildTabs";
import { mapBuildToView } from "../utils/mapBuildToView";
import { getHeroMetadataImageSources } from "../utils/heroCriticalImages";

const SCREEN_PADDING = 20;
type HeroBuildScreenProps = {
  /** Id героя из роута */
  heroId: string;
  initialAdminSession?: AdminSession | null;
};

/** Read-only экран билда героя: вёрстка branch-builder без редактирования */
export function HeroBuildScreen(props: HeroBuildScreenProps) {
  return <HeroBuildContent key={props.heroId} {...props} />;
}

function HeroBuildContent({
  heroId,
  initialAdminSession,
}: HeroBuildScreenProps) {
  const { top, bottom } = useSafeAreaInsets();
  const router = useRouter();

  const hero = getHeroById(heroId);
  const criticalImageSources = useMemo(
    () => (hero ? getHeroMetadataImageSources(hero) : []),
    [hero],
  );
  const criticalImagesReady = useCriticalImagePreload(criticalImageSources, {
    enabled: Boolean(hero),
    readinessKey: heroId,
  });
  const selectBuild = useCallback(
    (source: Parameters<typeof getBuildSetFromSnapshot>[0]) =>
      getBuildSetFromSnapshot(source, heroId),
    [heroId],
  );
  const { resource, notice } = useHeroBuildSource(
    getHeroBuildSet(heroId),
    selectBuild,
    heroId,
  );
  const [selectedPath, setSelectedPath] = useState<HeroBuildTabPath>([]);
  const [adminSession, setAdminSession] = useState<AdminSession | null>(
    initialAdminSession ?? null,
  );
  const [isAuthChecked, setIsAuthChecked] = useState(
    initialAdminSession !== undefined,
  );

  useEffect(() => {
    if (initialAdminSession !== undefined) {
      return;
    }

    const client = getHeroBuildSupabaseClient();

    if (!client) {
      setIsAuthChecked(true);
      return;
    }

    let isMounted = true;

    void getCurrentAdminSession(client)
      .then((session) => {
        if (isMounted) {
          setAdminSession(session);
          setIsAuthChecked(true);
        }
      })
      .catch(() => {
        if (isMounted) {
          setAdminSession(null);
          setIsAuthChecked(true);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [initialAdminSession]);

  const isBuildLoading = resource.source === "checking";
  const { activePath, sortedTabs } = useMemo(
    () => resolveHeroBuildTabs(resource.data, selectedPath),
    [resource.data, selectedPath],
  );

  const build = getBuildAtPath(sortedTabs, activePath);
  const view = useMemo(() => (build ? mapBuildToView(build) : null), [build]);
  const {
    activeChildId,
    activeTopId,
    childFolderTabs,
    topFolderTabs,
  } = useMemo(
    () => getHeroBuildTabViewModel(sortedTabs, activePath),
    [activePath, sortedTabs],
  );

  const weaponAwakeningBonuses = useMemo(
    () =>
      view
        ? resolveWeaponAwakeningBonuses({
            hero,
            selections: view.weaponAwakeningSelections,
            combosData: weaponAwakeningCombos,
          })
        : [],
    [hero, view],
  );

  const handleSelectTopTab = (tabId: string) => {
    const tab = getTabByPath(sortedTabs, [tabId]);

    if (!tab) {
      return;
    }

    if (tab.kind === "group" && tab.children && tab.children.length > 0) {
      const firstChild = sortBuildTabs(tab.children)[0];
      setSelectedPath([tabId, firstChild.id]);
      return;
    }

    setSelectedPath([tabId]);
  };

  const handleSelectChildTab = (tabId: string) => {
    if (activeTopId) setSelectedPath([activeTopId, tabId]);
  };

  const handleEditBuild = () => {
    router.push({
      pathname: "/admin/branch-builder",
      params: { heroId, mode: "edit" },
    });
  };

  const contentPadding = {
    paddingTop: SCREEN_HEADER_HEIGHT + top + 10,
    paddingBottom: SCREEN_PADDING + bottom,
  };
  const isInitialContentLoading = isBuildLoading || !criticalImagesReady;

  if (!hero) {
    return (
      <View style={styles.screen}>
        <ScreenHeader title="Герой" fallbackHref="/heroes" />
        <View style={[styles.placeholderWrapper, contentPadding]}>
          <Text style={styles.placeholderText}>Герой не найден.</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <ScreenHeader title={hero.name.ru} fallbackHref="/heroes" />
      <ScrollView
        contentContainerStyle={[styles.container, contentPadding]}
      >
        {isInitialContentLoading ? (
          <ScreenLoader label="Загружаем билд" />
        ) : (
          <>
            <View style={styles.section}>
              <HeroMetadataRow hero={hero} />
            </View>

            {isAuthChecked && adminSession ? (
              <View style={[styles.section, styles.adminActions]}>
                <Pressable
                  accessibilityRole="button"
                  onPress={handleEditBuild}
                  style={[styles.adminButton, styles.secondaryAdminButton]}
                >
                  <Text
                    style={[
                      styles.adminButtonText,
                      styles.secondaryAdminButtonText,
                    ]}
                  >
                    Редактировать
                  </Text>
                </Pressable>
              </View>
            ) : null}

            {sortedTabs.length > 0 ? (
              <View style={styles.section}>
                <HeroBuildTabsSection
                  childTabs={childFolderTabs}
                  onSelectChildTab={handleSelectChildTab}
                  onSelectTab={handleSelectTopTab}
                  selectedChildTabId={activeChildId}
                  selectedTabId={activeTopId}
                  tabs={topFolderTabs}
                />
              </View>
            ) : null}

            {view ? (
              <>
                <View style={styles.section}>
                  <HeroBuildEquipmentSection
                    artifactIds={view.artifactIds}
                    runeIds={view.runeIds}
                  />
                </View>

                <View style={styles.section}>
                  <HeroBuildWeaponAwakeningSection
                    bonuses={weaponAwakeningBonuses}
                    selections={view.weaponAwakeningSelections}
                  />
                </View>

                <View style={styles.section}>
                  <DivinitySkillLoadoutSection
                    awakenedEnabled={hasVisibleAwakenedSkills(
                      view.divinitySkills.awakened,
                    )}
                    awakenedSkillIds={
                      hasVisibleAwakenedSkills(view.divinitySkills.awakened)
                        ? view.divinitySkills.awakened
                        : []
                    }
                    baseSkillIds={view.divinitySkills.base}
                    branches={divinityBranches}
                    readOnly
                    skills={divinitySkills}
                  />
                </View>

                <View style={styles.section}>
                  <HeroBuildBranchSection view={view} />
                </View>
              </>
            ) : (
              <View style={styles.placeholderCard}>
                <Text style={styles.placeholderText}>
                  Билд для этого режима ещё не готов.
                </Text>
              </View>
            )}
          </>
        )}
      </ScrollView>
      {notice ? <StatusToast {...notice} bottomInset={bottom} /> : null}
    </View>
  );
}

function hasVisibleAwakenedSkills(
  skillIds: readonly (string | null)[] | undefined,
): skillIds is readonly string[] {
  return Boolean(skillIds?.some((skillId) => Boolean(skillId)));
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#140d0b",
  },
  container: {
    flexGrow: 1,
    gap: 32,
    paddingHorizontal: SCREEN_PADDING,
  },
  section: {
    width: "100%",
  },
  adminActions: {
    flexDirection: "row",
    gap: 10,
  },
  adminButton: {
    minHeight: 44,
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
    paddingHorizontal: 14,
  },
  adminButtonText: {
    color: "#fff8e8",
    fontSize: 15,
    fontWeight: "900",
  },
  secondaryAdminButton: {
    borderWidth: 1,
    borderColor: "#8a6a44",
    backgroundColor: "#2c2118",
  },
  secondaryAdminButtonText: {
    color: "#f6d59a",
  },
  placeholderWrapper: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: SCREEN_PADDING,
  },
  placeholderCard: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#3a2a1d",
    backgroundColor: "#1d130f",
    paddingHorizontal: 16,
    paddingVertical: 24,
  },
  placeholderText: {
    color: "#d7c19a",
    fontSize: 15,
    fontWeight: "600",
    textAlign: "center",
  },
});
