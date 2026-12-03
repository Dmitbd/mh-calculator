import { useState, type CSSProperties, type Ref } from "react";
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { latestCampaignChapter } from "../data/reports";
import { campaignStageLimit, parseRange, type StageRange } from "../model/popularity";

import { colors } from "./popularityColors";

export type Option<T extends string> = { value: T; label: string };
export type StageBounds = { from: string; to: string };

const lastStagePlaceholder = latestCampaignChapter > 0 ? `${latestCampaignChapter}-${campaignStageLimit}` : undefined;

export function Chevron({ direction = "down", testID }: {
  direction?: "down" | "right" | "up";
  testID?: string;
}) {
  return (
    <View pointerEvents="none" style={styles.chevronBox} testID={testID}>
      <View style={[styles.chevron, direction === "right" && styles.chevronRight, direction === "up" && styles.chevronUp]} />
    </View>
  );
}

export function PopularitySelect<T extends string>({
  label, value, options, onChange, testID,
}: {
  label: string;
  value: T;
  options: readonly Option<T>[];
  onChange: (choice: T) => void;
  testID?: string;
}) {
  const [open, setOpen] = useState(false);
  const title = options.find((option) => option.value === value)?.label;

  if (Platform.OS === "web") {
    return (
      <View style={styles.selectWrapper}>
        <select
          aria-label={label}
          data-testid={testID}
          value={value}
          onChange={({ currentTarget }) => {
            const option = options.find((item) => item.value === currentTarget.value);
            if (option) onChange(option.value);
          }}
          style={webSelect}
        >
          {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
        <View pointerEvents="none" style={styles.selectChevron}>
          <Chevron testID={testID && `${testID}-chevron`} />
        </View>
      </View>
    );
  }

  const close = () => setOpen(false);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${title}`}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(true)}
        style={styles.nativeSelect}
        testID={testID}
      >
        <Text style={styles.selectText}>{title}</Text>
        <Chevron testID={testID && `${testID}-chevron`} />
      </Pressable>
      {open && (
        <Modal transparent animationType="none" onRequestClose={close}>
          <View style={styles.modal}>
            <View accessibilityViewIsModal style={styles.dialog}>
              <Text accessibilityRole="header" style={styles.label}>{label}</Text>
              <ScrollView style={styles.options}>
                {options.map((option) => (
                  <Pressable
                    key={option.value}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: option.value === value }}
                    onPress={() => { onChange(option.value); close(); }}
                    style={[styles.option, option.value === value && styles.selected]}
                  >
                    <Text style={styles.selectText}>{option.label}</Text>
                  </Pressable>
                ))}
              </ScrollView>
              <Pressable accessibilityRole="button" onPress={close} style={styles.option}>
                <Text style={styles.buttonText}>Закрыть</Text>
              </Pressable>
            </View>
          </View>
        </Modal>
      )}
    </>
  );
}

export function PopularityFilters({
  anchor, campaign, role, roles, bounds, narrow, extraNarrow, stacked, wide, onApply, onReset,
}: {
  anchor: Ref<View>;
  campaign: boolean;
  role: string | null;
  roles: readonly Option<string>[];
  bounds: StageBounds;
  narrow: boolean;
  extraNarrow: boolean;
  stacked: boolean;
  wide: boolean;
  onApply: (bounds: StageBounds, range: StageRange | null, role: string | null) => void;
  onReset: () => void;
}) {
  const [draft, setDraft] = useState(bounds);
  const [draftRole, setDraftRole] = useState(role);
  const [error, setError] = useState("");
  const inputStyle = [styles.stageInput, narrow && styles.stageInputNarrow, extraNarrow && styles.stageInputSmall];

  function apply() {
    if (!campaign) {
      onApply(bounds, null, draftRole);
      return;
    }
    const next = { from: draft.from.trim(), to: draft.to.trim() };
    const result = parseRange(next.from, next.to);
    if (!result.ok) {
      setError(result.error === "reversed"
        ? "Начальный этап позже конечного."
        : "Укажи главу или этап, например 64 или 64-21.");
      return;
    }
    onApply(next, result.range, draftRole);
  }

  return (
    <View
      ref={anchor}
      nativeID="popularity-filters"
      testID="popularity-filters"
      style={[styles.filterPanel, wide ? styles.filterPanelWide : styles.filterPanelFull, narrow && styles.filterPanelNarrow]}
    >
      <View style={[styles.fields, stacked && styles.stackedFields]}>
        {draftRole !== null && (
          <View style={[styles.roleField, stacked && styles.stackedRole]} testID="popularity-roles">
            <Text style={styles.label}>Роль</Text>
            <PopularitySelect label="Роль" value={draftRole} options={roles} onChange={setDraftRole} testID="popularity-role" />
          </View>
        )}
        {campaign && (
          <View style={[styles.stages, (draftRole === null || stacked) && styles.stagesOnly]}>
            <View style={styles.field}>
              <Text style={styles.label}>От этапа</Text>
              <TextInput
                accessibilityLabel="От этапа"
                autoCapitalize="none"
                autoCorrect={false}
                maxLength={12}
                onChangeText={(from) => setDraft({ ...draft, from })}
                onSubmitEditing={apply}
                placeholder="1-1"
                placeholderTextColor={colors.muted}
                value={draft.from}
                style={inputStyle}
              />
            </View>
            <View style={styles.field}>
              <Text style={styles.label}>До этапа</Text>
              <TextInput
                accessibilityLabel="До этапа"
                autoCapitalize="none"
                autoCorrect={false}
                maxLength={12}
                onChangeText={(to) => setDraft({ ...draft, to })}
                onSubmitEditing={apply}
                placeholder={lastStagePlaceholder}
                placeholderTextColor={colors.muted}
                value={draft.to}
                style={inputStyle}
              />
            </View>
          </View>
        )}
      </View>
      {campaign && <Text style={styles.hint}>Глава (64) или этап (64-21).</Text>}
      {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
      <View style={styles.actions}>
        <Pressable accessibilityRole="button" onPress={onReset} style={styles.secondary}>
          <Text style={styles.buttonText}>Сбросить</Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={apply} style={styles.primary}>
          <Text style={styles.primaryText}>Применить</Text>
        </Pressable>
      </View>
    </View>
  );
}

const webSelect: CSSProperties = {
  appearance: "none",
  colorScheme: "dark",
  display: "block",
  width: "100%",
  minWidth: 0,
  height: 44,
  boxSizing: "border-box",
  border: `1px solid ${colors.controlBorder}`,
  outlineColor: colors.accent,
  borderRadius: 8,
  background: colors.field,
  padding: "0 30px 0 8px",
  color: colors.ink,
  fontFamily: '-apple-system, system-ui, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
  fontSize: 14,
  cursor: "pointer",
};

const styles = StyleSheet.create({
  chevronBox: { width: 16, height: 16, alignItems: "center", justifyContent: "center" },
  chevron: { width: 7, height: 7, borderRightWidth: 1.5, borderBottomWidth: 1.5, borderColor: colors.accent, transform: [{ rotate: "45deg" }] },
  chevronRight: { transform: [{ rotate: "-45deg" }] },
  chevronUp: { transform: [{ rotate: "225deg" }] },
  selectWrapper: { minWidth: 0, position: "relative" },
  selectChevron: { position: "absolute", right: 8, top: 14 },
  nativeSelect: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 5, minHeight: 44, paddingHorizontal: 8, borderWidth: 1, borderColor: colors.controlBorder, borderRadius: 8, backgroundColor: colors.field },
  selectText: { color: colors.ink, fontSize: 14, flexShrink: 1 },
  modal: { flex: 1, backgroundColor: "#140d0b70", justifyContent: "center", padding: 16 },
  dialog: { alignSelf: "center", width: "100%", maxWidth: 320, maxHeight: "85%", borderRadius: 12, padding: 12, gap: 4, backgroundColor: colors.surface },
  options: { flexGrow: 0, flexShrink: 1 },
  option: { minHeight: 44, paddingHorizontal: 8, borderRadius: 8, justifyContent: "center" },
  selected: { backgroundColor: colors.selected },
  filterPanel: { position: "absolute", top: "100%", marginTop: 6, zIndex: 2, elevation: 3, backgroundColor: colors.surface, borderRadius: 10, borderWidth: 1, borderColor: colors.controlBorder, padding: 10, gap: 6, boxShadow: "0 6px 16px rgba(0, 0, 0, 0.5)" },
  filterPanelFull: { left: 0, right: 0 },
  filterPanelWide: { right: 0, width: 332 },
  filterPanelNarrow: { paddingHorizontal: 7 },
  fields: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
  stackedFields: { flexDirection: "column", alignItems: "stretch" },
  field: { gap: 4 },
  roleField: { flex: 1, minWidth: 0, gap: 4 },
  stackedRole: { flex: 0 },
  stages: { flexDirection: "row", gap: 8 },
  stagesOnly: { marginLeft: "auto" },
  label: { fontSize: 12, lineHeight: 16, fontWeight: "700", color: colors.ink },
  stageInput: { width: 76, height: 44, borderWidth: 1, borderColor: colors.controlBorder, borderRadius: 8, backgroundColor: colors.field, color: colors.ink, paddingHorizontal: 7, fontSize: 16, fontVariant: ["tabular-nums"] },
  stageInputNarrow: { width: 66 },
  stageInputSmall: { width: 64, paddingHorizontal: 5 },
  hint: { fontSize: 12, lineHeight: 16, color: colors.muted },
  error: { fontSize: 13, lineHeight: 18, color: colors.warning },
  actions: { flexDirection: "row", alignSelf: "flex-end", width: 216, maxWidth: "100%", gap: 8, marginTop: 2 },
  secondary: { flex: 1, alignItems: "center", justifyContent: "center", minHeight: 44, borderRadius: 8, borderWidth: 1, borderColor: colors.controlBorder, paddingHorizontal: 6, backgroundColor: colors.field },
  primary: { flex: 1, alignItems: "center", justifyContent: "center", minHeight: 44, borderRadius: 8, paddingHorizontal: 6, borderWidth: 1, borderColor: colors.accent, backgroundColor: colors.accent },
  buttonText: { color: colors.ink, fontWeight: "700", fontSize: 13 },
  primaryText: { color: colors.screen, fontWeight: "800", fontSize: 13 },
});
