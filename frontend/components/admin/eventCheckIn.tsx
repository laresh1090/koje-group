"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ApiError,
  adminCommandCentre,
  type CheckInParty,
  type RosterRow,
} from "@/utils/api";

/**
 * Event-day check-in.
 *
 * Built on one assumption: THE VENUE WIFI WILL FAIL. A check-in tool that dies
 * without a network gets abandoned within the hour and the team goes back to a
 * printed list, so:
 *
 *  - the roster is loaded once and searched locally, offline;
 *  - a tap marks someone in immediately, optimistically, and queues the scan;
 *  - the queue syncs whenever the connection returns, carrying the time each
 *    scan actually happened rather than when it was uploaded.
 *
 * The queue lives in localStorage, so closing the tab or the phone dying does
 * not lose the scans.
 *
 * Manual search is the only mode. QR scanning is deliberately not here yet —
 * it needs a camera library and a signed payload, and search-and-tap already
 * runs an event. Phones die and screenshots blur; this always works.
 */

type QueuedScan = {
  type: CheckInParty;
  id: number;
  checked_in_at: string;
  method: "manual";
};

const QUEUE_KEY = (slug: string) => `koje_checkin_queue_${slug}`;

export default function EventCheckIn({ eventSlug }: { eventSlug: string }) {
  const [roster, setRoster] = useState<RosterRow[]>([]);
  const [filter, setFilter] = useState<CheckInParty | "">("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [queue, setQueue] = useState<QueuedScan[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [online, setOnline] = useState(true);

  const load = useCallback(async () => {
    try {
      const res = await adminCommandCentre.roster(eventSlug);
      setRoster(res.data);
      setError(null);
    } catch (e) {
      setError(
        e instanceof ApiError
          ? e.message
          : "We could not load the roster. If you had it open before, the list below still works offline."
      );
    } finally {
      setLoading(false);
    }
  }, [eventSlug]);

  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [load]);

  // Recover anything queued before the tab was closed.
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const saved = window.localStorage.getItem(QUEUE_KEY(eventSlug));
        if (saved) setQueue(JSON.parse(saved) as QueuedScan[]);
      } catch {
        // A corrupt queue is not worth crashing the desk over.
      }
      setOnline(window.navigator.onLine);
    }, 0);

    return () => clearTimeout(timer);
  }, [eventSlug]);

  // Track connectivity so the page can say honestly whether it is syncing.
  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);

    window.addEventListener("online", up);
    window.addEventListener("offline", down);

    return () => {
      window.removeEventListener("online", up);
      window.removeEventListener("offline", down);
    };
  }, []);

  const persist = (next: QueuedScan[]) => {
    setQueue(next);
    try {
      window.localStorage.setItem(QUEUE_KEY(eventSlug), JSON.stringify(next));
    } catch {
      // Private mode, or a full quota. The in-memory queue still syncs.
    }
  };

  /**
   * Send everything queued, in one batch.
   *
   * The API reports per row, so a stale id cannot discard the rest. Anything
   * that fails outright stays queued for the next attempt.
   */
  const sync = useCallback(async () => {
    if (queue.length === 0 || syncing) return;

    setSyncing(true);
    try {
      await adminCommandCentre.checkIn(eventSlug, queue);
      persist([]);
      setError(null);
      await load();
    } catch (e) {
      setError(
        e instanceof ApiError
          ? `${queue.length} scan(s) still waiting to sync.`
          : `${queue.length} scan(s) waiting — no connection.`
      );
    } finally {
      setSyncing(false);
    }
    // persist and load are stable enough for this; queue is the real trigger.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queue, syncing, eventSlug, load]);

  // Drain the queue whenever the connection returns.
  useEffect(() => {
    if (!online || queue.length === 0) return;

    const timer = setTimeout(sync, 300);
    return () => clearTimeout(timer);
  }, [online, queue.length, sync]);

  /**
   * Mark someone in.
   *
   * Optimistic on purpose: the person is standing at the desk and the row must
   * turn green immediately, connection or not. The timestamp is captured NOW,
   * so a scan that syncs an hour later still records when it really happened.
   */
  const checkIn = (row: RosterRow) => {
    if (row.checked_in) return;

    setRoster((rows) =>
      rows.map((r) =>
        r.type === row.type && r.id === row.id
          ? { ...r, checked_in: true, checked_in_at: new Date().toISOString() }
          : r
      )
    );

    persist([
      ...queue,
      {
        type: row.type,
        id: row.id,
        checked_in_at: new Date().toISOString(),
        method: "manual",
      },
    ]);
  };

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();

    return roster.filter((r) => {
      if (filter && r.type !== filter) return false;
      if (!term) return true;

      return (
        (r.name ?? "").toLowerCase().includes(term) ||
        (r.detail ?? "").toLowerCase().includes(term) ||
        (r.email ?? "").toLowerCase().includes(term)
      );
    });
  }, [roster, filter, search]);

  const arrived = roster.filter((r) => r.checked_in).length;

  if (loading) return <p>Loading the roster…</p>;

  return (
    <>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <h1 className="ul-admin-title mb-0">Check-in</h1>
        <div className="d-flex align-items-center gap-2">
          <span className={`badge bg-${online ? "success" : "secondary"}`}>
            {online ? "Online" : "Offline"}
          </span>
          {queue.length > 0 && (
            <span className="badge bg-warning text-dark">
              {syncing ? "Syncing…" : `${queue.length} waiting`}
            </span>
          )}
          <strong>
            {arrived} / {roster.length} arrived
          </strong>
        </div>
      </div>

      {!online && (
        <div className="alert alert-secondary" role="status">
          No connection. Keep checking people in — every tap is saved on this
          device and will sync by itself when the signal returns.
        </div>
      )}

      {error && <div className="alert alert-warning">{error}</div>}

      <div className="koje-toolbar">
        <select
          className="form-select"
          value={filter}
          onChange={(e) => setFilter(e.target.value as CheckInParty | "")}
        >
          <option value="">Everyone</option>
          <option value="vendor">Vendors</option>
          <option value="guest">Guests</option>
          <option value="volunteer">Volunteers</option>
        </select>

        <input
          type="search"
          className="form-control flex-grow-1"
          placeholder="Search by name or email"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          // The desk is one-handed and in a hurry.
          autoFocus
        />
      </div>

      {visible.length === 0 ? (
        <p className="text-muted">Nobody matches that.</p>
      ) : (
        <div className="list-group">
          {visible.map((r) => (
            <button
              type="button"
              key={`${r.type}-${r.id}`}
              className={
                "list-group-item list-group-item-action d-flex justify-content-between align-items-center gap-2" +
                (r.checked_in ? " list-group-item-success" : "")
              }
              // Large touch target — this is used standing up, on a phone.
              style={{ minHeight: 64 }}
              disabled={r.checked_in}
              onClick={() => checkIn(r)}
            >
              <span>
                <strong>{r.name ?? "Unnamed"}</strong>
                <span className="d-block text-muted small">
                  {r.type} · {r.detail}
                </span>
              </span>

              {r.checked_in ? (
                <span className="badge bg-success">
                  <i className="bi bi-check-lg" /> In
                </span>
              ) : (
                <span className="badge bg-primary">Check in</span>
              )}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
