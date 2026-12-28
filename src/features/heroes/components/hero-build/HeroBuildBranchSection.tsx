import { StyleSheet, Text, View } from "react-native";

import { BranchBuilderGrid } from "@/features/builds";
import { BRANCH_TREE_NODE_STAGE_HEIGHT, BRANCH_TREE_ROW_GAP } from "@/shared/ui/BranchTreeGrid";
import { useNearViewport } from "@/shared/ui/useNearViewport";
import {
  divinityBranches,
  divinitySkills,
  divinityTreeTemplate,
  type BranchColumn,
} from "@/features/game-data/divinity";
import type { BranchBuildViewModel } from "../../utils/mapBuildToView";

const columns: BranchColumn[] = [
  { id: "left", label: "левая", isMain: false },
  { id: "center", label: "центр", isMain: true },
  { id: "right", label: "правая", isMain: false },
];

type HeroBuildBranchSectionProps = {
  view: BranchBuildViewModel;
};

// The tree is the final section. Reserve at least the node stages and row gaps
// so the user can fling past the preceding sections before the tree mounts.
const reservedHeight =
  new Set(divinityTreeTemplate.map(({ level }) => level)).size *
  (BRANCH_TREE_NODE_STAGE_HEIGHT + BRANCH_TREE_ROW_GAP);

export function HeroBuildBranchSection({ view }: HeroBuildBranchSectionProps) {
  const { ref, ready } = useNearViewport();

  return (
    <View ref={ref} style={styles.wrapper}>
      <Text style={styles.label}>Ветка</Text>
      {ready ? (
        <BranchBuilderGrid
          branches={divinityBranches}
          columns={columns}
          progressLevels={view.progressLevels}
          readOnly
          selectedBranches={view.selectedBranches}
          selectedMajorSkills={view.selectedMajorSkills}
          skillCatalog={divinitySkills}
          skills={divinitySkills}
          template={divinityTreeTemplate}
        />
      ) : <View style={{ height: reservedHeight }} />}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: 8,
  },
  label: {
    color: "#d6c2a4",
    fontSize: 13,
    fontWeight: "800",
    textTransform: "uppercase",
  },
});
