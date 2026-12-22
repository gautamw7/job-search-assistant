import { Suspense, lazy, useEffect, useState, type ReactNode } from "react";
import { Sidebar } from "../components/layout/Sidebar";
import { Skeleton } from "../components/ui/Skeleton";
import { useCopy } from "../hooks/useCopy";
import { useHistory } from "../hooks/useHistory";
import { useSetup } from "../hooks/useSetup";
import { useGenerator } from "../features/generator/useGenerator";
import { OnboardingWizard } from "../features/onboarding/OnboardingWizard";
import { useKeys } from "../features/settings/useKeys";
import { useJobs } from "../features/jobs/useJobs";
import { useTracker } from "../features/tracker/useTracker";
import { useToast } from "../context/ToastContext";
import { StartupScreen, type StartupStep, type StepState } from "./StartupScreen";
import type { ActiveTab } from "../types";

// Each page is its own chunk, so the first screen only downloads the page it shows.
const GeneratorPage = lazy(() => import("../features/generator/GeneratorPage").then((m) => ({ default: m.GeneratorPage })));
const HistoryPage = lazy(() => import("../features/history/HistoryPage").then((m) => ({ default: m.HistoryPage })));
const ResumePage = lazy(() => import("../features/profile/ResumePage").then((m) => ({ default: m.ResumePage })));
const StylePage = lazy(() => import("../features/profile/StylePage").then((m) => ({ default: m.StylePage })));
const SettingsPage = lazy(() => import("../features/settings/SettingsPage").then((m) => ({ default: m.SettingsPage })));
const TrackerPage = lazy(() => import("../features/tracker/TrackerPage").then((m) => ({ default: m.TrackerPage })));
const JobsPage = lazy(() => import("../features/jobs/JobsPage").then((m) => ({ default: m.JobsPage })));

/**
 * While the backend starts, every button in the page is disabled: a <fieldset disabled>
 * disables the controls inside it without touching each page. Reading stays on.
 */
export function StartingGate({ starting, children }: { starting: boolean; children: ReactNode }) {
  return (
    <fieldset disabled={starting} className="m-0 min-w-0 border-0 p-0">
      {children}
    </fieldset>
  );
}

function PageFallback() {
  return (
    <div className="space-y-3" aria-busy="true">
      <Skeleton variant="card" />
      <Skeleton variant="card" />
    </div>
  );
}

// "jobs" is paused: its page code stays in features/jobs, but it has no tab.
const TABS: ActiveTab[] = ["generator", "tracker", "history", "resume", "style", "config"];

function tabFromHash(): ActiveTab {
  const h = window.location.hash.replace("#", "") as ActiveTab;
  return TABS.includes(h) ? h : "generator";
}

export function Workspace({
  online,
  starting = false,
  ready = true,
  failed = false,
  onRetry,
}: {
  online: boolean;
  starting?: boolean;
  /** False until the backend answers /health: no data is fetched before that, so no false "can't reach" error. */
  ready?: boolean;
  /** The backend never answered: the first step of the start screen shows the failure. */
  failed?: boolean;
  onRetry?: () => void;
}) {
  // The tab lives in the URL hash so reloads and back/forward keep your place.
  const [tab, setTab] = useState<ActiveTab>(tabFromHash);
  useEffect(() => {
    if (window.location.hash !== `#${tab}`) window.history.pushState(null, "", `#${tab}`);
  }, [tab]);
  useEffect(() => {
    const onHash = () => setTab(tabFromHash());
    window.addEventListener("hashchange", onHash);
    window.addEventListener("popstate", onHash);
    return () => {
      window.removeEventListener("hashchange", onHash);
      window.removeEventListener("popstate", onHash);
    };
  }, []);
  const setup = useSetup(ready);
  const keys = useKeys(ready);
  const history = useHistory(ready);
  const tracker = useTracker(ready);
  const [jobsVisited, setJobsVisited] = useState(false);
  const jobs = useJobs(jobsVisited);
  const toast = useToast();
  const onHistoryChanged = () => {
    history.refresh();
    tracker.refresh();
  };
  const gen = useGenerator(onHistoryChanged);
  const markSent = async (url: string) => {
    if (await tracker.update(url, { status: "sent" })) {
      toast.success("Marked as sent. It's in the Tracker now.");
      history.refresh();
    }
  };
  const { copiedKey, copy } = useCopy();

  // Re-read keys when the user leaves Settings, so the generator banner stays accurate.
  useEffect(() => {
    if (!ready) return; // the data hooks fetch on their own once the backend answers
    if (tab !== "config") keys.refresh();
    if (tab === "tracker") tracker.refresh();
    if (tab === "jobs") {
      // Load lazily on first visit; refresh setup (resume/keys may have changed) on return.
      if (jobsVisited) jobs.refreshSetup().catch(() => undefined);
      setJobsVisited(true);
    }
  }, [tab, ready]); // eslint-disable-line react-hooks/exhaustive-deps

  // The app opens only when the essentials are in: backend, resume + style, API keys, tracker + history.
  // Latched: later refreshes set `loading` again and must not bring the start screen back.
  const [opened, setOpened] = useState(false);
  const dataReady = setup.loaded && keys.loaded && !history.loading && !tracker.loading;
  useEffect(() => {
    if (ready && dataReady) setOpened(true);
  }, [ready, dataReady]);
  if (!opened && (!ready || !dataReady)) {
    const after = (done: boolean): StepState => (!ready ? "waiting" : done ? "done" : "now");
    const steps: StartupStep[] = [
      { label: "Start the local service", state: ready ? "done" : failed ? "failed" : "now" },
      { label: "Load your resume and style", state: after(setup.loaded) },
      { label: "Check your API keys", state: after(keys.loaded) },
      { label: "Load your tracker and history", state: after(!history.loading && !tracker.loading) },
    ];
    return <StartupScreen steps={steps} onRetry={onRetry} />;
  }

  if (setup.error) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 bg-surface-page p-6 text-center">
        <p className="text-sm text-status-danger">{setup.error}</p>
        <button className="btn btn-primary" onClick={setup.refresh}>
          Try again
        </button>
      </div>
    );
  }

  if (setup.needsResume || setup.needsStyle) {
    return (
      <OnboardingWizard
        needsResume={setup.needsResume}
        copiedKey={copiedKey}
        onCopy={copy}
        onRefresh={setup.refresh}
        onSkipStyle={setup.skipStyle}
      />
    );
  }

  return (
    <div className="flex h-full w-full overflow-hidden bg-surface-page">
      <Sidebar activeTab={tab} onChange={setTab} online={online} attention={keys.missing.length ? ["config"] : []}
        badges={{ tracker: tracker.dueCount }}
      />
      <main className="min-w-0 flex-1 overflow-y-auto p-6 lg:p-8">
        {starting && (
          <p role="status" className="mb-4 font-mono text-xs text-ink-faint">Starting…</p>
        )}
        {/* Keyed by tab: each page change remounts this wrapper and replays the fade-in. */}
        <StartingGate starting={starting}>
        <Suspense fallback={<PageFallback />}>
        <div key={tab} className="page-enter">
        {tab === "generator" && (
          <GeneratorPage
            gen={gen}
            history={history.entries}
            cards={history.cards}
            copiedKey={copiedKey}
            onCopy={copy}
            missingKeys={keys.missing}
            onOpenSettings={() => setTab("config")}
            onMarkSent={markSent}
          />
        )}
        {tab === "jobs" && (
          <JobsPage
            jobs={jobs}
            onOpenTab={setTab}
            onOutreach={(job) => {
              gen.addNoteRow(`About the ${job.title} role at ${job.company}: ${job.url}`);
              setTab("generator");
              toast.info("Added a row with the role as a note. Paste the LinkedIn profile of someone at the company.");
            }}
          />
        )}
        {tab === "tracker" && (
          <TrackerPage
            tracker={tracker}
            cards={history.cards}
            copiedKey={copiedKey}
            onCopy={copy}
            onHistoryChanged={onHistoryChanged}
          />
        )}
        {tab === "history" && (
          <HistoryPage
            entries={history.entries}
            cards={history.cards}
            loading={history.loading}
            error={history.error}
            copiedKey={copiedKey}
            onCopy={copy}
            onRefresh={history.refresh}
          />
        )}
        {tab === "resume" && <ResumePage markdown={setup.resume} copiedKey={copiedKey} onCopy={copy} onChanged={setup.refresh} />}
        {tab === "style" && (
          <StylePage saved={setup.style.content} source={setup.style.source} copiedKey={copiedKey} onCopy={copy} onSaved={setup.refresh} />
        )}
        {tab === "config" && <SettingsPage masked={keys.masked} onChanged={keys.refresh} />}
        </div>
        </Suspense>
        </StartingGate>
      </main>
    </div>
  );
}
