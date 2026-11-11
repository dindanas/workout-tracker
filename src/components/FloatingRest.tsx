import { useEffect, useState } from "react";
import type { Data } from "../domain/model";
import type { Action } from "../domain/transitions";
export function FloatingRest({
  data,
  act,
}: {
  data: Data;
  act: (a: Action) => boolean;
}) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const t = setInterval(tick, 500);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);
  const remaining = data.timer
    ? Math.max(0, Math.ceil((Date.parse(data.timer.endAt) - now) / 1000))
    : 0;
  if (!remaining) return null;
  return (
    <aside className="floating-rest" aria-label="Active rest countdown">
      <strong role="timer" aria-live="off">
        Rest {Math.floor(remaining / 60)}:
        {String(remaining % 60).padStart(2, "0")}
      </strong>
      <button onClick={() => act({ type: "rest", seconds: null })}>
        Skip rest
      </button>
    </aside>
  );
}
