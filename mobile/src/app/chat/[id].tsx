import { useCallback, useEffect, useRef, useState } from "react";
import { FlatList, KeyboardAvoidingView, Linking, Platform, StyleSheet, Text, TextInput, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { fetch as expoFetch } from "expo/fetch";
import { absoluteUrl, api, authHeader, reportClientError } from "~/lib/api";
import { useAuth } from "~/lib/auth";
import type { AnalysisView, ChatMessage } from "~/lib/types";
import { colors } from "~/lib/config";
import { iapAvailable } from "~/lib/iap";
import { Button, ErrorBox, Muted, text } from "~/components/ui";

/** Renders `(search: "query")` hints from the coach as YouTube search links. */
function withLinks(content: string) {
  const parts = content.split(/\(search: "([^"]{1,120})"\)/g);
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <Text
        key={i}
        style={styles.link}
        onPress={() => Linking.openURL(`https://www.youtube.com/results?search_query=${encodeURIComponent(part)}`)}
      >
        ▶ {part}
      </Text>
    ) : (
      <Text key={i}>{part}</Text>
    ),
  );
}

export default function Chat() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user, refreshUser } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const list = useRef<FlatList<ChatMessage>>(null);

  useEffect(() => {
    api<AnalysisView>(`/api/analyses/${id}`)
      .then((v) => setMessages(v.messages))
      .catch((err) => setError((err as Error).message));
  }, [id]);

  const send = useCallback(async () => {
    const message = input.trim();
    if (!message || busy) return;
    setBusy(true);
    setError(null);
    setInput("");
    const answerId = `a-${Date.now()}`;
    setMessages((m) => [...m, { id: `q-${Date.now()}`, role: "user", content: message }, { id: answerId, role: "assistant", content: "" }]);
    try {
      // expo/fetch supports streaming response bodies, so the answer appears as it is written.
      const res = await expoFetch(absoluteUrl(`/api/analyses/${id}/chat`), {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeader() },
        body: JSON.stringify({ message }),
      });
      if (!res.ok || !res.body) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        setMessages((m) => m.slice(0, -2));
        setInput(message);
        // The server's 402 text points to buying Premium on the website; the app may not (App Store 3.1.1).
        if (res.status === 402) throw new Error("You have no credits left on your account.");
        throw new Error(body.error ?? `The message could not be sent (HTTP ${res.status}).`);
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        setMessages((m) => m.map((x) => (x.id === answerId ? { ...x, content: x.content + chunk } : x)));
      }
      await refreshUser();
    } catch (err) {
      setError((err as Error).message);
      void reportClientError({ stage: "chat", message: (err as Error).message, analysisId: String(id) });
    } finally {
      setBusy(false);
    }
  }, [busy, id, input, refreshUser]);

  const credits = user?.credits ?? 0;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={90}>
      <FlatList
        ref={list}
        data={messages}
        keyExtractor={(m) => m.id}
        contentContainerStyle={{ padding: 16, gap: 10 }}
        onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })}
        ListHeaderComponent={
          messages.length === 0 ? <Muted>Ask about your swing, e.g. “What should I practise first to swing more like the pro?”</Muted> : undefined
        }
        renderItem={({ item }) => (
          <View style={[styles.bubble, item.role === "user" ? styles.user : styles.assistant]}>
            <Text style={[text.body, item.role === "user" && { color: colors.onGreen }]}>
              {item.role === "assistant" ? (item.content ? withLinks(item.content) : "Thinking…") : item.content}
            </Text>
          </View>
        )}
      />
      <View style={styles.composer}>
        {error && <ErrorBox message={error} />}
        {credits > 0 ? (
          <>
            <Text style={text.small}>{credits} credits left · 1 per message</Text>
            <View style={{ flexDirection: "row", gap: 8, alignItems: "flex-end" }}>
              <TextInput
                style={styles.input}
                placeholder="Ask the coach…"
                value={input}
                onChangeText={setInput}
                maxLength={2000}
                multiline
                editable={!busy}
              />
              <View style={{ width: 84 }}>
                <Button title="Send" onPress={send} busy={busy} disabled={!input.trim()} />
              </View>
            </View>
          </>
        ) : (
          <View style={{ gap: 8 }}>
            <Text style={{ textAlign: "center", color: colors.muted }}>You have no credits left on your account.</Text>
            {iapAvailable && <Button title="Get more credits" variant="secondary" onPress={() => router.push("/account")} />}
          </View>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  bubble: { maxWidth: "85%", borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10 },
  user: { alignSelf: "flex-end", backgroundColor: colors.green },
  assistant: { alignSelf: "flex-start", backgroundColor: colors.raised },
  composer: { padding: 12, gap: 8, borderTopWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  input: {
    flex: 1,
    minHeight: 48,
    maxHeight: 120,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
  },
  link: { color: colors.green, fontWeight: "700" },
});
