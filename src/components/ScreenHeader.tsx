import type { ReactNode } from "react";

export const ScreenHeader = ({
  title,
  subtitle,
  action
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) => {
  return (
    <header className="screen-header">
      <div>
        <p className="screen-header__eyebrow">Workout Tracker</p>
        <h1>{title}</h1>
        {subtitle ? <p className="screen-header__subtitle">{subtitle}</p> : null}
      </div>
      {action ? <div className="screen-header__action">{action}</div> : null}
    </header>
  );
};
