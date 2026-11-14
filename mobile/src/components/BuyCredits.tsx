import { useEffect, useState } from "react";
import { Text } from "react-native";
import type { PurchasesStoreProduct } from "react-native-purchases";
import { api } from "~/lib/api";
import { useAuth } from "~/lib/auth";
import { buyCredits, CREDITS_IN_PRODUCT, getCreditProduct, iapAvailable } from "~/lib/iap";
import type { User } from "~/lib/types";
import { Button, Card, ErrorBox, Muted, text } from "~/components/ui";

/**
 * "Buy 10 credits – €0.99" with Apple's in-app purchase. The credits are added by the backend when
 * RevenueCat's webhook arrives (usually a few seconds), so after paying this waits for the balance to go up.
 * Renders nothing where buying is not possible (Expo Go, no RevenueCat key, product not found).
 */
export function BuyCredits() {
  const { user, refreshUser } = useAuth();
  const [product, setProduct] = useState<PurchasesStoreProduct | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!iapAvailable || !user) return;
    let alive = true;
    getCreditProduct(user.id)
      .then((p) => alive && setProduct(p))
      .catch(() => alive && setProduct(null));
    return () => {
      alive = false;
    };
  }, [user?.id]);

  if (!iapAvailable || !product) return null;

  async function buy() {
    if (!product) return;
    setBusy(true);
    setError(null);
    setStatus(null);
    const before = user?.credits ?? 0;
    try {
      if ((await buyCredits(product)) === "cancelled") return;
      setStatus("Payment received. Adding your credits…");
      for (let i = 0; i < 20; i++) {
        const fresh = await api<User>("/api/account").catch(() => null);
        if (fresh && fresh.credits > before) {
          setStatus(`${CREDITS_IN_PRODUCT} credits added.`);
          break;
        }
        await new Promise((r) => setTimeout(r, 2000));
        if (i === 19) setStatus("Payment received. Your credits will appear shortly; pull down or reopen this tab.");
      }
      await refreshUser();
    } catch (err) {
      setError(`The purchase did not go through: ${(err as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <Text style={text.h2}>Get more credits</Text>
      <Button title={`Buy ${CREDITS_IN_PRODUCT} credits – ${product.priceString}`} onPress={buy} busy={busy} />
      {status && <Muted>{status}</Muted>}
      {error && <ErrorBox message={error} />}
      <Muted>One-time purchase through the App Store. 1 credit = 1 full analysis or 1 chat message.</Muted>
    </Card>
  );
}
