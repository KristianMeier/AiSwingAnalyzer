import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { MAX_VIDEO_SECONDS } from "@ai-swing/swing-core";
import { setPendingVideo } from "~/lib/pending-video";
import { colors } from "~/lib/config";
import { Button, text } from "~/components/ui";

/**
 * Records a swing of at most 3 seconds, with a guide for filming down the line:
 * camera behind the golfer at hand height, target line straight up the screen,
 * whole body in the frame.
 */
export default function Record() {
  const camera = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [recording, setRecording] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (permission && !permission.granted && permission.canAskAgain) void requestPermission();
  }, [permission, requestPermission]);

  async function record() {
    setError(null);
    // A 3-2-1 countdown gives time to take the address position.
    for (let n = 3; n > 0; n--) {
      setCountdown(n);
      await new Promise((r) => setTimeout(r, 1000));
    }
    setCountdown(null);
    setRecording(true);
    try {
      const video = await camera.current?.recordAsync({ maxDuration: MAX_VIDEO_SECONDS });
      if (video?.uri) {
        setPendingVideo({ uri: video.uri, name: "recorded-swing.mov" });
        router.back();
      }
    } catch (err) {
      // The camera is muted (`mute`), so no microphone permission is needed or asked for.
      setError(`Recording failed: ${(err as Error).message}`);
    } finally {
      setRecording(false);
    }
  }

  if (!permission) return <View style={styles.black} />;
  if (!permission.granted) {
    return (
      <SafeAreaView style={[styles.black, styles.center]}>
        <Text style={[text.body, { color: "#fff", textAlign: "center", marginBottom: 16 }]}>
          AI Swing Analyzer needs the camera to film your swing.
        </Text>
        <Button title="Allow camera" onPress={requestPermission} />
        <Pressable onPress={() => router.back()} style={{ padding: 16 }}>
          <Text style={{ color: "#fff" }}>Cancel</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.black}>
      <CameraView ref={camera} style={StyleSheet.absoluteFill} mode="video" facing="back" mute videoQuality="1080p" />
      {/* Filming guide: target line up the middle, golfer to the left of it, feet near the bottom. */}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <View style={styles.targetLine} />
        <View style={styles.feetLine} />
      </View>
      <SafeAreaView style={styles.overlay} pointerEvents="box-none">
        <View style={styles.tip}>
          <Text style={styles.tipText}>Down the line: stand behind the golfer, camera at hand height, the target line straight up the screen. Whole body in view.</Text>
        </View>
        {countdown !== null && <Text style={styles.countdown}>{countdown}</Text>}
        {error && <Text style={[styles.tipText, { color: "#ffb4b4" }]}>{error}</Text>}
        <View style={styles.controls}>
          <Pressable onPress={() => router.back()} disabled={recording} style={styles.cancel}>
            <Text style={{ color: "#fff", fontSize: 16 }}>Cancel</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={recording ? "Recording" : "Record a 3 second swing"}
            onPress={record}
            disabled={recording || countdown !== null}
            style={[styles.shutter, recording && styles.shutterRecording]}
          />
          <View style={styles.cancel} />
        </View>
        <Text style={[styles.tipText, { textAlign: "center" }]}>{recording ? "Recording 3 seconds…" : "Tap to start: 3 s countdown, then 3 s recording"}</Text>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  black: { flex: 1, backgroundColor: "#000" },
  center: { alignItems: "center", justifyContent: "center", padding: 24 },
  overlay: { flex: 1, justifyContent: "space-between", padding: 16 },
  tip: { backgroundColor: "rgba(0,0,0,0.55)", borderRadius: 12, padding: 12 },
  tipText: { color: "#fff", fontSize: 14, lineHeight: 19 },
  countdown: { color: "#fff", fontSize: 96, fontWeight: "800", textAlign: "center" },
  controls: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16 },
  cancel: { width: 72 },
  shutter: { width: 76, height: 76, borderRadius: 38, borderWidth: 6, borderColor: "#fff", backgroundColor: colors.red },
  shutterRecording: { borderRadius: 16, backgroundColor: "#ff3b30" },
  targetLine: { position: "absolute", left: "50%", top: "10%", bottom: "12%", width: 2, backgroundColor: "rgba(255,255,255,0.6)" },
  feetLine: { position: "absolute", left: "15%", right: "15%", bottom: "18%", height: 2, backgroundColor: "rgba(255,255,255,0.35)" },
});
