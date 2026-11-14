import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { colors } from "~/lib/config";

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
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || busy}
      style={({ pressed }) => [styles.button, v, (disabled || busy) && styles.disabled, pressed && styles.pressed]}
    >
      {busy ? (
        <ActivityIndicator color={variant === "secondary" ? colors.text : "#fff"} />
      ) : (
        <Text style={[styles.buttonText, variant === "secondary" && { color: colors.text }]}>{title}</Text>
      )}
    </Pressable>
  );
}

export function ErrorBox({ message }: { message: string }) {
  return (
    <View accessibilityRole="alert" style={styles.error}>
      <Text style={{ color: colors.red }}>{message}</Text>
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
  h1: { fontSize: 26, fontWeight: "800", color: colors.text },
  h2: { fontSize: 18, fontWeight: "700", color: colors.text },
  h3: { fontSize: 15, fontWeight: "700", color: colors.green },
  body: { fontSize: 15, lineHeight: 21, color: colors.text },
  small: { fontSize: 12, color: colors.muted, lineHeight: 17 },
});

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 10,
  },
  button: { borderRadius: 12, paddingVertical: 14, paddingHorizontal: 16, alignItems: "center", justifyContent: "center", minHeight: 48 },
  primary: { backgroundColor: colors.green },
  secondary: { backgroundColor: "#fff", borderWidth: 1, borderColor: colors.border },
  danger: { backgroundColor: colors.red },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.85 },
  buttonText: { color: "#fff", fontWeight: "700", fontSize: 15 },
  error: { backgroundColor: "#fdecec", borderRadius: 10, padding: 12 },
  muted: { fontSize: 12, color: colors.muted, lineHeight: 17 },
});
