import { useEffect, useState } from "react";
import { api } from "../api";

/** Asks once whether we may track feature use over a rolling 7 days, to speed up the screens people use most. */
export function UsageConsentBanner() {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .getUsageConsent()
      .then((c) => setOpen(!c.answered))
      .catch(() => setOpen(false)); // no answer if the backend is down: ask again next launch
  }, []);

  if (!open) return null;

  const answer = (enabled: boolean) => {
    setSaving(true);
    api
      .setUsageConsent(enabled)
      .then(() => setOpen(false))
      .catch(() => setSaving(false));
  };

  return (
    <div role="region" aria-label="Usage tracking" className="flex flex-wrap items-center gap-3 border-b border-slate-800 bg-slate-900/80 px-4 py-2 text-sm text-slate-200">
      <p className="min-w-0 flex-1">
        Can we track how you use the app over a rolling 7 days, to make the screens you use most start faster? We only
        record which features you use and how long they take. Never your text, names or links.
      </p>
      <button type="button" className="btn btn-primary" disabled={saving} onClick={() => answer(true)}>
        Yes, track
      </button>
      <button type="button" className="btn btn-ghost" disabled={saving} onClick={() => answer(false)}>
        No thanks
      </button>
    </div>
  );
}
