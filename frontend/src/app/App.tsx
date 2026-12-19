import { CommandBar } from "../components/CommandBar";
import { UpdateBanner } from "../components/UpdateBanner";
import { ToastProvider } from "../context/ToastContext";
import { useBackend } from "../hooks/useBackend";
import { BootScreen } from "./BootScreen";
import { Workspace } from "./Workspace";

function Shell() {
  const backend = useBackend();
  if (backend.state !== "ready") {
    return (
      <BootScreen
        failed={backend.state === "failed"}
        attempt={backend.attempt}
        maxAttempts={backend.maxAttempts}
        onRetry={backend.retry}
      />
    );
  }
  return (
    <>
      <Workspace online={backend.online} />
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
