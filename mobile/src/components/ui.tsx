import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { colors, fonts } from "~/lib/config";

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Button({
  title,
  onPress,
  variant = "primary",
  disabled,
  busy,
}: {
  title: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "danger";
  disabled?: boolean;
  busy?: boolean;
}) {
  const v = variant === "primary" ? styles.primary : variant === "danger" ? styles.danger : styles.secondary;
  const labelColor = variant === "primary" ? colors.onGreen : variant === "danger" ? colors.onGreen : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || busy}
      style={({ pressed }) => [styles.button, v, (disabled || busy) && styles.disabled, pressed && styles.pressed]}
    >
      {busy ? <ActivityIndicator color={labelColor} /> : <Text style={[styles.buttonText, { color: labelColor }]}>{title}</Text>}
    </Pressable>
  );
}

export function ErrorBox({ message }: { message: string }) {
  return (
    <View accessibilityRole="alert" style={styles.error}>
      <Text style={{ color: colors.red, fontFamily: fonts.regular }}>{message}</Text>
    </View>
  );
}

export function Muted({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={style}>
      <Text style={styles.muted}>{children}</Text>
    </View>
  );
}

export const text = StyleSheet.create({
  h1: { fontSize: 28, fontFamily: fonts.heavy, color: colors.text, letterSpacing: -0.5 },
  h2: { fontSize: 19, fontFamily: fonts.bold, color: colors.text, letterSpacing: -0.2 },
  h3: { fontSize: 12, fontFamily: fonts.bold, color: colors.green, letterSpacing: 1, textTransform: "uppercase" },
  body: { fontSize: 15, lineHeight: 22, fontFamily: fonts.regular, color: colors.text2 },
  small: { fontSize: 12, fontFamily: fonts.regular, color: colors.muted, lineHeight: 17 },
});

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 10,
  },
  button: { borderRadius: 14, paddingVertical: 14, paddingHorizontal: 16, alignItems: "center", justifyContent: "center", minHeight: 50 },
  primary: { backgroundColor: colors.green },
  secondary: { backgroundColor: colors.raised, borderWidth: 1, borderColor: colors.border },
  danger: { backgroundColor: colors.red },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.85 },
  buttonText: { fontFamily: fonts.bold, fontSize: 15 },
  error: { backgroundColor: colors.redDim, borderRadius: 10, padding: 12 },
  muted: { fontSize: 12, fontFamily: fonts.regular, color: colors.muted, lineHeight: 17 },
});
