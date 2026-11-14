/** Hands a freshly recorded clip from the camera screen back to the Analyse screen. */
let pending: { uri: string; name: string } | null = null;

export function setPendingVideo(v: { uri: string; name: string }) {
  pending = v;
}

export function takePendingVideo(): { uri: string; name: string } | null {
  const v = pending;
  pending = null;
  return v;
}
