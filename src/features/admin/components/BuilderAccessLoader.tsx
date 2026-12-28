import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ScreenHeader, SCREEN_HEADER_HEIGHT } from "@/shared/ui/ScreenHeader";
import { ScreenLoader } from "@/shared/ui/ScreenLoader";

export function BuilderAccessLoader() {
  const { top } = useSafeAreaInsets();
  return (
    <View style={styles.screen}>
      <ScreenHeader title="Builder" fallbackHref="/" />
      <View style={{ flex: 1, paddingTop: SCREEN_HEADER_HEIGHT + top + 10 }}>
        <ScreenLoader label="Проверяем доступ" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#140d0b" },
});
