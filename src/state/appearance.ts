import { useLayoutEffect, useState } from "react";

export type Appearance = "dark" | "light" | "system";
const key = "workout-tracker/appearance";

function readAppearance(): Appearance {
  try {
    const saved = localStorage.getItem(key);
    if (saved === "light" || saved === "system") return saved;
  } catch {
    // Appearance can still be changed for this visit without storage access.
  }
  return "dark";
}

export function useAppearance() {
  const [appearance, setAppearance] = useState(readAppearance);

  useLayoutEffect(() => {
    const system = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const root = document.documentElement;
      root.dataset.theme =
        appearance === "system"
          ? system.matches
            ? "dark"
            : "light"
          : appearance;
      const pageColor = getComputedStyle(root)
        .getPropertyValue("--page")
        .trim();
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute("content", pageColor);
    };
    apply();
    if (appearance !== "system") return;
    system.addEventListener("change", apply);
    return () => system.removeEventListener("change", apply);
  }, [appearance]);

  return {
    appearance,
    changeAppearance: (value: Appearance) => {
      setAppearance(value);
      try {
        localStorage.setItem(key, value);
      } catch {
        // Keep the selected appearance for this visit.
      }
    },
  };
}
