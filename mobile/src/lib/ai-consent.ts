import { Alert } from "react-native";
import * as SecureStore from "expo-secure-store";
import * as WebBrowser from "expo-web-browser";
import { PRIVACY_URL } from "~/lib/config";

/**
 * Apple guideline 5.1.2(i): before personal data is shared with a third-party AI, the app must say so and get
 * permission. Asked once per device, before the first swing is filmed or picked.
 */
const KEY = "ai-consent-v1";

export const AI_CONSENT_TEXT =
  "To analyse your swing, up to 30 still images from your video, the measured body positions and your chat messages " +
  "are sent to Anthropic, the company behind the Claude AI, which writes the feedback. Your video itself stays on your " +
  "phone. Anthropic does not use this data to train its models.";

export async function hasAiConsent(): Promise<boolean> {
  return (await SecureStore.getItemAsync(KEY).catch(() => null)) === "yes";
}

/** Resolves true when the user has agreed (now or before). */
export async function ensureAiConsent(): Promise<boolean> {
  if (await hasAiConsent()) return true;
  const answer = await new Promise<"agree" | "cancel" | "policy">((resolve) =>
    Alert.alert("Your images are analysed by AI", AI_CONSENT_TEXT, [
      { text: "Privacy policy", onPress: () => resolve("policy") },
      { text: "Not now", style: "cancel", onPress: () => resolve("cancel") },
      { text: "I agree", onPress: () => resolve("agree") },
    ], { cancelable: true, onDismiss: () => resolve("cancel") }),
  );
  if (answer === "policy") {
    await WebBrowser.openBrowserAsync(PRIVACY_URL);
    return ensureAiConsent();
  }
  if (answer !== "agree") return false;
  await SecureStore.setItemAsync(KEY, "yes").catch(() => {});
  return true;
}
