import { Icon, type IconName } from "./Icon";
export type Tab = "workout" | "routines" | "history" | "settings";
const tabs: { id: Tab; label: string; icon: IconName }[] = [
  { id: "workout", label: "Workout", icon: "workout" },
  { id: "routines", label: "Routines", icon: "routines" },
  { id: "history", label: "History", icon: "history" },
  { id: "settings", label: "Settings", icon: "settings" },
];
export function BottomNav({
  active,
  navigate,
}: {
  active: Tab;
  navigate: (tab: Tab) => void;
}) {
  return (
    <nav className="bottom-nav" aria-label="Main navigation">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          aria-current={active === tab.id ? "page" : undefined}
          onClick={() => navigate(tab.id)}
        >
          <Icon name={tab.icon} />
          {tab.label}
        </button>
      ))}
    </nav>
  );
}
