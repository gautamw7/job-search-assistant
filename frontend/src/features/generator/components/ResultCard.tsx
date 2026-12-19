import {
  AlertCircle,
  Briefcase,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  History,
  RefreshCw,
  Send,
  ShieldQuestion,
  Sparkles,
  Users,
} from "lucide-react";
import { useState } from "react";
import { api } from "../../../api";
import {
  FactCheckNotice,
  SharedBackground,
} from "../../../components/messages";
import { Avatar, CopyButton, Spinner } from "../../../components/ui";
import {
  initials,
  profileHandle,
  timeAgo,
  wordCount,
} from "../../../lib/format";
import type {
  ContactStatus,
  Generation,
  Length,
  Tone,
  JobTarget,
  ProfileCard,
  ProfileDetails,
} from "../../../types";
import { FairyDust } from "./FairyDust";
import { HiringContacts } from "./HiringContacts";

type Props = {
  target: JobTarget;
  card?: ProfileCard;
  versions: Generation[];
  busy: boolean;
  copiedKey: string | null;
  tracking?: ContactStatus;
  onCopy: (text: string, key: string) => void;
  onRetry: (url: string) => void;
  onRegenerate: (
    url: string,
    note: string,
    prefs?: { length?: Length; tone?: Tone },
  ) => void;
  onAddProfiles: (urls: string[]) => void;
  onMarkSent: (url: string) => void;
};

/** generated_at is local "YYYY-MM-DD HH:MM:SS" (see generation/service.py _now). */
function isJustMade(generatedAt: string | null | undefined): boolean {
  if (!generatedAt) return false;
  const t = Date.parse(generatedAt.replace(" ", "T"));
  return (
    !Number.isNaN(t) && Date.now() - t < 120_000 && Date.now() - t > -60_000
  );
}

type Panel = "signals" | "people" | "versions" | null;

export function ResultCard({
  target,
  card,
  versions,
  busy,
  copiedKey,
  tracking,
  onCopy,
  onRetry,
  onRegenerate,
  onAddProfiles,
  onMarkSent,
}: Props) {
  const url = target.linkedin_url;
  const [tweak, setTweak] = useState("");
  // Latest note used to refine or write this message, shown under the refine box.
  const previousNote =
    [...versions]
      .reverse()
      .find((v) => v.user_note?.trim())
      ?.user_note?.trim() ?? "";
  const [refineLength, setRefineLength] = useState<Length | "">("");
  const [refineTone, setRefineTone] = useState<Tone | "">("");
  const [panel, setPanel] = useState<Panel>(null);
  const [details, setDetails] = useState<ProfileDetails | null>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);

  const name = card?.name || profileHandle(url);
  const headline = [card?.position, card?.current_company_name]
    .filter(Boolean)
    .join(" · ");
  // The draft shows as soon as it is saved, while the fact check is still running.
  const ok =
    (target.status === "success" || target.status === "checking") &&
    !!target.generated_message;
  const factPending = target.fact_check?.status === "pending";
  // Play the fairy-dust arrival only for a message made in the last 2 minutes.
  const [arriving] = useState(() => isJustMade(target.generated_at));
  const sent = tracking && tracking !== "drafted";

  const toggle = async (next: Exclude<Panel, null>) => {
    const opening = panel !== next;
    setPanel(opening ? next : null);
    if (opening && next === "signals" && !details) {
      setLoadingDetails(true);
      setDetails(await api.profile(url));
      setLoadingDetails(false);
    }
  };

  const submitTweak = () => {
    if (busy) return;
    onRegenerate(url, tweak.trim(), {
      length: refineLength || undefined,
      tone: refineTone || undefined,
    });
    setTweak("");
  };

  const PanelButton = ({
    id,
    icon,
    label,
  }: {
    id: Exclude<Panel, null>;
    icon: React.ReactNode;
    label: string;
  }) => (
    <button
      type="button"
      onClick={() => toggle(id)}
      aria-expanded={panel === id}
      className={`inline-flex items-center gap-1.5 font-medium ${panel === id ? "text-ink" : "text-ink-muted hover:text-ink"}`}
    >
      {icon} {label}
      {panel === id ? (
        <ChevronUp className="h-3.5 w-3.5" />
      ) : (
        <ChevronDown className="h-3.5 w-3.5" />
      )}
    </button>
  );

  return (
    <article className="card fairy-card" aria-label={`Result for ${name}`}>
      {arriving && <FairyDust />}
      <header className="flex items-center gap-3 border-b border-border p-4">
        <Avatar text={initials(name)} />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-sm font-semibold text-ink">
            {name}
          </h3>
          <p className="truncate text-xs text-ink-muted">{headline || url}</p>
        </div>
        {sent && (
          <span className="chip border-status-success/30 bg-status-success/10 capitalize text-status-success">
            {tracking}
          </span>
        )}
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="btn btn-ghost !px-2.5"
          aria-label={`Open ${name} on LinkedIn`}
        >
          <ExternalLink className="h-4 w-4" aria-hidden />
        </a>
      </header>

      <div className="space-y-4 p-4">
        {ok ? (
          <>
            <SharedBackground hooks={target.shared_background} />
            {factPending ? (
              <p className="inline-flex items-center gap-1.5 text-[11px] text-ink-muted">
                <ShieldQuestion className="h-3.5 w-3.5 animate-pulse motion-reduce:animate-none" aria-hidden />
                Checking facts
              </p>
            ) : (
              <FactCheckNotice check={target.fact_check} />
            )}
            <div className="relative">
              <p
                className={`whitespace-pre-wrap rounded-xl border border-border bg-surface-page p-4 text-sm leading-relaxed text-ink ${arriving ? "message-arrive" : ""}`}
              >
                {target.generated_message}
              </p>
              {busy && (
                <div className="absolute inset-0 flex items-center justify-center gap-2 rounded-xl bg-surface-page/80 text-xs text-ink">
                  <Spinner /> Rewriting…
                </div>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-ink-faint">LinkedIn ID:</span>
              <a
                href={url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-mono text-primary dark:text-accent hover:underline"
                title="Open this profile on LinkedIn"
              >
                {profileHandle(url)} <ExternalLink className="h-3 w-3" aria-hidden />
              </a>
              <CopyButton
                text={profileHandle(url)}
                id={`id-${url}`}
                copiedKey={copiedKey}
                onCopy={onCopy}
                label="Copy ID"
                className="btn btn-ghost !px-2 !py-1"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-faint">
              <span>
                {wordCount(target.generated_message!)} words ·{" "}
                {target.generated_message!.length} characters ·{" "}
                {timeAgo(target.generated_at) || "just now"}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => onMarkSent(url)}
                  disabled={!!sent}
                >
                  <Send className="h-3.5 w-3.5" aria-hidden />{" "}
                  {sent ? "Marked as sent" : "Mark as sent"}
                </button>
                <CopyButton
                  text={target.generated_message!}
                  id={`msg-${url}`}
                  copiedKey={copiedKey}
                  onCopy={onCopy}
                  label="Copy message"
                  className="btn btn-primary"
                />
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitTweak();
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={tweak}
                onChange={(e) => setTweak(e.target.value)}
                disabled={busy}
                placeholder="Refine it: shorter, mention my ML project, less formal…"
                aria-label={`Refine message for ${name}`}
                className="input"
              />
              <select
                value={refineLength}
                onChange={(e) => setRefineLength(e.target.value as Length | "")}
                disabled={busy}
                aria-label={`Length for ${name}`}
                className="input !w-36 shrink-0 cursor-pointer"
              >
                <option value="">Keep length</option>
                <option value="short">Short</option>
                <option value="medium">Medium</option>
                <option value="detailed">Detailed</option>
              </select>
              <select
                value={refineTone}
                onChange={(e) => setRefineTone(e.target.value as Tone | "")}
                disabled={busy}
                aria-label={`Tone for ${name}`}
                className="input !w-36 shrink-0 cursor-pointer"
              >
                <option value="">Keep tone</option>
                <option value="professional">Professional</option>
                <option value="friendly">Friendly</option>
                <option value="casual">Casual</option>
                <option value="confident">Confident</option>
                <option value="neutral">Neutral</option>
              </select>
              <button
                type="submit"
                disabled={busy}
                className="btn btn-secondary shrink-0"
              >
                {busy ? (
                  <Spinner />
                ) : (
                  <Sparkles className="h-4 w-4" aria-hidden />
                )}{" "}
                Refine
              </button>
            </form>
            {previousNote && (
              <p className="text-[11px] text-ink-faint">
                Previous note:{" "}
                <span className="text-ink-muted">{previousNote}</span>
              </p>
            )}
          </>
        ) : target.status === "failed" || target.error ? (
          <div
            role="alert"
            className="space-y-3 rounded-xl border border-status-danger/30 bg-status-danger/10 p-4"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-status-danger">
              <AlertCircle className="h-4 w-4" aria-hidden /> Couldn't generate
              this message
            </div>
            <p className="break-words rounded-lg bg-status-danger/50 p-3 font-mono text-xs text-status-danger/90">
              {target.error || "Unknown error."}
            </p>
            <button
              type="button"
              onClick={() => onRetry(url)}
              disabled={busy}
              className="btn btn-danger"
            >
              {busy ? (
                <Spinner />
              ) : (
                <RefreshCw className="h-4 w-4" aria-hidden />
              )}{" "}
              Try again
            </button>
          </div>
        ) : (
          <p className="text-xs text-ink-faint">
            Cancelled before this profile started.
          </p>
        )}

        <div className="flex flex-wrap gap-4 border-t border-border pt-3 text-xs">
          <PanelButton
            id="signals"
            icon={<Briefcase className="h-3.5 w-3.5" aria-hidden />}
            label="Profile & hiring posts"
          />
          <PanelButton
            id="people"
            icon={<Users className="h-3.5 w-3.5" aria-hidden />}
            label="Find hiring contacts"
          />
          {versions.length > 1 && (
            <PanelButton
              id="versions"
              icon={<History className="h-3.5 w-3.5" aria-hidden />}
              label={`${versions.length} versions`}
            />
          )}
        </div>

        {panel === "signals" && (
          <div className="space-y-3 rounded-xl border border-border bg-surface-page/60 p-4 text-xs">
            {loadingDetails ? (
              <p className="flex items-center gap-2 text-ink-muted">
                <Spinner /> Loading profile…
              </p>
            ) : !details?.card && !details?.activity ? (
              <p className="text-ink-faint">
                No profile data is saved for this URL yet.
              </p>
            ) : (
              <>
                <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[
                    ["Location", details.card?.location],
                    ["Followers", details.card?.followers],
                    ["Connections", details.card?.connections],
                    ["Company", details.card?.current_company_name],
                  ].map(([k, v]) => (
                    <div key={String(k)}>
                      <dt className="text-ink-faint">{k}</dt>
                      <dd className="text-ink">{v ?? "—"}</dd>
                    </div>
                  ))}
                </dl>
                <div>
                  <p className="mb-1.5 font-semibold text-status-success">
                    Hiring posts used for personalization (
                    {details.activity?.hiring.length ?? 0})
                  </p>
                  {details.activity?.hiring.length ? (
                    <ul className="space-y-2">
                      {details.activity.hiring.slice(0, 5).map((p, i) => (
                        <li
                          key={i}
                          className="rounded-lg border border-status-success/20 bg-status-success/5 p-2.5"
                        >
                          <p className="whitespace-pre-wrap text-ink">
                            {p.title}
                          </p>
                          {p.link && (
                            <a
                              href={p.link}
                              target="_blank"
                              rel="noreferrer"
                              className="text-primary dark:text-accent hover:underline"
                            >
                              View post →
                            </a>
                          )}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-ink-faint">
                      No recent hiring posts detected.
                    </p>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {panel === "people" && (
          <div className="rounded-xl border border-border bg-surface-page/60 p-4">
            <HiringContacts url={url} onAddProfiles={onAddProfiles} />
          </div>
        )}

        {panel === "versions" && (
          <ol className="space-y-2">
            {[...versions].reverse().map((v, i) => (
              <li
                key={v.generated_at + i}
                className="rounded-xl border border-border bg-surface-page/60 p-3"
              >
                <div className="mb-1.5 flex items-center justify-between text-[11px] text-ink-faint">
                  <span>
                    {i === 0 ? "Latest" : `Version ${versions.length - i}`}
                    {v.kind === "followup" ? " · follow-up" : ""} ·{" "}
                    {timeAgo(v.generated_at)}
                  </span>
                  <CopyButton
                    text={v.generated_message}
                    id={`ver-${url}-${i}`}
                    copiedKey={copiedKey}
                    onCopy={onCopy}
                    className="btn btn-ghost !px-2 !py-1"
                  />
                </div>
                <p className="whitespace-pre-wrap text-xs leading-relaxed text-ink">
                  {v.generated_message}
                </p>
              </li>
            ))}
          </ol>
        )}
      </div>
    </article>
  );
}
