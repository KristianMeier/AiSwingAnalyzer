import { useCallback, useState } from "react";
import { ActivityIndicator, Linking, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { Image } from "expo-image";
import { formatMetric, statusLabel } from "@ai-swing/swing-core";
import { REFERENCE_RANGES_DISCLAIMER } from "@ai-swing/swing-core";
import { absoluteUrl, api } from "~/lib/api";
import { useAuth } from "~/lib/auth";
import type { AnalysisView } from "~/lib/types";
import { colors } from "~/lib/config";
import { Button, Card, ErrorBox, Muted, text } from "~/components/ui";

const SEVERITY: Record<number, { label: string; color: string; bg: string }> = {
  3: { label: "Major", color: colors.red, bg: "#fdecec" },
  2: { label: "Moderate", color: colors.amber, bg: "#fdf3e1" },
  1: { label: "Minor", color: colors.muted, bg: "#f0efec" },
};
const TONE = { good: colors.green, close: colors.amber, bad: colors.red, muted: colors.muted };

export default function AnalysisScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user, refreshUser } = useAuth();
  const [view, setView] = useState<AnalysisView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [retrying, setRetrying] = useState(false);

  const load = useCallback(async () => {
    try {
      setError(null);
      setView(await api<AnalysisView>(`/api/analyses/${id}`));
    } catch (err) {
      setError((err as Error).message);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function retry() {
    setRetrying(true);
    try {
      await api(`/api/analyses/${id}/complete`, { body: {} });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setRetrying(false);
      await load();
      await refreshUser();
    }
  }

  if (!view) {
    return (
      <View style={styles.center}>
        {error ? <ErrorBox message={error} /> : <ActivityIndicator color={colors.green} />}
      </View>
    );
  }

  const measured = view.breakdown.filter((b) => b.value !== null);
  const canChat = view.status === "complete" && ((user?.credits ?? 0) > 0 || view.messages.length > 0);

  return (
    <ScrollView
      contentContainerStyle={styles.container}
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
    >
      <Text style={text.small}>
        {view.kind === "paid" ? "Full analysis" : "Free analysis"} · {view.handedness}-handed · {new Date(view.createdAt).toLocaleString("en-GB")}
      </Text>

      {view.checks && (
        <Card>
          <View style={styles.headline}>
            <Text style={styles.big}>
              {view.checks.inRange}
              <Text style={styles.bigOf}> / {view.checks.measured}</Text>
            </Text>
            <View style={{ flex: 1 }}>
              <Text style={[text.body, { fontWeight: "700" }]}>checks in range</Text>
              <Text style={text.small}>Score {view.score ?? "–"}/100</Text>
            </View>
          </View>
          <View style={styles.tableHead}>
            <Text style={[styles.th, { flex: 2.2 }]}>Check</Text>
            <Text style={styles.th}>You</Text>
            {view.proName && <Text style={styles.th}>Pro</Text>}
            <Text style={[styles.th, { flex: 1.2 }]}>Status</Text>
          </View>
          {measured.map((b) => {
            const s = statusLabel(b);
            const pro = view.proValues[b.metric];
            return (
              <View key={b.metric} style={styles.tr}>
                <Text style={[styles.td, { flex: 2.2 }]}>{b.label}</Text>
                <Text style={[styles.td, { fontWeight: "700" }]}>{formatMetric(b.value!, b.unit).replace(" % of torso", " %")}</Text>
                {view.proName && <Text style={[styles.td, { color: colors.green }]}>{pro != null ? formatMetric(pro, b.unit).replace(" % of torso", " %") : "–"}</Text>}
                <Text style={[styles.td, { flex: 1.2, color: TONE[s.tone] }]}>{s.text}</Text>
              </View>
            );
          })}
          <Muted>
            Reference ranges are approximate. {view.proName ? "The pro is measured the same way. " : ""}
            {REFERENCE_RANGES_DISCLAIMER}
          </Muted>
        </Card>
      )}

      <View style={{ flexDirection: "row", gap: 10 }}>
        {canChat && (
          <View style={{ flex: 1 }}>
            <Button title="Ask the coach" onPress={() => router.push(`/chat/${view.id}`)} />
          </View>
        )}
      </View>

      {error && <ErrorBox message={error} />}
      {view.status === "failed" && (
        <Card style={{ borderColor: "#f3c6c6" }}>
          <Text style={text.body}>{view.error ?? "The AI analysis failed."} Your score is saved.</Text>
          <Button title="Retry AI analysis" variant="secondary" onPress={retry} busy={retrying} />
        </Card>
      )}

      {view.keyFrames.length > 0 && (
        <Text style={[text.h2, { marginTop: 4 }]}>{view.proName ? "You vs the tour pro" : "Key frames"}</Text>
      )}
      {view.keyFrames.map((f) => (
        <Card key={f.idx}>
          <Text style={text.h3}>{f.label}</Text>
          <View style={styles.pair}>
            {f.proUrl && (
              <View style={styles.cell}>
                <Text style={styles.cellLabel}>Tour pro</Text>
                <Image source={{ uri: absoluteUrl(f.proUrl) }} style={styles.frame} contentFit="contain" />
              </View>
            )}
            <View style={styles.cell}>
              <Text style={styles.cellLabel}>You</Text>
              <Image source={{ uri: f.url }} style={styles.frame} contentFit="contain" />
            </View>
          </View>
          {f.comment && (
            <>
              <Text style={[text.body, { fontWeight: "700" }]}>{f.proUrl ? "Differences between the tour pro and you" : "Comment"}</Text>
              <Text style={text.body}>{f.comment}</Text>
            </>
          )}
        </Card>
      ))}

      {view.result && (
        <Card>
          <Text style={text.h2}>AI coach</Text>
          <Text style={text.body}>{view.result.summary}</Text>
          {view.result.issues.map((issue, i) => {
            const sev = SEVERITY[issue.severity] ?? SEVERITY[1]!;
            return (
              <View key={i} style={styles.issue}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <Text style={[styles.badge, { color: sev.color, backgroundColor: sev.bg }]}>{sev.label}</Text>
                  <Text style={[text.body, { fontWeight: "700", flex: 1 }]}>{issue.title}</Text>
                </View>
                <Text style={text.body}>{issue.why}</Text>
                {issue.drill && (
                  <Text style={text.body}>
                    <Text style={{ fontWeight: "700" }}>Drill: </Text>
                    {issue.drill.name}
                    {"  "}
                    <Text style={styles.link} onPress={() => Linking.openURL(issue.drill!.youtube_url)}>
                      Find videos on YouTube
                    </Text>
                  </Text>
                )}
              </View>
            );
          })}
          <Muted>This is guidance, not a replacement for a golf coach.</Muted>
        </Card>
      )}

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 14, paddingBottom: 40 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24, backgroundColor: colors.bg },
  headline: { flexDirection: "row", alignItems: "center", gap: 14 },
  big: { fontSize: 44, fontWeight: "800", color: colors.greenDark },
  bigOf: { fontSize: 22, color: colors.muted },
  tableHead: { flexDirection: "row", borderBottomWidth: 1, borderColor: colors.border, paddingBottom: 6, marginTop: 4 },
  th: { flex: 1, fontSize: 12, fontWeight: "700", color: colors.muted },
  tr: { flexDirection: "row", paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  td: { flex: 1, fontSize: 13, color: colors.text },
  pair: { flexDirection: "row", gap: 8 },
  cell: { flex: 1, gap: 4 },
  cellLabel: { fontSize: 12, fontWeight: "700", color: colors.muted },
  frame: { width: "100%", aspectRatio: 3 / 4, borderRadius: 10, backgroundColor: "#111" },
  issue: { gap: 6, borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 12 },
  badge: { fontSize: 12, fontWeight: "700", paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, overflow: "hidden" },
  link: { color: colors.green, fontWeight: "700", textDecorationLine: "underline" },
});
