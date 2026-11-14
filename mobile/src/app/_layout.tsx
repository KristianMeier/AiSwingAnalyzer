import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { AuthProvider } from "~/lib/auth";
import { PoseProvider } from "~/lib/pose";
import { colors } from "~/lib/config";

export default function RootLayout() {
  return (
    <AuthProvider>
      <PoseProvider>
        <StatusBar style="dark" />
        <Stack
          screenOptions={{
            headerTintColor: colors.green,
            headerTitleStyle: { color: colors.text },
            contentStyle: { backgroundColor: colors.bg },
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="login" options={{ headerShown: false }} />
          <Stack.Screen name="record" options={{ presentation: "fullScreenModal", headerShown: false }} />
          <Stack.Screen name="analysis/[id]" options={{ title: "Your swing" }} />
          <Stack.Screen name="chat/[id]" options={{ title: "AI coach" }} />
        </Stack>
      </PoseProvider>
    </AuthProvider>
  );
}
