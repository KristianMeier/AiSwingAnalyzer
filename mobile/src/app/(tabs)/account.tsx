import { useCallback, useState } from "react";
import { Alert, ScrollView, StyleSheet, Text } from "react-native";
import { router, useFocusEffect } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useAuth } from "~/lib/auth";
import { api } from "~/lib/api";
import { PRIVACY_URL, SUPPORT_URL, colors } from "~/lib/config";
import { Button, Card, ErrorBox, Muted, text } from "~/components/ui";
import { BuyCredits } from "~/components/BuyCredits";

export default function Account() {
  const { user, logout, refreshUser } = useAuth();
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Credits change after analyses, chats and purchases; re-read them when the user comes back to this tab.
  useFocusEffect(
    useCallback(() => {
      void refreshUser();
    }, [refreshUser]),
  );

  function confirmDelete() {
    Alert.alert(
      "Delete account?",
      "This permanently deletes your account, all analyses, chat messages and uploaded images. It cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            setDeleting(true);
            setError(null);
            try {
              await api("/api/account", { method: "DELETE" });
              await logout();
            } catch (err) {
              setError((err as Error).message);
              setDeleting(false);
            }
          },
        },
      ],
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      {user?.isGuest && (
        <Card style={{ borderColor: colors.green }}>
          <Text style={text.h2}>You are trying the app as a guest</Text>
          <Text style={text.body}>Create a free account to keep your analyses and get 4 more credits.</Text>
          <Button title="Create account" onPress={() => router.push("/login")} />
        </Card>
      )}
      <Card>
        <Text style={text.small}>Signed in as</Text>
        <Text style={[text.body, { fontWeight: "600" }]}>{user?.isGuest ? "Guest" : user?.email}</Text>
        <Text style={[text.small, { marginTop: 8 }]}>Credits</Text>
        <Text style={styles.credits}>{user?.credits ?? 0}</Text>
        <Muted>1 credit = 1 full analysis or 1 chat message.</Muted>
      </Card>
      <BuyCredits />
      <Card>
        <Button title="Help & support" variant="secondary" onPress={() => WebBrowser.openBrowserAsync(SUPPORT_URL)} />
        <Button title="Privacy policy" variant="secondary" onPress={() => WebBrowser.openBrowserAsync(PRIVACY_URL)} />
        <Button title="Log out" variant="secondary" onPress={logout} />
      </Card>
      <Card style={{ borderColor: colors.red }}>
        <Text style={text.h2}>Delete account</Text>
        <Text style={text.body}>Permanently deletes your account, all analyses, chat messages and uploaded images.</Text>
        {error && <ErrorBox message={error} />}
        <Button title="Delete my account" variant="danger" onPress={confirmDelete} busy={deleting} />
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 16 },
  credits: { fontSize: 34, fontWeight: "800", color: colors.green },
});
