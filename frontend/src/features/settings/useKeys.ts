import { useCallback, useEffect, useState } from "react";
import { api } from "../../api";
import type { KeyService } from "../../types";

/** Which API keys are saved (masked values only — the backend never returns the real key). */
export function useKeys(enabled: boolean) {
  const [masked, setMasked] = useState<Record<KeyService, string | null>>({
    brightdata: null,
    gemini: null,
    adzuna: null,
    apify: null,
  });
  const [loaded, setLoaded] = useState(false);
  // A failed read must not look like "no keys saved", and must not hold the start screen forever.
  const [failed, setFailed] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const [brightdata, gemini, adzuna, apify] = await Promise.all([
        api.getKey("brightdata"),
        api.getKey("gemini"),
        api.getKey("adzuna"),
        api.getKey("apify"),
      ]);
      setMasked({ brightdata, gemini, adzuna, apify });
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (enabled) refresh();
  }, [enabled, refresh]);

  const missing = loaded && !failed
    ? ([
        ["BrightData", masked.brightdata],
        ["Gemini", masked.gemini],
      ] as const)
        .filter(([, v]) => !v)
        .map(([n]) => n)
    : [];

  return { masked, loaded, missing, refresh };
}
