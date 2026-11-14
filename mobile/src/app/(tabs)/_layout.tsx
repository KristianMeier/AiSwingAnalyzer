import { Redirect, Tabs } from "expo-router";
import { ActivityIndicator, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "~/lib/auth";
import { colors } from "~/lib/config";

export default function TabsLayout() {
  const { loading, user } = useAuth();
  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.bg }}>
        <ActivityIndicator color={colors.green} />
      </View>
    );
  }
  if (!user) return <Redirect href="/login" />;

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.green,
        headerTitleStyle: { color: colors.text },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: "Analyse", tabBarIcon: ({ color, size }) => <Ionicons name="golf-outline" color={String(color)} size={size} /> }}
      />
      <Tabs.Screen
        name="analyses"
        options={{ title: "My analyses", tabBarIcon: ({ color, size }) => <Ionicons name="list-outline" color={String(color)} size={size} /> }}
      />
      <Tabs.Screen
        name="account"
        options={{ title: "Account", tabBarIcon: ({ color, size }) => <Ionicons name="person-circle-outline" color={String(color)} size={size} /> }}
      />
    </Tabs>
  );
}
