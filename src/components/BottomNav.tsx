import type { ReactNode } from "react";

export type TabKey = "templates" | "workout" | "history" | "settings";

type Tab = {
  key: TabKey;
  label: string;
  icon: ReactNode;
};

const tabs: Tab[] = [
  { key: "templates", label: "Templates", icon: "📋" },
  { key: "workout", label: "Workout", icon: "🏋️" },
  { key: "history", label: "History", icon: "🕒" },
  { key: "settings", label: "Settings", icon: "⚙️" }
];

export const BottomNav = ({ active, onChange }: { active: TabKey; onChange: (key: TabKey) => void }) => {
  return (
    <nav className="bottom-nav">
      {tabs.map((tab) => (
        <button
          key={tab.key}
          className={`bottom-nav__item ${active === tab.key ? "is-active" : ""}`}
          onClick={() => onChange(tab.key)}
          type="button"
        >
          <span className="bottom-nav__icon" aria-hidden="true">
            {tab.icon}
          </span>
          <span className="bottom-nav__label">{tab.label}</span>
        </button>
      ))}
    </nav>
  );
};
