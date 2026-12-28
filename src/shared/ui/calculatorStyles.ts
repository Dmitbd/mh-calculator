import { StyleSheet } from "react-native";

export const calculatorColors = {
  border: "#734227",
  surface: "#2a160e",
  heading: "#fff3d1",
  muted: "#bea17b",
  inset: "#3b2114",
  label: "#f4ddb0",
  inputBorder: "#75462a",
  inputSurface: "#20120d",
  inputText: "#fff8e7",
  accent: "#f0c36a",
} as const;

export const calculatorStyles = StyleSheet.create({
  card: {
    width: "100%",
    borderRadius: 24,
    borderWidth: 1,
    borderColor: calculatorColors.border,
    backgroundColor: calculatorColors.surface,
    padding: 20,
    gap: 10,
  },
  title: {
    color: calculatorColors.heading,
    fontSize: 22,
    fontWeight: "800",
  },
  description: {
    color: calculatorColors.muted,
    fontSize: 13,
    lineHeight: 19,
  },
  fields: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  field: {
    minWidth: 135,
    flex: 1,
    borderRadius: 16,
    backgroundColor: calculatorColors.inset,
    padding: 12,
    gap: 10,
  },
  input: {
    width: "100%",
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: calculatorColors.inputBorder,
    backgroundColor: calculatorColors.inputSurface,
    color: calculatorColors.inputText,
    fontSize: 18,
    fontWeight: "700",
    paddingHorizontal: 12,
  },
});
