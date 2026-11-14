import { Platform } from "react-native";
import Constants, { ExecutionEnvironment } from "expo-constants";
import Purchases, { PRODUCT_CATEGORY, PURCHASES_ERROR_CODE, type PurchasesStoreProduct } from "react-native-purchases";
import { APPLE_CREDIT_PRODUCTS } from "@ai-swing/swing-core";

/**
 * In-app purchase of credits through Apple, via RevenueCat.
 *
 * The app logs in to RevenueCat with our own user id, so RevenueCat's webhook can tell the backend
 * (POST /api/revenuecat/webhook) whose account to credit; the app never grants credits itself.
 * The key is RevenueCat's public Apple SDK key (appl_…), set in eas.json as EXPO_PUBLIC_REVENUECAT_IOS_KEY.
 * Expo Go cannot buy (RevenueCat only mocks purchases there), so buying is hidden in Expo Go.
 */
const KEY = process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY ?? "";
export const CREDIT_PRODUCT_ID = "credits_10";
export const CREDITS_IN_PRODUCT = APPLE_CREDIT_PRODUCTS[CREDIT_PRODUCT_ID] ?? 0;

export const iapAvailable =
  Platform.OS === "ios" && KEY.length > 0 && Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;

let configuredFor: string | null = null;

/** Keeps RevenueCat's user in step with the logged-in account (call whenever the user changes). */
export async function identifyIapUser(userId: string | null): Promise<void> {
  if (!iapAvailable) return;
  try {
    if (userId && configuredFor === null) {
      Purchases.configure({ apiKey: KEY, appUserID: userId });
      configuredFor = userId;
    } else if (userId && userId !== configuredFor) {
      await Purchases.logIn(userId);
      configuredFor = userId;
    } else if (!userId && configuredFor) {
      await Purchases.logOut().catch(() => {}); // fails harmlessly if already anonymous
      configuredFor = "";
    }
  } catch {
    // Buying is then unavailable; everything else in the app keeps working.
  }
}

/** The credit product with its localised App Store price, or null when it cannot be sold right now. */
export async function getCreditProduct(userId: string): Promise<PurchasesStoreProduct | null> {
  if (!iapAvailable) return null;
  await identifyIapUser(userId); // child effects run before the AuthProvider's, so make sure here
  if (!configuredFor) return null;
  const products = await Purchases.getProducts([CREDIT_PRODUCT_ID], PRODUCT_CATEGORY.NON_SUBSCRIPTION);
  return products[0] ?? null;
}

/** Shows Apple's payment sheet. Resolves "bought" or "cancelled"; throws on a real error. */
export async function buyCredits(product: PurchasesStoreProduct): Promise<"bought" | "cancelled"> {
  try {
    await Purchases.purchaseStoreProduct(product);
    return "bought";
  } catch (err) {
    const e = err as { userCancelled?: boolean | null; code?: string };
    if (e.userCancelled || e.code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR) return "cancelled";
    throw err;
  }
}
