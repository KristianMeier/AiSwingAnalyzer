import type React from "react";
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { WebView as RNWebView, type WebViewMessageEvent, type WebViewProps } from "react-native-webview";

// react-native-webview's class typing defaults its generic to `undefined`, which makes the props `never`.
type WebViewHandle = { postMessage(message: string): void };
const WebView = RNWebView as unknown as React.ComponentType<WebViewProps & { ref?: React.Ref<WebViewHandle> }>;
import type { Landmark } from "@ai-swing/swing-core";
import { API_URL } from "./config";

/**
 * Pose detection on the phone. A hidden WebView loads the website's
 * /mobile-pose.html, which runs the same MediaPipe model as the website;
 * the app sends it one JPEG frame at a time and gets 33 landmarks back.
 * The frames never leave the phone through this channel.
 */
interface PoseState {
  ready: boolean;
  error: string | null;
  detect(jpegBase64: string): Promise<Landmark[] | null>;
}

const PoseContext = createContext<PoseState | null>(null);
const FRAME_TIMEOUT_MS = 20_000;

export function PoseProvider({ children }: { children: ReactNode }) {
  const webview = useRef<WebViewHandle>(null);
  const pending = useRef(new Map<string, { resolve: (l: Landmark[] | null) => void; reject: (e: Error) => void; timer: ReturnType<typeof setTimeout> }>());
  const nextId = useRef(0);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const readyWaiters = useRef<(() => void)[]>([]);

  const onMessage = useCallback((e: WebViewMessageEvent) => {
    let msg: { type: string; id?: string; landmarks?: Landmark[] | null; message?: string };
    try {
      msg = JSON.parse(e.nativeEvent.data);
    } catch {
      return;
    }
    if (msg.type === "ready") {
      setReady(true);
      setError(null);
      readyWaiters.current.splice(0).forEach((w) => w());
      return;
    }
    const job = msg.id ? pending.current.get(msg.id) : undefined;
    if (msg.type === "result" && job) {
      clearTimeout(job.timer);
      pending.current.delete(msg.id!);
      job.resolve(msg.landmarks ?? null);
    } else if (msg.type === "error") {
      if (job) {
        clearTimeout(job.timer);
        pending.current.delete(msg.id!);
        job.reject(new Error(msg.message ?? "Pose detection failed."));
      } else {
        setError(msg.message ?? "The pose model could not be loaded.");
      }
    }
  }, []);

  const waitUntilReady = useCallback(
    () =>
      new Promise<void>((resolve, reject) => {
        if (ready) return resolve();
        const t = setTimeout(() => reject(new Error("The pose model did not load. Check your connection and try again.")), 45_000);
        readyWaiters.current.push(() => {
          clearTimeout(t);
          resolve();
        });
      }),
    [ready],
  );

  const detect = useCallback(
    async (jpegBase64: string) => {
      await waitUntilReady();
      const id = String(nextId.current++);
      return new Promise<Landmark[] | null>((resolve, reject) => {
        const timer = setTimeout(() => {
          pending.current.delete(id);
          reject(new Error("Pose detection timed out."));
        }, FRAME_TIMEOUT_MS);
        pending.current.set(id, { resolve, reject, timer });
        webview.current?.postMessage(JSON.stringify({ type: "detect", id, jpeg: jpegBase64 }));
      });
    },
    [waitUntilReady],
  );

  const value = useMemo(() => ({ ready, error, detect }), [ready, error, detect]);

  return (
    <PoseContext.Provider value={value}>
      {children}
      <View style={styles.hidden} pointerEvents="none">
        <WebView
          ref={webview}
          source={{ uri: `${API_URL}/mobile-pose.html` }}
          onMessage={onMessage}
          originWhitelist={[API_URL]}
          javaScriptEnabled
          onError={() => setError("The pose model could not be loaded. Check your connection.")}
        />
      </View>
    </PoseContext.Provider>
  );
}

export function usePose(): PoseState {
  const ctx = useContext(PoseContext);
  if (!ctx) throw new Error("usePose must be used inside PoseProvider");
  return ctx;
}

const styles = StyleSheet.create({
  // Must stay mounted (and not zero-sized) so WKWebView keeps running its JavaScript.
  hidden: { position: "absolute", width: 2, height: 2, opacity: 0, left: -10, top: -10 },
});
