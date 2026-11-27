import { useRef, useState, type ReactNode } from "react";

export function SwipeToRemove({
  children,
  remove,
  name,
  enabled,
}: {
  children: ReactNode;
  remove: () => void;
  name: string;
  enabled: boolean;
}) {
  const start = useRef<{ x: number; y: number } | null>(null);
  const [offset, setOffset] = useState(0);
  return (
    <div
      className="swipe-exercise"
      style={{ touchAction: enabled ? "pan-y" : "auto" }}
      onPointerDown={(event) => {
        if (
          !enabled ||
          event.button !== 0 ||
          (event.target as HTMLElement).closest(
            "input, button, summary, a, select, textarea",
          )
        )
          return;
        start.current = { x: event.clientX, y: event.clientY };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={(event) => {
        if (!start.current) return;
        const dx = event.clientX - start.current.x;
        const dy = event.clientY - start.current.y;
        if (Math.abs(dy) > 20 && Math.abs(dy) > Math.abs(dx)) {
          start.current = null;
          setOffset(0);
          return;
        }
        setOffset(Math.max(-100, Math.min(0, dx)));
      }}
      onPointerUp={() => {
        if (start.current) setOffset((value) => (value < -60 ? -100 : 0));
        start.current = null;
      }}
      onPointerCancel={() => {
        start.current = null;
        setOffset(0);
      }}
    >
      {offset < 0 && (
        <button
          className="swipe-remove danger"
          aria-label={`Remove ${name} from workout`}
          onClick={remove}
        >
          Remove
        </button>
      )}
      <div
        className="swipe-surface"
        style={{ transform: `translateX(${offset}px)` }}
      >
        {children}
        {offset === -100 && (
          <button className="quiet" onClick={() => setOffset(0)}>
            Keep exercise
          </button>
        )}
      </div>
    </div>
  );
}
