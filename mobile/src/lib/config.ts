/**
 * The address the app talks to: the web app, which serves /mobile-pose.html and the tour-pro images and forwards
 * /api to the backend.
 * Override for development with EXPO_PUBLIC_API_URL (e.g. a preview deployment).
 * The app needs a deployed backend: a phone cannot reach a server running on your computer.
 */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? "https://ai-swing-analyzer-skgu.vercel.app").replace(/\/+$/, "");

/** The privacy policy, also linked in App Store Connect. */
export const PRIVACY_URL = `${API_URL}/privacy`;
export const SUPPORT_URL = `${API_URL}/support`;

/** "Night range": the same dark floodlit look as the web app. */
export const colors = {
  bg: "#08171c",
  card: "#10272a",
  raised: "#163334",
  border: "#24453f",
  text: "#eef4f0",
  text2: "#c4d4cb",
  muted: "#8aa398",
  /** the one accent (buttons, "in range") */
  green: "#a6e35a",
  /** text on top of the accent colour */
  onGreen: "#0b1a10",
  greenDim: "#17331f",
  teal: "#43c6bf",
  flame: "#f2a04a",
  flameDim: "#3d2e17",
  red: "#ff7a6b",
  redDim: "#3a1d20",
  amber: "#f2a04a",
};

export const fonts = {
  regular: "BricolageGrotesque_400Regular",
  medium: "BricolageGrotesque_500Medium",
  bold: "BricolageGrotesque_700Bold",
  heavy: "BricolageGrotesque_800ExtraBold",
};
