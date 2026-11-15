import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { colors, fonts } from "~/lib/config";

/** The big score ring: a lime arc around the score. */
export function ScoreRing({ score, size = 150 }: { score: number | null; size?: number }) {
  const r = 52;
  const circumference = 2 * Math.PI * r;
  const filled = Math.max(0, Math.min(100, score ?? 0)) / 100;
  return (
    <View style={{ width: size, height: size, alignSelf: "center" }}>
      <Svg width={size} height={size} viewBox="0 0 120 120">
        <Circle cx={60} cy={60} r={r} stroke={colors.raised} strokeWidth={9} fill="none" />
        <Circle
          cx={60}
          cy={60}
          r={r}
          stroke={colors.green}
          strokeWidth={9}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${circumference}`}
          strokeDashoffset={circumference * (1 - filled)}
          transform="rotate(-90 60 60)"
        />
      </Svg>
      <View style={[StyleSheet.absoluteFill, styles.center]}>
        <Text style={styles.score}>{score ?? "–"}</Text>
        <Text style={styles.label}>posture score</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: "center", justifyContent: "center" },
  score: { fontFamily: fonts.heavy, fontSize: 46, color: colors.text, lineHeight: 50 },
  label: { fontFamily: fonts.regular, fontSize: 11, color: colors.muted },
});
