import { StyleSheet, Text, TextInput, View } from "react-native";

import {
  summonRivalryResourceCatalog,
  type SummonRivalryResourceMetadata,
} from "@/features/game-data/summon-rivalry";

import { calculatorColors, calculatorStyles } from "@/shared/ui/calculatorStyles";
import { SummonResourceIcon } from "./SummonResourceIcon";

type SummonOwnedResourcesProps = {
  ownedCommonScrolls: number;
  ownedLimitedScrolls: number;
  ownedFactionScrolls: number;
  ownedFateCrystals: number;
  onChangeOwnedCommonScrolls: (text: string) => void;
  onChangeOwnedLimitedScrolls: (text: string) => void;
  onChangeOwnedFactionScrolls: (text: string) => void;
  onChangeOwnedFateCrystals: (text: string) => void;
};

type ResourceFieldProps = {
  accessibilityLabel: string;
  value: number;
  resource: SummonRivalryResourceMetadata;
  onChangeText: (text: string) => void;
};

function ResourceField({
  accessibilityLabel,
  value,
  resource,
  onChangeText,
}: ResourceFieldProps) {
  return (
    <View style={calculatorStyles.field}>
      <View style={styles.fieldHeader}>
        <SummonResourceIcon resource={resource} size={42} />
        <Text numberOfLines={2} style={styles.fieldLabel}>
          {resource.label}
        </Text>
      </View>
      <TextInput
        accessibilityLabel={accessibilityLabel}
        keyboardType="number-pad"
        onChangeText={onChangeText}
        selectTextOnFocus
        style={calculatorStyles.input}
        value={String(value)}
      />
    </View>
  );
}

export function SummonOwnedResources({
  ownedCommonScrolls,
  ownedLimitedScrolls,
  ownedFactionScrolls,
  ownedFateCrystals,
  onChangeOwnedCommonScrolls,
  onChangeOwnedLimitedScrolls,
  onChangeOwnedFactionScrolls,
  onChangeOwnedFateCrystals,
}: SummonOwnedResourcesProps) {
  return (
    <View style={calculatorStyles.card}>
      <Text style={calculatorStyles.title}>Мои ресурсы</Text>
      <Text style={calculatorStyles.description}>
        Укажите ресурсы, которые уже есть в инвентаре.
      </Text>
      <View style={calculatorStyles.fields}>
        <ResourceField
          accessibilityLabel="Количество свитков обычного призыва"
          onChangeText={onChangeOwnedCommonScrolls}
          resource={summonRivalryResourceCatalog.commonScroll}
          value={ownedCommonScrolls}
        />
        <ResourceField
          accessibilityLabel="Количество свитков ограниченного призыва"
          onChangeText={onChangeOwnedLimitedScrolls}
          resource={summonRivalryResourceCatalog.limitedScroll}
          value={ownedLimitedScrolls}
        />
        <ResourceField
          accessibilityLabel="Количество свитков призыва фракции"
          onChangeText={onChangeOwnedFactionScrolls}
          resource={summonRivalryResourceCatalog.factionScroll}
          value={ownedFactionScrolls}
        />
        <ResourceField
          accessibilityLabel="Количество кристаллов судьбы"
          onChangeText={onChangeOwnedFateCrystals}
          resource={summonRivalryResourceCatalog.fateCrystal}
          value={ownedFateCrystals}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fieldHeader: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  fieldLabel: {
    minWidth: 0,
    flexShrink: 1,
    color: calculatorColors.label,
    fontSize: 13,
    fontWeight: "700",
  },
});
