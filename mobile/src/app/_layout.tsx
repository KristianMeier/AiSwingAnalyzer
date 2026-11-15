import { useEffect, useRef, useState } from "react";
import { Animated, StyleSheet } from "react-native";
import { Image } from "expo-image";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as SplashScreen from "expo-splash-screen";
import {
  BricolageGrotesque_400Regular,
  BricolageGrotesque_500Medium,
  BricolageGrotesque_700Bold,
  BricolageGrotesque_800ExtraBold,
  useFonts,
} from "@expo-google-fonts/bricolage-grotesque";
import { AuthProvider, useAuth } from "~/lib/auth";
import { PoseProvider } from "~/lib/pose";
import { colors, fonts } from "~/lib/config";

// The native splash stays up until the intro screen below has taken over without a flash.
void SplashScreen.preventAutoHideAsync();

/** How long the intro is shown at least, so it is seen and not just a flicker. */
const INTRO_MS = 1600;

/** The intro: the full-screen picture over the app until the fonts and the login check are ready, then it fades out. */
function Intro({ ready }: { ready: boolean }) {
  const opacity = useRef(new Animated.Value(1)).current;
  const [gone, setGone] = useState(false);
  const [minTime, setMinTime] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setMinTime(true), INTRO_MS);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (ready && minTime) {
      Animated.timing(opacity, { toValue: 0, duration: 450, useNativeDriver: true }).start(() => setGone(true));
    }
  }, [ready, minTime, opacity]);

  if (gone) return null;
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity, backgroundColor: "#282828" }]}>
      <Image
        source={require("../../assets/splash.png")}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        onLoad={() => void SplashScreen.hideAsync()}
      />
    </Animated.View>
  );
}

function Shell() {
  const { loading } = useAuth();
  const [fontsLoaded] = useFonts({
    BricolageGrotesque_400Regular,
    BricolageGrotesque_500Medium,
    BricolageGrotesque_700Bold,
    BricolageGrotesque_800ExtraBold,
  });

  return (
    <>
      <StatusBar style="light" />
      {fontsLoaded && (
        <Stack
          screenOptions={{
            headerTintColor: colors.green,
            headerStyle: { backgroundColor: colors.bg },
            headerTitleStyle: { color: colors.text, fontFamily: fonts.bold },
            contentStyle: { backgroundColor: colors.bg },
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="login" options={{ headerShown: false }} />
          <Stack.Screen name="record" options={{ presentation: "fullScreenModal", headerShown: false }} />
          <Stack.Screen name="analysis/[id]" options={{ title: "Your swing" }} />
          <Stack.Screen name="chat/[id]" options={{ title: "AI coach" }} />
        </Stack>
      )}
      <Intro ready={fontsLoaded && !loading} />
    </>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <PoseProvider>
        <Shell />
      </PoseProvider>
    </AuthProvider>
  );
}
