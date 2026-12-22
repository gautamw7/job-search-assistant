import {
  BellRing,
  ExternalLink,
  KanbanSquare,
  MessageSquarePlus,
  RefreshCw,
  Search,
  Send,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { api } from "../../api";
import type { GeneratedResult } from "../../api";
import { FactCheckNotice } from "../../components/messages";
import {
  Avatar,
  CopyButton,
  EmptyState,
  PageHeader,
  Spinner,
} from "../../components/ui";
import { useToast } from "../../context/ToastContext";
import { errorMessage } from "../../lib/http";
import { Skeleton } from "../../components/ui/Skeleton";
import { initials, profileHandle, timeAgo } from "../../lib/format";
import type { Contact, ContactStatus, ProfileCard } from "../../types";
import type { useTracker } from "./useTracker";

const STATUS_LABEL: Record<ContactStatus, string> = {
  drafted: "Drafted",
  sent: "Sent",
  replied: "Replied",
  interviewing: "Interviewing",
  closed: "Closed",
};
const STATUS_STYLE: Record<ContactStatus, string> = {
  drafted: "border-border bg-surface-raised/60 text-ink",
  sent: "border-accent/40 bg-accent/10 text-ink",
  replied: "border-status-success/30 bg-status-success/10 text-status-success",
  interviewing: "border-primary/40 bg-primary/10 text-ink",
  closed: "border-border bg-surface-card text-ink-faint",
};
type Filter = ContactStatus | "all" | "due";
type SortKey = "date-desc" | "date-asc" | "name-asc" | "name-desc";
const SORT_LABEL: Record<SortKey, string> = {
  "date-desc": "Date: newest first",
  "date-asc": "Date: oldest first",
  "name-asc": "Name: A to Z",
  "name-desc": "Name: Z to A",
};

type Props = {
  tracker: ReturnType<typeof useTracker>;
  cards: Record<string, ProfileCard>;
  copiedKey: string | null;
  onCopy: (text: string, key: string) => void;
  onHistoryChanged: () => void;
};

export function TrackerPage({
  tracker,
  cards,
  copiedKey,
  onCopy,
  onHistoryChanged,
}: Props) {
  const [filter, setFilter] = useState<Filter>("all");
  const [sortKey, setSortKey] = useState<SortKey>("date-desc");
  const [query, setQuery] = useState("");
  const counts = useMemo(() => {
    const c: Record<string, number> = {
      all: tracker.contacts.length,
      due: tracker.dueCount,
    };
    for (const contact of tracker.contacts)
      c[contact.status] = (c[contact.status] ?? 0) + 1;
    return c;
  }, [tracker.contacts, tracker.dueCount]);

  const visible = useMemo(() => {
    // A search looks through ALL contacts, ignoring the status tab.
    const q = query.trim().toLocaleLowerCase();
    const list = tracker.contacts.filter((c) => {
      if (q) {
        const card = cards[c.linkedin_url];
        return [
          card?.name,
          card?.position,
          card?.current_company_name,
          c.linkedin_url,
          c.notes,
          c.latest_message,
        ]
          .filter(Boolean)
          .join(" ")
          .toLocaleLowerCase()
          .includes(q);
      }
      return filter === "all"
        ? true
        : filter === "due"
          ? c.followup_due
          : c.status === filter;
    });
    const nameOf = (c: Contact) =>
      (
        cards[c.linkedin_url]?.name || profileHandle(c.linkedin_url)
      ).toLocaleLowerCase();
    const dateOf = (c: Contact) => String(c.updated_at ?? c.latest_at ?? "");
    if (sortKey === "date-desc") {
      // Due follow-ups first, then most recently touched.
      return list.sort(
        (a, b) =>
          Number(b.followup_due) - Number(a.followup_due) ||
          dateOf(b).localeCompare(dateOf(a)),
      );
    }
    if (sortKey === "date-asc")
      return list.sort((a, b) => dateOf(a).localeCompare(dateOf(b)));
    if (sortKey === "name-asc")
      return list.sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
    return list.sort((a, b) => nameOf(b).localeCompare(nameOf(a)));
  }, [tracker.contacts, filter, sortKey, cards, query]);

  const toast = useToast();
  const [markingSent, setMarkingSent] = useState(false);
  const drafted = counts.drafted ?? 0;
  const markAllSent = async () => {
    const urls = tracker.contacts
      .filter((c) => c.status === "drafted")
      .map((c) => c.linkedin_url);
    if (
      !urls.length ||
      !window.confirm(
        `Mark ${urls.length} drafted message${urls.length === 1 ? "" : "s"} as sent? Follow-up reminders start from today.`,
      )
    )
      return;
    setMarkingSent(true);
    try {
      const r = await api.bulkUpdateContacts(urls, "sent");
      toast.success(`Marked ${r.updated} as sent.`);
      tracker.refresh();
    } catch (e) {
      toast.error(errorMessage(e, "Could not update those contacts."));
    } finally {
      setMarkingSent(false);
    }
  };

  const filters: { id: Filter; label: string }[] = [
    { id: "all", label: "All" },
    { id: "due", label: "Follow-up due" },
    ...(Object.keys(STATUS_LABEL) as ContactStatus[]).map((s) => ({
      id: s as Filter,
      label: STATUS_LABEL[s],
    })),
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        title="Outreach tracker"
        subtitle={`Mark messages as sent; a follow-up is suggested after ${tracker.followupDays} days without a reply.`}
        actions={
          <>
            {drafted > 0 && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={markAllSent}
                disabled={markingSent}
              >
                {markingSent ? (
                  <Spinner />
                ) : (
                  <Send className="h-4 w-4" aria-hidden />
                )}{" "}
                Mark {drafted} drafted as sent
              </button>
            )}
            <button
              type="button"
              className="btn btn-secondary"
              onClick={tracker.refresh}
              disabled={tracker.loading}
            >
              {tracker.loading ? (
                <Spinner />
              ) : (
                <RefreshCw className="h-4 w-4" aria-hidden />
              )}{" "}
              Refresh
            </button>
          </>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          className="flex flex-wrap gap-2"
          role="tablist"
          aria-label="Filter contacts"
        >
          {filters.map((f) => (
            <button
              key={f.id}
              role="tab"
              aria-selected={filter === f.id}
              onClick={() => setFilter(f.id)}
              className={`btn !py-1.5 ${filter === f.id ? "btn-primary" : "btn-ghost"} ${f.id === "due" && counts.due ? "!border-status-warning/50" : ""}`}
            >
              {f.id === "due" && (
                <BellRing className="h-3.5 w-3.5" aria-hidden />
              )}
              {f.label}
              <span className="rounded-full bg-black/25 px-1.5 text-[10px]">
                {counts[f.id] ?? 0}
              </span>
            </button>
          ))}
        </div>
        <div className="relative min-w-[16rem] flex-1 sm:max-w-sm">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint"
            aria-hidden
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search everyone: name, company, message, notes…"
            aria-label="Search all contacts"
            className="input !pl-9"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-ink-faint hover:text-ink"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5" aria-hidden />
            </button>
          )}
        </div>
        <label className="flex items-center gap-2 text-xs text-ink-muted">
          Sort by
          <select
            aria-label="Sort contacts"
            value={sortKey}
            onChange={(e) => setSortKey(e.target.value as SortKey)}
            className="input !w-52"
          >
            {(Object.keys(SORT_LABEL) as SortKey[]).map((k) => (
              <option key={k} value={k}>
                {SORT_LABEL[k]}
              </option>
            ))}
          </select>
        </label>
      </div>

      {tracker.loading && tracker.contacts.length === 0 ? (
        <ul className="space-y-3" aria-label="Loading contacts">
          {[0, 1, 2].map((i) => (
            <li key={i}>
              <Skeleton variant="row" />
            </li>
          ))}
        </ul>
      ) : visible.length === 0 ? (
        <EmptyState
          icon={<KanbanSquare className="h-6 w-6" />}
          title={
            tracker.contacts.length ? "Nobody in this view" : "No contacts yet"
          }
          body={
            tracker.contacts.length
              ? "Try another filter."
              : "Generate a message, then mark it as sent to start tracking."
          }
        />
      ) : (
        <ul className="space-y-3">
          {visible.map((c) => (
            <ContactRow
              key={c.linkedin_url}
              contact={c}
              card={cards[c.linkedin_url]}
              copiedKey={copiedKey}
              onCopy={onCopy}
              onUpdate={tracker.update}
              onHistoryChanged={onHistoryChanged}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function ContactRow({
  contact: c,
  card,
  copiedKey,
  onCopy,
  onUpdate,
  onHistoryChanged,
}: {
  contact: Contact;
  card?: ProfileCard;
  copiedKey: string | null;
  onCopy: (text: string, key: string) => void;
  onUpdate: ReturnType<typeof useTracker>["update"];
  onHistoryChanged: () => void;
}) {
  const toast = useToast();
  const [notes, setNotes] = useState(c.notes);
  const [showFollowup, setShowFollowup] = useState(false);
  const [showThread, setShowThread] = useState(false);
  const [instruction, setInstruction] = useState("");
  const [drafting, setDrafting] = useState(false);
  const [draft, setDraft] = useState<GeneratedResult | null>(null);
  const name = card?.name || profileHandle(c.linkedin_url);
  const headline = [card?.position, card?.current_company_name]
    .filter(Boolean)
    .join(" · ");
  const canFollowUp = c.status === "sent";

  const writeFollowup = async () => {
    setDrafting(true);
    try {
      setDraft(await api.followup(c.linkedin_url, instruction.trim()));
      onHistoryChanged();
    } catch (e) {
      toast.error(errorMessage(e, "Could not write a follow-up."));
    } finally {
      setDrafting(false);
    }
  };

  const markFollowupSent = async () => {
    if (await onUpdate(c.linkedin_url, { followup_sent: true })) {
      toast.success("Follow-up marked as sent.");
      setDraft(null);
      setShowFollowup(false);
    }
  };

  const contactLine =
    c.status === "drafted"
      ? `Drafted ${timeAgo(c.latest_at)}`
      : c.days_since_contact !== null
        ? `Last contact ${c.days_since_contact === 0 ? "today" : `${c.days_since_contact} d ago`}${c.followup_count ? ` · ${c.followup_count} follow-up${c.followup_count > 1 ? "s" : ""}` : ""}`
        : "";

  return (
    <li
      className={`card overflow-hidden ${c.followup_due ? "!border-status-warning/40" : ""}`}
    >
      <div className="flex flex-wrap items-start gap-3 p-4">
        <Avatar text={initials(name)} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={c.linkedin_url}
              target="_blank"
              rel="noreferrer"
              className="truncate text-sm font-semibold text-ink hover:underline"
            >
              {name}
            </a>
            <ExternalLink className="h-3 w-3 text-ink-faint" aria-hidden />
            {c.followup_due && (
              <span className="chip border-status-warning/40 bg-status-warning/10 text-status-warning">
                <BellRing className="h-3 w-3" aria-hidden /> Follow-up due
              </span>
            )}
          </div>
          {headline && (
            <p className="truncate text-xs text-ink-muted">{headline}</p>
          )}
          <p className="mt-1 text-[11px] text-ink-faint">{contactLine}</p>
        </div>
        <label className="sr-only" htmlFor={`status-${c.linkedin_url}`}>
          Status for {name}
        </label>
        <select
          id={`status-${c.linkedin_url}`}
          value={c.status}
          onChange={(e) =>
            onUpdate(c.linkedin_url, {
              status: e.target.value as ContactStatus,
            })
          }
          className={`input !w-40 ${STATUS_STYLE[c.status]}`}
        >
          {(Object.keys(STATUS_LABEL) as ContactStatus[]).map((s) => (
            <option key={s} value={s}>
              {STATUS_LABEL[s]}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-3 border-t border-border bg-surface-card/30 p-4">
        {/* Notes come first: Tab from the name/status goes straight here. */}
        <textarea
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          onBlur={() =>
            notes !== c.notes && onUpdate(c.linkedin_url, { notes })
          }
          placeholder="Notes (saved when you click away): referral offered, call booked for Tue…"
          aria-label={`Notes for ${name}`}
          className="input"
        />
        <div>
          <div className="mb-1.5 flex items-center justify-between text-[11px] text-ink-faint">
            <span>
              {c.latest_kind === "followup" ? "Latest follow-up" : "Message"}
            </span>
            <CopyButton
              text={c.latest_message}
              id={`t-${c.linkedin_url}`}
              copiedKey={copiedKey}
              onCopy={onCopy}
              className="btn btn-ghost !px-2 !py-1"
            />
          </div>
          <p className="line-clamp-3 whitespace-pre-wrap text-xs leading-relaxed text-ink">
            {c.latest_message}
          </p>
          {c.messages.length > 0 && (
            <button
              type="button"
              className="mt-2 text-[11px] font-medium text-primary hover:underline"
              onClick={() => setShowThread((v) => !v)}
              aria-expanded={showThread}
            >
              {showThread ? "Hide" : "Show"} message history ({c.messages.length})
            </button>
          )}
          {showThread && (
            <ol className="mt-2 space-y-2" aria-label={`Message history for ${name}`}>
              {c.messages.map((m, i) => (
                <li key={i} className="rounded-lg border border-border bg-surface-page p-3">
                  <p className="mb-1 text-[11px] text-ink-faint">
                    {m.kind === "followup" ? "Follow-up" : "First message"}
                    {m.at ? ` · ${timeAgo(m.at)}` : ""}
                  </p>
                  <p className="whitespace-pre-wrap text-xs leading-relaxed text-ink">{m.text}</p>
                </li>
              ))}
            </ol>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {c.status === "drafted" && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onUpdate(c.linkedin_url, { status: "sent" })}
            >
              <Send className="h-3.5 w-3.5" aria-hidden /> Mark as sent
            </button>
          )}
          {canFollowUp && (
            <button
              type="button"
              className={`btn ${c.followup_due ? "btn-primary" : "btn-secondary"}`}
              onClick={() => setShowFollowup((v) => !v)}
              aria-expanded={showFollowup}
            >
              <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden /> Write
              follow-up
            </button>
          )}
        </div>

        {showFollowup && (
          <div className="space-y-3 rounded-xl border border-border bg-surface-page/60 p-3">
            <div className="flex gap-2">
              <input
                type="text"
                value={instruction}
                onChange={(e) => setInstruction(e.target.value)}
                placeholder="Optional: mention I'm free next week, add my new project…"
                aria-label={`Follow-up instruction for ${name}`}
                className="input"
              />
              <button
                type="button"
                className="btn btn-primary shrink-0"
                onClick={writeFollowup}
                disabled={drafting}
              >
                {drafting ? (
                  <Spinner />
                ) : (
                  <MessageSquarePlus className="h-4 w-4" aria-hidden />
                )}{" "}
                {draft ? "Rewrite" : "Write"}
              </button>
            </div>
            {draft && (
              <>
                <FactCheckNotice check={draft.fact_check} />
                <p className="whitespace-pre-wrap rounded-xl border border-border bg-surface-page p-3 text-sm leading-relaxed text-ink">
                  {draft.generated_message}
                </p>
                <div className="flex justify-end gap-2">
                  <CopyButton
                    text={draft.generated_message}
                    id={`fu-${c.linkedin_url}`}
                    copiedKey={copiedKey}
                    onCopy={onCopy}
                  />
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={markFollowupSent}
                  >
                    <Send className="h-3.5 w-3.5" aria-hidden /> Mark follow-up
                    sent
                  </button>
                </div>
              </>
            )}
          </div>
        )}

      </div>
    </li>
  );
}
