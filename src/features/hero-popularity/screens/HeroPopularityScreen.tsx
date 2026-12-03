import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ScreenHeader, SCREEN_HEADER_HEIGHT } from "@/shared/ui/ScreenHeader";

import { loadPopularityContent } from "./loadPopularityContent";

export default function HeroPopularityScreen() {
  const { top, bottom, left, right } = useSafeAreaInsets();
  const scroll = useRef<ScrollView>(null);
  const headerHeight = SCREEN_HEADER_HEIGHT + top;
  const getScrollRoot = useCallback(() => (scroll.current?.getNativeScrollRef() as unknown as Element) ?? null, []);
  const revealDetails = useCallback((y: number) => scroll.current?.scrollTo({ y, animated: false }), []);
  const [Content, setContent] = useState<Awaited<ReturnType<typeof loadPopularityContent>> | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    void loadPopularityContent().then(
      (PopularityContent) => { if (active) setContent(() => PopularityContent); },
      () => { if (active) setError(true); },
    );
    return () => { active = false; };
  }, [attempt]);

  return (
    <View style={[styles.screen, { paddingLeft: left, paddingRight: right }]}>
      <ScreenHeader title="Рейтинг героев" />
      <ScrollView
        ref={scroll}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingTop: headerHeight + 16, paddingBottom: bottom + 24 }}
      >
        <View style={styles.content}>
          {Content ? (
            <Content onRevealDetails={revealDetails} headerHeight={headerHeight} getScrollRoot={getScrollRoot} />
          ) : (
            <View style={styles.message}>
              <Text accessibilityRole={error ? "alert" : undefined} accessibilityLiveRegion="polite" style={styles.text}>
                {error ? "Не удалось загрузить рейтинг." : "Загружаем рейтинг…"}
              </Text>
              {error && (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => { setError(false); setAttempt(attempt + 1); }}
                >
                  <Text style={styles.retry}>Повторить</Text>
                </Pressable>
              )}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#f4efe6" },
  content: { alignSelf: "center", width: "100%", maxWidth: 1240, gap: 12, paddingHorizontal: 12 },
  message: { padding: 16, gap: 10 },
  text: { fontSize: 16, color: "#39291f" },
  retry: { alignSelf: "flex-start", paddingVertical: 8, color: "#8b3e22", fontWeight: "700" },
});
