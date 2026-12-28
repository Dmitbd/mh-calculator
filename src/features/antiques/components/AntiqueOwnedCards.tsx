import { StyleSheet, Text, TextInput, View } from "react-native";

import { antiqueResourceCatalog } from "@/features/game-data/antiques";

import { calculatorColors, calculatorStyles } from "@/shared/ui/calculatorStyles";
import { AntiqueResourceIcon } from "./AntiqueResourceIcon";

type AntiqueOwnedCardsProps = {
  ownedTempleMaps: number;
  ownedTombMaps: number;
  onChangeOwnedTempleMaps: (text: string) => void;
  onChangeOwnedTombMaps: (text: string) => void;
};

type OwnedCardFieldProps = {
  accessibilityLabel: string;
  value: number;
  resource:
    | typeof antiqueResourceCatalog.tombMap
    | typeof antiqueResourceCatalog.templeMap;
  onChangeText: (text: string) => void;
};

function OwnedCardField({
  accessibilityLabel,
  value,
  resource,
  onChangeText,
}: OwnedCardFieldProps) {
  return (
    <View style={calculatorStyles.field}>
      <View style={styles.fieldHeader}>
        <AntiqueResourceIcon resource={resource} size={38} />
        <Text style={styles.fieldLabel}>{resource.label}</Text>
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

export function AntiqueOwnedCards({
  ownedTempleMaps,
  ownedTombMaps,
  onChangeOwnedTempleMaps,
  onChangeOwnedTombMaps,
}: AntiqueOwnedCardsProps) {
  return (
    <View style={calculatorStyles.card}>
      <Text style={calculatorStyles.title}>Мои карты</Text>
      <Text style={calculatorStyles.description}>
        Добавьте карты, которые уже есть в инвентаре.
      </Text>
      <View style={calculatorStyles.fields}>
        <OwnedCardField
          accessibilityLabel="Количество своих карт гробницы"
          resource={antiqueResourceCatalog.tombMap}
          value={ownedTombMaps}
          onChangeText={onChangeOwnedTombMaps}
        />
        <OwnedCardField
          accessibilityLabel="Количество своих карт храма"
          resource={antiqueResourceCatalog.templeMap}
          value={ownedTempleMaps}
          onChangeText={onChangeOwnedTempleMaps}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fieldHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  fieldLabel: {
    minWidth: 0,
    flexShrink: 1,
    color: calculatorColors.label,
    fontSize: 14,
    fontWeight: "700",
  },
});
