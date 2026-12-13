"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ApiError,
  adminVendors,
  type Paginated,
  type VendorProfile,
} from "@/utils/api";
import Pager from "./pager";

/**
 * The vendor database.
 *
 * This is the institutional memory the platform exists to build: after six
 * editions it answers "have we worked with them before" without anyone
 * searching WhatsApp.
 */
export default function VendorProfilesTable() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [returningOnly, setReturningOnly] = useState(false);
  const [data, setData] = useState<Paginated<VendorProfile> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminVendors.profiles.list({
        page,
        search: search || undefined,
        returning: returningOnly ? true : undefined,
      });
      setData(res);
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "We could not load vendors.");
    } finally {
      setLoading(false);
    }
  }, [page, search, returningOnly]);

  // Deferred and debounced — see submissionsTable for the same pattern.
  useEffect(() => {
    const id = setTimeout(load, search ? 300 : 0);
    return () => clearTimeout(id);
  }, [load, search]);

  const rows = data?.data ?? [];

  return (
    <>
      {error && <div className="alert alert-danger">{error}</div>}

      <div className="koje-toolbar">
        <input
          type="search"
          className="form-control w-auto flex-grow-1"
          placeholder="Search business, contact or email"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />

        <div className="form-check d-flex align-items-center gap-2">
          <input
            className="form-check-input"
            type="checkbox"
            id="vendors-returning"
            checked={returningOnly}
            onChange={(e) => {
              setReturningOnly(e.target.checked);
              setPage(1);
            }}
          />
          <label className="form-check-label" htmlFor="vendors-returning">
            Traded with us before
          </label>
        </div>
      </div>

      <div className="ul-admin-table-wrapper">
        <table className="ul-admin-table">
          <thead>
            <tr>
              <th>Business</th>
              <th>Contact</th>
              <th>Category</th>
              <th>Applications</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={5}>Loading…</td>
              </tr>
            )}

            {!loading && rows.length === 0 && (
              <tr>
                <td colSpan={5}>No vendors yet.</td>
              </tr>
            )}

            {!loading &&
              rows.map((p) => (
                <tr key={p.id}>
                  <td>
                    <strong>{p.business_name}</strong>
                    {p.is_preferred && (
                      <span className="badge bg-warning text-dark ms-2">
                        Preferred
                      </span>
                    )}
                  </td>
                  <td>
                    {p.contact_name}
                    <div className="text-muted small">{p.email}</div>
                  </td>
                  <td>{p.category ?? "—"}</td>
                  <td>{p.applications_count ?? 0}</td>
                  <td className="text-end">
                    <Link
                      href={`/admin/vendors/${p.slug}`}
                      className="ul-btn ul-btn--sm ul-btn--outline"
                    >
                      Open
                    </Link>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>

      {data && (
        <Pager
          page={data.meta.current_page}
          lastPage={data.meta.last_page}
          total={data.meta.total}
          label="vendors"
          busy={loading}
          onChange={setPage}
        />
      )}
    </>
  );
}
