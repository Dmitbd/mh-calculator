import {
  filterTabsWithReadyBuilds,
  getBuildAtPath,
  getDefaultTabPath,
} from "@/features/game-data/heroes";
import type { HeroBuildSet, HeroBuildTabPath } from "@/features/builds";

/** Keep a user's valid selection when the server replaces the provisional snapshot. */
export function resolveHeroBuildTabs(
  buildSet: HeroBuildSet | null,
  selectedPath: HeroBuildTabPath,
) {
  const sortedTabs = buildSet ? filterTabsWithReadyBuilds(buildSet.tabs) : [];
  const activePath = getBuildAtPath(sortedTabs, selectedPath)
    ? selectedPath
    : getDefaultTabPath(sortedTabs);
  return { activePath, sortedTabs };
}
