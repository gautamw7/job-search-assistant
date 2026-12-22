import { CommandBar } from "../components/CommandBar";
import { UpdateBanner } from "../components/UpdateBanner";
import { UsageConsentBanner } from "../components/UsageConsentBanner";
import { ToastProvider } from "../context/ToastContext";
import { getLogDir } from "../lib/http";
import { useBackend } from "../hooks/useBackend";
import { BootScreen } from "./BootScreen";
import { Workspace } from "./Workspace";

function Shell() {
  const backend = useBackend();
  // The workspace shows at once; it is read-only-ish until the backend answers.
  return (
    <>
      {backend.state === "failed" && (
        <BootScreen
          failed
          attempt={backend.attempt}
          maxAttempts={backend.maxAttempts}
          onRetry={backend.retry}
          logDir={getLogDir()}
        />
      )}
      <UsageConsentBanner />
      <Workspace
        online={backend.online}
        starting={backend.state === "connecting"}
        ready={backend.state === "ready"}
        failed={backend.state === "failed"}
        onRetry={backend.retry}
      />
      {/* Workspace already follows the URL hash, so a jump is just a hash change. */}
      <CommandBar onNavigate={(tab) => (window.location.hash = tab)} />
      <UpdateBanner />
    </>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <Shell />
    </ToastProvider>
  );
}
