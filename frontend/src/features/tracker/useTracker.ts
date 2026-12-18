import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../../api";
import { useToast } from "../../context/ToastContext";
import { errorMessage } from "../../lib/http";
import type { Contact, ContactStatus } from "../../types";

export function useTracker(enabled: boolean) {
  const toast = useToast();
  const [contacts, setContacts] = useState<Contact[]>([]);
  // Mirror of `contacts` that updates at once, so an update can read the value to roll back to.
  const contactsRef = useRef<Contact[]>([]);
  const commit = useCallback((next: Contact[]) => {
    contactsRef.current = next;
    setContacts(next);
  }, []);
  const [followupDays, setFollowupDays] = useState(4);
  // Start as loading when enabled, so the first paint shows skeletons, not "No contacts yet".
  const [loading, setLoading] = useState(enabled);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.contacts();
      commit(data.contacts);
      setFollowupDays(data.followup_after_days);
    } catch (e) {
      toast.error(errorMessage(e, "Could not load the tracker."));
    } finally {
      setLoading(false);
    }
  }, [toast, commit]);

  useEffect(() => {
    if (enabled) refresh();
  }, [enabled, refresh]);

  const update = useCallback(
    async (url: string, patch: { status?: ContactStatus; notes?: string; followup_sent?: boolean }) => {
      // Show the change now; the API confirms it in the background.
      const before = contactsRef.current.find((c) => c.linkedin_url === url);
      if (before) commit(contactsRef.current.map((c) => (c.linkedin_url === url ? { ...c, ...patch } : c)));
      try {
        const tracking = await api.updateContact(url, patch);
        commit(contactsRef.current.map((c) => (c.linkedin_url === url ? { ...c, ...tracking } : c)));
        // Due dates depend on server-side timing rules; re-read to stay exact.
        refresh();
        return true;
      } catch (e) {
        // Roll back to the value from before the change.
        if (before) commit(contactsRef.current.map((c) => (c.linkedin_url === url ? before : c)));
        toast.error(errorMessage(e, "Could not update the contact."));
        return false;
      }
    },
    [refresh, toast, commit],
  );

  const dueCount = contacts.filter((c) => c.followup_due).length;
  return { contacts, followupDays, loading, refresh, update, dueCount };
}
