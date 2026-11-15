import { useCallback, useState } from "react";
import { ActivityIndicator, Linking, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { formatMetric, statusLabel } from "@ai-swing/swing-core";
import { REFERENCE_RANGES_DISCLAIMER } from "@ai-swing/swing-core";
import { api } from "~/lib/api";
import { useAuth } from "~/lib/auth";
import type { AnalysisView, Drill } from "~/lib/types";
import { colors, fonts } from "~/lib/config";
import { Button, Card, ErrorBox, Muted, text } from "~/components/ui";
import { PositionView } from "~/components/PositionView";
import { ScoreRing } from "~/components/ScoreRing";

const SEVERITY: Record<number, { label: string; color: string; bg: string }> = {
  3: { label: "Big one", color: colors.red, bg: colors.redDim },
  2: { label: "Worth fixing", color: colors.amber, bg: colors.flameDim },
  1: { label: "Small thing", color: colors.text2, bg: colors.raised },
};
const TONE = { good: colors.green, close: colors.amber, bad: colors.red, muted: colors.muted };

function DrillRow({ drill }: { drill: Drill }) {
  return (
    <View style={styles.drill}>
      <Text style={[text.body, { flex: 1 }]}>
        Drill: <Text style={{ fontFamily: fonts.bold, color: colors.text }}>{drill.name}</Text>
      </Text>
      <Text style={styles.link} onPress={() => Linking.openURL(drill.youtube_url)}>
        Watch on YouTube
      </Text>
    </View>
  );
}

export default function AnalysisScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user, refreshUser } = useAuth();
  const [view, setView] = useState<AnalysisView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [showNumbers, setShowNumbers] = useState(false);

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
    return <View style={styles.center}>{error ? <ErrorBox message={error} /> : <ActivityIndicator color={colors.green} />}</View>;
  }

  const result = view.result;
  const measured = view.breakdown.filter((b) => b.value !== null);
  const canChat = view.status === "complete" && ((user?.credits ?? 0) > 0 || view.messages.length > 0);

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      refreshControl={
        <RefreshControl
          tintColor={colors.green}
          refreshing={refreshing}
          onRefresh={async () => {
            setRefreshing(true);
            await load();
            setRefreshing(false);
          }}
        />
      }
    >
      {user?.isGuest && view.status === "complete" && (
        <Card style={{ borderColor: colors.green, backgroundColor: colors.greenDim }}>
          <Text style={[text.body, { fontFamily: fonts.bold, color: colors.text }]}>Want to keep this analysis?</Text>
          <Text style={text.body}>Create a free account to save it and get 4 more credits.</Text>
          <Button title="Create account" onPress={() => router.push("/login")} />
        </Card>
      )}

      {/* The verdict */}
      <Card style={{ gap: 14 }}>
        <ScoreRing score={view.score} />
        <Text style={styles.eyebrow}>
          {view.kind === "paid" ? "Full analysis" : "Free analysis"} · {new Date(view.createdAt).toLocaleDateString("en-GB")}
        </Text>
        <Text style={text.h1}>{result?.headline || "Your swing"}</Text>
        {result?.summary ? <Text style={text.body}>{result.summary}</Text> : null}
        <View style={styles.tiles}>
          {view.tempo && (
            <View style={styles.tile}>
              <Text style={styles.tileValue}>{view.tempo.ratio}:1</Text>
              <Text style={text.small}>Swing rhythm{"\n"}tour pros ≈ {view.tempo.proRatio}:1</Text>
            </View>
          )}
          {view.checks && (
            <View style={styles.tile}>
              <Text style={styles.tileValue}>
                {view.checks.inRange}/{view.checks.measured}
              </Text>
              <Text style={text.small}>Body checks{"\n"}in the good zone</Text>
            </View>
          )}
        </View>
      </Card>

      {error && <ErrorBox message={error} />}
      {view.status === "failed" && (
        <Card style={{ borderColor: colors.red }}>
          <Text style={text.body}>{view.error ?? "The AI analysis failed."} Your measurements are saved and retrying costs no credit.</Text>
          <Button title="Retry AI analysis" variant="secondary" onPress={retry} busy={retrying} />
        </Card>
      )}

      {/* The one thing to work on */}
      {result?.priorityFix && (
        <Card style={{ borderColor: colors.flame, backgroundColor: colors.flameDim, gap: 12 }}>
          <Text style={[styles.eyebrow, { color: colors.flame }]}>Your biggest fix</Text>
          <Text style={text.h2}>{result.priorityFix.title}</Text>
          <View style={{ gap: 4 }}>
            <Text style={styles.sub}>What is happening</Text>
            <Text style={text.body}>{result.priorityFix.what_is_happening}</Text>
          </View>
          <View style={{ gap: 4 }}>
            <Text style={styles.sub}>Why it matters</Text>
            <Text style={text.body}>{result.priorityFix.why_it_matters}</Text>
          </View>
          {result.priorityFix.steps.length > 0 && (
            <View style={{ gap: 6 }}>
              <Text style={styles.sub}>How to fix it</Text>
              {result.priorityFix.steps.map((step, i) => (
                <View key={i} style={{ flexDirection: "row", gap: 8 }}>
                  <Text style={[text.body, { color: colors.flame, fontFamily: fonts.bold }]}>{i + 1}.</Text>
                  <Text style={[text.body, { flex: 1 }]}>{step}</Text>
                </View>
              ))}
            </View>
          )}
          {result.priorityFix.how_it_should_feel ? (
            <View style={styles.feel}>
              <Text style={text.body}>
                <Text style={{ fontFamily: fonts.bold, color: colors.text }}>It should feel like: </Text>
                {result.priorityFix.how_it_should_feel}
              </Text>
            </View>
          ) : null}
          {result.priorityFix.drill && <DrillRow drill={result.priorityFix.drill} />}
        </Card>
      )}

      {/* What is good */}
      {result && result.strengths.length > 0 && (
        <View style={{ gap: 10 }}>
          <Text style={text.h2}>What you do well</Text>
          {result.strengths.map((s) => (
            <Card key={s.title} style={{ gap: 4 }}>
              <Text style={[text.body, { fontFamily: fonts.bold, color: colors.text }]}>
                <Text style={{ color: colors.green }}>✓ </Text>
                {s.title}
              </Text>
              <Text style={text.body}>{s.detail}</Text>
            </Card>
          ))}
        </View>
      )}

      {/* You next to the tour pro */}
      {view.keyFrames.length > 0 && <PositionView frames={view.keyFrames} proName={view.proName} />}

      {/* Smaller things */}
      {result && result.tips.length > 0 && (
        <View style={{ gap: 10 }}>
          <Text style={text.h2}>More to work on</Text>
          {result.tips.map((tip) => {
            const sev = SEVERITY[tip.severity] ?? SEVERITY[1]!;
            return (
              <Card key={tip.title}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <Text style={[styles.badge, { color: sev.color, backgroundColor: sev.bg }]}>{sev.label}</Text>
                  <Text style={[text.body, { fontFamily: fonts.bold, color: colors.text, flex: 1 }]}>{tip.title}</Text>
                </View>
                <Text style={text.body}>{tip.why}</Text>
                {tip.how_to_fix ? (
                  <Text style={text.body}>
                    <Text style={{ fontFamily: fonts.bold, color: colors.text }}>Try: </Text>
                    {tip.how_to_fix}
                  </Text>
                ) : null}
                {tip.drill && <DrillRow drill={tip.drill} />}
              </Card>
            );
          })}
        </View>
      )}

      {/* A plan */}
      {result && result.practicePlan.length > 0 && (
        <Card style={{ gap: 14 }}>
          <Text style={text.h2}>Your next range session</Text>
          {result.practicePlan.map((step, i) => (
            <View key={step.title} style={{ flexDirection: "row", gap: 12 }}>
              <View style={styles.planN}>
                <Text style={styles.planNText}>{i + 1}</Text>
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[text.body, { fontFamily: fonts.bold, color: colors.text }]}>{step.title}</Text>
                <Text style={text.body}>{step.instruction}</Text>
              </View>
            </View>
          ))}
        </Card>
      )}

      {canChat && <Button title="Ask the coach" onPress={() => router.push(`/chat/${view.id}`)} />}

      {/* The numbers, for the curious */}
      {measured.length > 0 && (
        <Card>
          <Text style={[text.body, { fontFamily: fonts.bold, color: colors.text2 }]} onPress={() => setShowNumbers(!showNumbers)}>
            {showNumbers ? "▾" : "▸"} The measurements behind the score
          </Text>
          {showNumbers && (
            <>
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
                    <Text style={[styles.td, { fontFamily: fonts.bold }]}>{formatMetric(b.value!, b.unit).replace(" % of torso", " %")}</Text>
                    {view.proName && <Text style={[styles.td, { color: colors.teal }]}>{pro != null ? formatMetric(pro, b.unit).replace(" % of torso", " %") : "–"}</Text>}
                    <Text style={[styles.td, { flex: 1.2, color: TONE[s.tone] }]}>{s.text}</Text>
                  </View>
                );
              })}
              <Muted>
                {view.proName ? "The pro is measured the same way. " : ""}
                {REFERENCE_RANGES_DISCLAIMER}
              </Muted>
            </>
          )}
        </Card>
      )}
      <Muted>This is guidance, not a replacement for a golf coach.</Muted>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 16, paddingBottom: 48 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24, backgroundColor: colors.bg },
  eyebrow: { fontFamily: fonts.medium, fontSize: 11, letterSpacing: 1, textTransform: "uppercase", color: colors.muted },
  sub: { fontFamily: fonts.bold, fontSize: 11, letterSpacing: 1, textTransform: "uppercase", color: colors.flame },
  tiles: { flexDirection: "row", gap: 10 },
  tile: { flex: 1, gap: 2, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.bg, padding: 12 },
  tileValue: { fontFamily: fonts.heavy, fontSize: 24, color: colors.teal },
  feel: { borderLeftWidth: 3, borderLeftColor: colors.flame, paddingLeft: 10 },
  drill: { flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 12, backgroundColor: "rgba(0,0,0,0.25)", padding: 12 },
  link: { color: colors.green, fontFamily: fonts.bold, fontSize: 13 },
  badge: { fontFamily: fonts.bold, fontSize: 11, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, overflow: "hidden" },
  planN: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.green, alignItems: "center", justifyContent: "center" },
  planNText: { fontFamily: fonts.bold, color: colors.onGreen },
  tableHead: { flexDirection: "row", borderBottomWidth: 1, borderColor: colors.border, paddingBottom: 6, marginTop: 4 },
  th: { flex: 1, fontSize: 12, fontFamily: fonts.bold, color: colors.muted },
  tr: { flexDirection: "row", paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  td: { flex: 1, fontSize: 13, fontFamily: fonts.regular, color: colors.text },
});
