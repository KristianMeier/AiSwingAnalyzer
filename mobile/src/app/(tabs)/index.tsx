import { useCallback, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { MAX_VIDEO_SECONDS, VIDEO_TOO_LONG_MESSAGE } from "@ai-swing/swing-core";
import type { Handedness } from "@ai-swing/swing-core";
import { useAuth } from "~/lib/auth";
import { usePose } from "~/lib/pose";
import { analyseClip, type Step } from "~/lib/analyse";
import { takePendingVideo } from "~/lib/pending-video";
import { colors } from "~/lib/config";
import { ensureAiConsent } from "~/lib/ai-consent";
import { iapAvailable } from "~/lib/iap";
import { Button, Card, ErrorBox, Muted, text } from "~/components/ui";

const STEP_TEXT: Record<Step, string> = {
  reading: "Reading video…",
  frames: "Taking frames from the video…",
  pose: "Finding body landmarks…",
  upload: "Uploading images…",
  analyse: "Comparing you with the tour pro…",
};

export default function Analyse() {
  const { user, refreshUser } = useAuth();
  const pose = usePose();
  const [handedness, setHandedness] = useState<Handedness>("right");
  const [step, setStep] = useState<{ step: Step; done?: number; total?: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [needsPremium, setNeedsPremium] = useState(false);

  const run = useCallback(
    async (video: { uri: string; name: string }) => {
      setError(null);
      setNeedsPremium(false);
      try {
        const id = await analyseClip({
          uri: video.uri,
          clipName: video.name,
          handedness,
          detect: pose.detect,
          onStep: (s, done, total) => setStep({ step: s, done, total }),
        });
        await refreshUser();
        router.push(`/analysis/${id}`);
      } catch (err) {
        // The server's 402 text points to buying Premium on the website; the app may not (App Store 3.1.1).
        if ((err as { status?: number }).status === 402) {
          setNeedsPremium(true);
          setError(null);
          return;
        }
        const status = (err as { status?: number }).status;
        setError(`${(err as Error).message}${status ? ` (HTTP ${status})` : ""}`);
      } finally {
        setStep(null);
      }
    },
    [handedness, pose.detect, refreshUser],
  );

  // A clip recorded on the camera screen is handed back here.
  useFocusEffect(
    useCallback(() => {
      void refreshUser();
      const v = takePendingVideo();
      if (v) void run(v);
    }, [run, refreshUser]),
  );

  async function record() {
    if (await ensureAiConsent()) router.push("/record");
  }

  async function pick() {
    setError(null);
    if (!(await ensureAiConsent())) return;
    // The system photo picker runs outside the app, so no photo library permission is needed.
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["videos"], allowsEditing: false, quality: 1 });
    if (res.canceled || !res.assets[0]) return;
    const asset = res.assets[0];
    if (asset.duration && asset.duration / 1000 > MAX_VIDEO_SECONDS + 0.05) {
      setError(VIDEO_TOO_LONG_MESSAGE);
      return;
    }
    await run({ uri: asset.uri, name: asset.fileName ?? "camera-roll.mov" });
  }

  const busy = step !== null;
  const canAnalyse = (user?.credits ?? 0) > 0 || !needsPremium;

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Card>
        <Text style={text.h2}>Analyse a swing</Text>
        <Text style={text.body}>
          Film a clip of at most {MAX_VIDEO_SECONDS} seconds <Text style={{ fontWeight: "700" }}>down the line</Text>: from behind you,
          looking along the target line, with your whole body in view. Your swing is compared with a tour pro filmed the same way.
        </Text>
        <Muted>The video stays on your phone; only still images are uploaded.</Muted>

        <Text style={[text.body, { fontWeight: "600", marginTop: 4 }]}>I play</Text>
        <View style={styles.segment}>
          {(["right", "left"] as const).map((h) => (
            <Pressable
              key={h}
              accessibilityRole="radio"
              accessibilityState={{ selected: handedness === h }}
              onPress={() => setHandedness(h)}
              disabled={busy}
              style={[styles.segmentItem, handedness === h && styles.segmentActive]}
            >
              <Text style={[styles.segmentText, handedness === h && { color: colors.onGreen }]}>{h === "right" ? "Right-handed" : "Left-handed"}</Text>
            </Pressable>
          ))}
        </View>

        {busy ? (
          <View style={styles.progress}>
            <Text style={[text.body, { fontWeight: "600" }]}>{STEP_TEXT[step.step]}</Text>
            {step.total ? <Text style={text.small}>{`${step.done} of ${step.total}`}</Text> : null}
            {step.step === "analyse" && <Muted>This takes about 15 seconds.</Muted>}
          </View>
        ) : (
          <View style={{ gap: 10 }}>
            <Button title="Record swing" onPress={record} disabled={!canAnalyse} />
            <Button title="Choose from camera roll" variant="secondary" onPress={pick} disabled={!canAnalyse} />
          </View>
        )}
        {!pose.ready && !busy && <Muted>{pose.error ?? "Loading the pose model…"}</Muted>}
        <Muted>
          {(user?.credits ?? 0) > 0
            ? `Uses 1 credit for a full analysis of all four positions (${user?.credits} left).`
            : "Uses your free analysis: the top of your swing compared with the pro."}
        </Muted>
        {error && <ErrorBox message={error} />}
        {needsPremium && (
          <View style={styles.premium}>
            <Text style={text.body}>You have used your free analysis and have no credits left on your account.</Text>
            {(iapAvailable || user?.isGuest) && (
              <Button
                title={user?.isGuest ? "Create account" : "Get more credits"}
                variant="secondary"
                onPress={() => router.push(user?.isGuest ? "/login" : "/account")}
              />
            )}
          </View>
        )}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 16 },
  segment: { flexDirection: "row", borderRadius: 10, borderWidth: 1, borderColor: colors.border, overflow: "hidden" },
  segmentItem: { flex: 1, paddingVertical: 10, alignItems: "center", backgroundColor: colors.card },
  segmentActive: { backgroundColor: colors.green },
  segmentText: { fontWeight: "600", color: colors.text },
  progress: { alignItems: "center", gap: 4, paddingVertical: 24, borderRadius: 12, backgroundColor: colors.raised },
  premium: { gap: 10, backgroundColor: colors.flameDim, borderRadius: 12, padding: 12 },
});
