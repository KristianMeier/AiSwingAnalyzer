/**
 * The address the app talks to: the web app, which serves /mobile-pose.html and the tour-pro images and forwards
 * /api to the backend.
 * Override for development with EXPO_PUBLIC_API_URL (e.g. a preview deployment).
 * The app needs a deployed backend: a phone cannot reach a server running on your computer.
 */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? "https://ai-swing-analyzer.vercel.app").replace(/\/+$/, "");

/** The privacy policy, also linked in App Store Connect. */
export const PRIVACY_URL = `${API_URL}/privacy`;
export const SUPPORT_URL = `${API_URL}/support`;

export const colors = {
  green: "#24713b",
  greenDark: "#0f3119",
  greenLight: "#f1f8f2",
  sand: "#f6f1e7",
  bg: "#fafaf7",
  card: "#ffffff",
  text: "#18201a",
  muted: "#6b6b66",
  border: "#e7e5e4",
  red: "#c53030",
  amber: "#b7791f",
};
