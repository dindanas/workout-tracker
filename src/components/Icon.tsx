export type IconName =
  "workout" | "routines" | "history" | "settings" | "arrow";
const paths: Record<IconName, string> = {
  workout: "M4 9v6m3-9v12m10-12v12m3-9v6M7 12h10",
  routines: "M5 4h14v16H5zM8 8h8M8 12h8M8 16h5",
  history: "M4 8a9 9 0 1 1-1 6M3 3v6h6m3-3v6l4 2",
  settings:
    "M9 3h6l1 3 3 1 2 5-2 5-3 1-1 3H9l-1-3-3-1-2-5 2-5 3-1zM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  arrow: "M5 19 19 5M5 5h14v14",
};
export function Icon({ name }: { name: IconName }) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}
