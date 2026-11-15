import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Redirect, router } from "expo-router";
import { Image } from "expo-image";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "~/lib/auth";
import * as WebBrowser from "expo-web-browser";
import { PRIVACY_URL, colors } from "~/lib/config";
import { Button, Card, ErrorBox, text } from "~/components/ui";
import { STARTING_CREDITS } from "@ai-swing/swing-core";

export default function Login() {
  const { user, login, register, guest, upgrade } = useAuth();
  const [mode0] = useState<"login" | "register">(() => (user?.isGuest ? "register" : "login"));
  const [mode, setMode] = useState<"login" | "register">(mode0);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (user && !user.isGuest) return <Redirect href="/" />;

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      if (mode === "login") await login(email.trim(), password);
      else if (user?.isGuest) await upgrade(email.trim(), password);
      else await register(email.trim(), password);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <View style={styles.brand}>
            <Image source={require("../../assets/icon.png")} style={styles.logoImage} />
            <Text style={text.h1}>
              AI Swing <Text style={{ color: colors.green }}>Analyzer</Text>
            </Text>
            <Text style={[text.body, { color: colors.muted, textAlign: "center" }]}>
              Film your swing down the line and compare it with a tour pro, position by position.
            </Text>
          </View>
          <Card>
            <Text style={text.h2}>{mode === "login" ? "Log in" : "Create your account"}</Text>
            {mode === "register" && <Text style={text.small}>You start with {STARTING_CREDITS} free credits: {STARTING_CREDITS} full swing analyses or chat messages.</Text>}
            <TextInput
              style={styles.input}
              placeholder="Email"
              placeholderTextColor={colors.muted}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              textContentType="emailAddress"
              value={email}
              onChangeText={setEmail}
            />
            <TextInput
              style={styles.input}
              placeholder="Password (at least 8 characters)"
              placeholderTextColor={colors.muted}
              secureTextEntry
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              textContentType={mode === "login" ? "password" : "newPassword"}
              value={password}
              onChangeText={setPassword}
              onSubmitEditing={submit}
            />
            {error && <ErrorBox message={error} />}
            <Button title={mode === "login" ? "Log in" : "Create account"} onPress={submit} busy={busy} disabled={!email || password.length < 8} />
          </Card>
          {!user && (
            <Button
              title="Try it now, no account"
              variant="secondary"
              onPress={async () => {
                setBusy(true);
                setError(null);
                try {
                  await guest();
                  router.replace("/");
                } catch (err) {
                  setError((err as Error).message);
                } finally {
                  setBusy(false);
                }
              }}
              busy={busy}
            />
          )}
          <Pressable onPress={() => setMode(mode === "login" ? "register" : "login")} style={{ padding: 12 }}>
            <Text style={{ textAlign: "center", color: colors.green, fontWeight: "600" }}>
              {mode === "login" ? "No account? Create one" : "Already have an account? Log in"}
            </Text>
          </Pressable>
          <Pressable onPress={() => WebBrowser.openBrowserAsync(PRIVACY_URL)} style={{ padding: 8 }}>
            <Text style={{ textAlign: "center", color: colors.muted, fontSize: 13 }}>Privacy policy</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, gap: 16, flexGrow: 1, justifyContent: "center" },
  brand: { alignItems: "center", gap: 8, marginBottom: 8 },
  logoImage: { width: 72, height: 72, borderRadius: 18 },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
    backgroundColor: colors.bg,
    color: colors.text,
  },
});
