type MapsWindow = Window & {
  google?: typeof google;
  synapseMapsReady?: () => void;
  gm_authFailure?: () => void;
};

let loading: Promise<typeof google.maps> | undefined;
const authErrors = new Set<() => void>();

export function onGoogleMapAuthError(handler: () => void) {
  authErrors.add(handler);
  return () => { authErrors.delete(handler); };
}

/** Lazy-load only when the authenticated user opens the map picker. */
export function loadGoogleBusinessMap(key: string): Promise<typeof google.maps> {
  const w = window as MapsWindow;
  if (w.google?.maps?.importLibrary) return Promise.resolve(w.google.maps);
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    const previousFailure = w.gm_authFailure;
    let timer: ReturnType<typeof setTimeout>;
    const fail = () => {
      clearTimeout(timer);
      script.remove();
      delete w.synapseMapsReady;
      loading = undefined;
      reject(new Error("โหลดแผนที่ไม่ได้"));
    };
    w.gm_authFailure = () => {
      for (const handler of authErrors) handler();
      previousFailure?.();
      fail();
    };
    w.synapseMapsReady = () => {
      clearTimeout(timer);
      delete w.synapseMapsReady;
      if (w.google?.maps?.importLibrary) resolve(w.google.maps);
      else fail();
    };
    script.async = true;
    script.onerror = fail;
    script.src = "https://maps.googleapis.com/maps/api/js?" + new URLSearchParams({
      key, callback: "synapseMapsReady", loading: "async", v: "weekly", language: "th", region: "TH",
    }).toString();
    timer = setTimeout(fail, 15000);
    document.head.append(script);
  });
  return loading;
}
