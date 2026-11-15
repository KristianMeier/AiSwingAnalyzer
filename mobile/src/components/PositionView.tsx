import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import Svg, { Circle, Line } from "react-native-svg";
import { absoluteUrl } from "~/lib/api";
import { colors, fonts } from "~/lib/config";
import type { KeyFrameView } from "~/lib/types";
import { Card, text } from "~/components/ui";

/** Pairs of the 33 body points that are joined by a line. */
const BONES: [number, number][] = [
  [11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24],
  [23, 25], [25, 27], [24, 26], [26, 28], [27, 31], [28, 32],
];
const JOINTS = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];

/** One 3:4 photo of the golfer, cut to the box around them, with body lines on top. */
function GolferPhoto({ frame, lines }: { frame: KeyFrameView; lines: boolean }) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const c = frame.crop;
  const pts = frame.skeleton && frame.skeleton.length >= 33 ? frame.skeleton : null;
  const seen = (i: number) => (pts?.[i]?.[2] ?? 0) > 0.4;
  return (
    <View style={styles.photo} onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      {size.w > 0 && (
        <Image
          source={{ uri: frame.url }}
          contentFit="fill"
          style={{
            position: "absolute",
            width: size.w / c.w,
            height: size.h / c.h,
            left: (-c.x / c.w) * size.w,
            top: (-c.y / c.h) * size.h,
          }}
        />
      )}
      {lines && pts && size.w > 0 && (
        <Svg width={size.w} height={size.h} style={StyleSheet.absoluteFill}>
          {BONES.filter(([a, b]) => seen(a) && seen(b)).map(([a, b]) => (
            <Line
              key={`${a}-${b}`}
              x1={pts[a]![0]! * size.w}
              y1={pts[a]![1]! * size.h}
              x2={pts[b]![0]! * size.w}
              y2={pts[b]![1]! * size.h}
              stroke={colors.green}
              strokeWidth={3}
              strokeLinecap="round"
            />
          ))}
          {JOINTS.filter(seen).map((i) => (
            <Circle key={i} cx={pts[i]![0]! * size.w} cy={pts[i]![1]! * size.h} r={4} fill="#fff" stroke={colors.green} strokeWidth={2} />
          ))}
        </Svg>
      )}
    </View>
  );
}

/** "You vs the tour pro": a switch between the four positions, the two photos and the comment. */
export function PositionView({ frames, proName }: { frames: KeyFrameView[]; proName: string | null }) {
  const [i, setI] = useState(0);
  const [lines, setLines] = useState(true);
  const f = frames[i] ?? frames[0];
  if (!f) return null;
  return (
    <View style={{ gap: 12 }}>
      <View style={styles.titleRow}>
        <Text style={text.h2}>{proName ? "You vs the tour pro" : "Your key positions"}</Text>
        {f.skeleton && (
          <Pressable onPress={() => setLines(!lines)} hitSlop={8}>
            <Text style={[text.small, { color: lines ? colors.green : colors.muted }]}>{lines ? "Body lines on" : "Body lines off"}</Text>
          </Pressable>
        )}
      </View>
      <View style={styles.seg}>
        {frames.map((k, idx) => (
          <Pressable key={k.idx} onPress={() => setI(idx)} style={[styles.segItem, idx === i && styles.segOn]} accessibilityRole="tab">
            <Text style={[styles.segText, idx === i && { color: colors.onGreen }]} numberOfLines={1}>
              {k.label.replace("Top of swing", "Top")}
            </Text>
          </Pressable>
        ))}
      </View>
      <Card>
        <View style={{ flexDirection: "row", gap: 8 }}>
          {f.proUrl && (
            <View style={styles.cell}>
              <View style={styles.photo}>
                <Image source={{ uri: absoluteUrl(f.proUrl) }} contentFit="contain" style={StyleSheet.absoluteFill} />
              </View>
              <Text style={styles.cap}>Tour pro</Text>
            </View>
          )}
          <View style={styles.cell}>
            <GolferPhoto frame={f} lines={lines} />
            <Text style={styles.cap}>You</Text>
          </View>
        </View>
        {f.comment && <Text style={text.body}>{f.comment}</Text>}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
  seg: { flexDirection: "row", gap: 4, padding: 4, borderRadius: 999, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  segItem: { flex: 1, paddingVertical: 8, borderRadius: 999, alignItems: "center" },
  segOn: { backgroundColor: colors.green },
  segText: { fontFamily: fonts.bold, fontSize: 13, color: colors.muted },
  cell: { flex: 1, gap: 4 },
  photo: { width: "100%", aspectRatio: 3 / 4, borderRadius: 12, overflow: "hidden", backgroundColor: "#050f12" },
  cap: { textAlign: "center", fontSize: 12, color: colors.muted, fontFamily: fonts.regular },
});
