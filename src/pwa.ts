import { useEffect, useState } from "react";
declare const __BUILD_ID__: string;
export function usePwa() {
  const [offline, setOffline] = useState(false);
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  const [changed, setChanged] = useState(false);
  useEffect(() => {
    if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
    let disposed = false;
    let registration: ServiceWorkerRegistration | undefined;
    const checkReady = async () => {
      const reg = await navigator.serviceWorker.ready;
      const channel = new MessageChannel();
      channel.port1.onmessage = (event) => {
        if (!disposed)
          setOffline(
            event.data?.ready === true && event.data?.build === __BUILD_ID__,
          );
        channel.port1.close();
      };
      reg.active?.postMessage({ type: "READY" }, [channel.port2]);
    };
    const controller = () => {
      if (!disposed) {
        setChanged(true);
        void checkReady();
      }
    };
    const checkUpdate = () => {
      if (document.visibilityState === "visible") {
        void checkReady();
        void registration?.update().catch(() => undefined);
      }
    };
    navigator.serviceWorker.addEventListener("controllerchange", controller);
    document.addEventListener("visibilitychange", checkUpdate);
    void navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`, {
        scope: import.meta.env.BASE_URL,
        updateViaCache: "none",
      })
      .then((reg) => {
        registration = reg;
        if (disposed) return;
        if (reg.waiting) setWaiting(reg.waiting);
        reg.addEventListener("updatefound", () => {
          const worker = reg.installing;
          worker?.addEventListener("statechange", () => {
            if (disposed) return;
            if (!disposed && worker.state === "installed" && reg.waiting)
              setWaiting(reg.waiting);
            if (worker.state === "activated") {
              setWaiting(null);
              void checkReady();
            }
          });
        });
        void checkReady();
      })
      .catch(() => {
        if (!disposed) setOffline(false);
      });
    return () => {
      disposed = true;
      navigator.serviceWorker.removeEventListener(
        "controllerchange",
        controller,
      );
      document.removeEventListener("visibilitychange", checkUpdate);
    };
  }, []);
  return { offline, waiting, changed };
}
