import { useEffect, useState } from "react";
import { api } from "../api";

/** Settings switch for the feature-use tracking that the banner asked about. */
export function UsageConsentToggle() {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .getUsageConsent()
      .then((c) => setEnabled(c.enabled))
      .catch(() => setError("Could not load this setting."));
  }, []);

  const change = (next: boolean) => {
    setError("");
    api
      .setUsageConsent(next)
      .then((c) => setEnabled(c.enabled))
      .catch(() => setError("Could not save this setting."));
  };

  return (
    <section className="card space-y-2 p-6" aria-label="Usage tracking">
      <label className="flex items-start gap-3 text-sm text-ink">
        <input
          type="checkbox"
          className="mt-1 accent-primary"
          checked={enabled === true}
          disabled={enabled === null}
          onChange={(e) => change(e.target.checked)}
        />
        <span>
          Track feature use over a rolling 7 days, to speed up the screens you use most. Only feature names and timings
          are recorded, never your text, names or links.
        </span>
      </label>
      {error && <p role="alert" className="text-xs text-status-danger">{error}</p>}
    </section>
  );
}
