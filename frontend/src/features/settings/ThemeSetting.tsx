import { Monitor, Moon, Sun } from "lucide-react";
import { useState } from "react";
import { getStoredTheme, setTheme, type ThemeChoice } from "../../lib/theme";

const OPTIONS = [
  { value: "light" as ThemeChoice, label: "Light", icon: Sun },
  { value: "dark" as ThemeChoice, label: "Dark", icon: Moon },
  { value: "system" as ThemeChoice, label: "System", icon: Monitor },
];

export function ThemeSetting() {
  const [choice, setChoice] = useState<ThemeChoice>(() => getStoredTheme());

  const pick = (value: ThemeChoice) => {
    setTheme(value);
    setChoice(value);
  };

  return (
    <section className="card space-y-3 p-6" aria-label="Appearance">
      <div>
        <h3 className="font-serif text-[18px] text-ink">Appearance</h3>
        <p className="text-xs text-ink-muted">Light, dark, or follow your system.</p>
      </div>
      <div role="group" aria-label="Theme" className="flex flex-wrap gap-2">
        {OPTIONS.map(({ value, label, icon: Icon }) => (
          <button
            key={value}
            type="button"
            aria-pressed={choice === value}
            onClick={() => pick(value)}
            className={`btn ${choice === value ? "btn-primary" : "btn-secondary"}`}
          >
            <Icon className="h-4 w-4" aria-hidden /> {label}
          </button>
        ))}
      </div>
    </section>
  );
}
