import { FileText, History, KanbanSquare, Key, PenLine, Send } from "lucide-react";
import type { ActiveTab } from "../../types";
import { BrandMark } from "../ui/BrandMark";

const NAV = [
  { id: "generator" as ActiveTab, label: "Generator", icon: Send },
  { id: "tracker" as ActiveTab, label: "Tracker", icon: KanbanSquare },
  { id: "history" as ActiveTab, label: "History", icon: History },
  { id: "resume" as ActiveTab, label: "Resume", icon: FileText },
  { id: "style" as ActiveTab, label: "Writing style", icon: PenLine },
  { id: "config" as ActiveTab, label: "Settings", icon: Key },
];

export function Sidebar({
  activeTab,
  onChange,
  online,
  attention,
  badges,
}: {
  activeTab: ActiveTab;
  onChange: (t: ActiveTab) => void;
  online: boolean;
  /** Tabs that need the user's attention (e.g. missing API keys). */
  attention?: ActiveTab[];
  /** Small counters next to a tab (e.g. follow-ups due). */
  badges?: Partial<Record<ActiveTab, number>>;
}) {
  return (
    <aside className="flex w-16 shrink-0 flex-col justify-between border-r border-border bg-surface-sidebar px-3 py-5 lg:w-60 lg:px-4">
      <div>
        <div className="mb-4 flex items-center gap-2.5 px-1 py-2 lg:px-2">
          <BrandMark className="h-5 w-auto shrink-0 text-black dark:text-ink lg:h-6" />
          <div className="hidden lg:block">
            <h1 className="font-serif text-[15px] uppercase leading-none tracking-[0.16em] text-ink">Cold Open</h1>
          </div>
        </div>
        <nav className="flex flex-col gap-1" aria-label="Main">
          {NAV.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => onChange(id)}
              title={label}
              aria-current={activeTab === id ? "page" : undefined}
              className={`relative flex h-9 w-full items-center justify-center gap-2.5 rounded-md px-3 text-[14px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:justify-start ${
                activeTab === id
                  ? "bg-primary font-semibold text-primary-fg shadow-md shadow-primary/30 dark:bg-surface-raised dark:text-ink before:absolute before:bottom-1.5 before:left-0 before:top-1.5 before:w-0.5 before:rounded-full before:bg-accent"
                  : "text-ink-muted hover:bg-surface-raised/40 hover:text-ink"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden />
              <span className="hidden lg:inline">{label}</span>
              {!!badges?.[id] && (
                <span
                  className="absolute right-1 top-1 min-w-[1.1rem] rounded-full bg-status-warning px-1 text-center text-[10px] font-bold text-surface-page lg:static lg:ml-auto"
                  aria-label={`${badges[id]} need attention`}
                >
                  {badges[id]}
                </span>
              )}
              {attention?.includes(id) && (
                <span
                  className="absolute right-2 top-2 h-2 w-2 rounded-full bg-status-warning lg:static lg:ml-auto"
                  aria-label="Needs attention"
                />
              )}
            </button>
          ))}
        </nav>
      </div>
      <div
        className="flex items-center justify-center gap-2 border-t border-border pt-3 text-[12px] lg:justify-start lg:px-2"
        role="status"
      >
        <span
          className={`h-2 w-2 rounded-full ${online ? "bg-status-success" : "animate-pulse bg-status-danger"}`}
          aria-hidden
        />
        <span className={`hidden lg:inline ${online ? "text-ink-faint" : "text-status-danger"}`}>
          {online ? "Backend connected" : "Backend offline"}
        </span>
      </div>
    </aside>
  );
}
