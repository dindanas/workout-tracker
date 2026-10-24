import {
  createContext,
  useContext,
  useEffect,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { browserAdapter, WorkoutStore } from "../storage/storage";
const store = new WorkoutStore(browserAdapter());
const Context = createContext(store);
export function AppStateProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    void store.flush();
    const storage = () => store.externalChange();
    const visibility = () => {
      if (document.visibilityState === "hidden") void store.flush();
      else store.externalChange();
    };
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (store.getSnapshot().data && store.getSnapshot().status !== "saved") {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("storage", storage);
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("beforeunload", beforeUnload);
    return () => {
      window.removeEventListener("storage", storage);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("beforeunload", beforeUnload);
    };
  }, []);
  return <Context.Provider value={store}>{children}</Context.Provider>;
}
export function useApp() {
  const store = useContext(Context);
  return { ...useSyncExternalStore(store.subscribe, store.getSnapshot), store };
}
