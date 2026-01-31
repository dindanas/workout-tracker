import { ScreenHeader } from "../components/ScreenHeader";

export const SettingsPage = () => {
  return (
    <section className="page">
      <ScreenHeader title="Settings" subtitle="Offline-first features coming soon." />
      <div className="card card--empty">
        <h2>Stay tuned</h2>
        <p>We'll add backups, units, and timers next.</p>
      </div>
    </section>
  );
};
