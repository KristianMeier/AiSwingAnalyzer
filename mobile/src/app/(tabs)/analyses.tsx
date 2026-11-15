import { useCallback, useState } from "react";
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { api } from "~/lib/api";
import type { AnalysisListItem } from "~/lib/types";
import { colors } from "~/lib/config";
import { ErrorBox, Muted, text } from "~/components/ui";

export default function Analyses() {
  const [items, setItems] = useState<AnalysisListItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setError(null);
      setItems((await api<{ analyses: AnalysisListItem[] }>("/api/analyses")).analyses);
    } catch (err) {
      setError((err as Error).message);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  return (
    <FlatList
      contentContainerStyle={styles.container}
      data={items ?? []}
      keyExtractor={(a) => a.id}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={async () => {
            setRefreshing(true);
            await load();
            setRefreshing(false);
          }}
        />
      }
      ListHeaderComponent={
        <View style={{ gap: 8, marginBottom: 8 }}>
          {error && <ErrorBox message={error} />}
          <Muted>Free accounts keep the latest analysis. Accounts with credits keep all of them.</Muted>
        </View>
      }
      ListEmptyComponent={items ? <Text style={[text.body, { textAlign: "center", marginTop: 32 }]}>No analyses yet.</Text> : undefined}
      renderItem={({ item }) => (
        <Pressable onPress={() => router.push(`/analysis/${item.id}`)} style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}>
          <View style={{ flex: 1 }}>
            <Text style={[text.body, { fontWeight: "600" }]}>{item.kind === "paid" ? "Full analysis" : "Free analysis"}</Text>
            <Text style={text.small}>
              {new Date(item.createdAt).toLocaleString("en-GB")} · {item.status}
            </Text>
          </View>
          <Text style={styles.score}>{item.score ?? "–"}</Text>
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  container: { padding: 16 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
  },
  score: { fontSize: 24, fontWeight: "800", color: colors.green },
});
