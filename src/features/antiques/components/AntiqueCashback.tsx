import { StyleSheet, Text, View } from "react-native";

import { antiqueResourceCatalog } from "@/features/game-data/antiques";

import type { AntiqueCashback as AntiqueCashbackValue } from "../model/types";
import { calculatorColors, calculatorStyles } from "@/shared/ui/calculatorStyles";
import { AntiqueResourceIcon } from "./AntiqueResourceIcon";

type AntiqueCashbackProps = {
  cashback: AntiqueCashbackValue;
};

export function AntiqueCashback({ cashback }: AntiqueCashbackProps) {
  const resources = [
    { resource: antiqueResourceCatalog.tombMap, value: cashback.tombMaps },
    { resource: antiqueResourceCatalog.templeMap, value: cashback.templeMaps },
    {
      resource: antiqueResourceCatalog.legendaryChestFragments,
      value: cashback.legendaryChestFragments,
    },
    {
      resource: antiqueResourceCatalog.mythicChestFragments,
      value: cashback.mythicChestFragments,
    },
  ];

  return (
    <View style={calculatorStyles.card}>
      <Text style={calculatorStyles.title}>Кешбэк</Text>
      <Text style={styles.description}>Ресурсы из открытых сундуков</Text>
      <View style={styles.grid}>
        {resources.map(({ resource, value }) => (
          <View
            key={resource.kind}
            accessible
            accessibilityLabel={`Кешбэк — ${resource.label}: ${value}`}
            style={styles.resource}
          >
            <AntiqueResourceIcon resource={resource} size={42} />
            <Text numberOfLines={2} style={styles.resourceLabel}>
              {resource.label}
            </Text>
            <Text style={styles.value}>{value}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  description: {
    color: calculatorColors.muted,
    fontSize: 13,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  resource: {
    minWidth: 128,
    flex: 1,
    alignItems: "center",
    borderRadius: 16,
    backgroundColor: calculatorColors.inset,
    padding: 12,
    gap: 7,
  },
  resourceLabel: {
    minHeight: 34,
    color: "#d7c19a",
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 16,
    textAlign: "center",
  },
  value: {
    color: calculatorColors.accent,
    fontSize: 24,
    fontWeight: "800",
  },
});
