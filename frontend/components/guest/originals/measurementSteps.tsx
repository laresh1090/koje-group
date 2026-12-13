"use client";
/* eslint-disable @next/next/no-img-element -- bundled product photo */

import { genderLabel } from "@/data/originals";
import type { OriginalsMeasurementField } from "@/utils/api";
import { OriginalsError, OriginalsLoading } from "./originalsState";
import { useGuide } from "./useOriginals";
import S from "./originals.module.css";

const GROUPS: { name: OriginalsMeasurementField["group"]; id: string; icon: string }[] = [
  { name: "Upper body", id: "upper-body", icon: "bi-person" },
  { name: "Lower body", id: "lower-body", icon: "bi-person-standing" },
  { name: "Lengths", id: "lengths", icon: "bi-arrows-vertical" },
];

/** Who a measurement is for, when it isn't needed for everyone. */
function onlyFor(f: OriginalsMeasurementField) {
  if (f.applies_to.length >= 3) return null;
  const who = f.applies_to.filter((g) => g !== "unisex").map((g) => genderLabel[g]);
  return who.length ? `${who.join(" & ")} only` : null;
}

/**
 * The written guide: a pinned model photo beside a numbered list of every
 * measurement (from the admin-editable list), grouped by body area.
 */
export default function MeasurementSteps() {
  const { data, loading, error, retry } = useGuide();

  if (loading) return <OriginalsLoading label="Loading the guide…" />;
  if (error || !data) return <OriginalsError message={error ?? "Could not load the guide."} retry={retry} />;

  // Number the rows in page order, across groups.
  const ordered = GROUPS.flatMap((g) => data.measurement_fields.filter((f) => f.group === g.name));

  return (
    <div className={S.guide}>
      <aside className={S.guideAside}>
        <div className={S.guideFigure}>
          <img src="/images/i/13.jpg" alt="Model in a Koje Originals check kaftan" />
          <div className={S.guideFigureTxt}>
            <b>{ordered.length} measurements</b>
            <span>The order form only asks for the ones your outfit needs.</span>
          </div>
        </div>
        <nav className={S.guideJump} aria-label="Jump to">
          {GROUPS.map((g) => (
            <a key={g.id} href={`#${g.id}`}>
              <i className={`bi ${g.icon}`} /> {g.name}
            </a>
          ))}
        </nav>
      </aside>

      <div>
        {GROUPS.map((g) => {
          const fields = ordered.filter((f) => f.group === g.name);
          if (!fields.length) return null;
          return (
            <div key={g.id} id={g.id} className={S.guideGroup}>
              <h3 className={S.guideGroupTitle}>
                <i className={`bi ${g.icon}`} /> {g.name}
              </h3>
              <ol className={S.guideList}>
                {fields.map((f) => {
                  const only = onlyFor(f);
                  return (
                    <li key={f.key} id={`measure-${f.key}`} className={S.guideRow}>
                      <span className={S.num}>{ordered.indexOf(f) + 1}</span>
                      <div>
                        <h4 className={S.measureName}>
                          {f.label}
                          {only && <span className={S.only}>{only}</span>}
                        </h4>
                        {f.how_to && <p className={S.measureText}>{f.how_to}</p>}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
          );
        })}
      </div>
    </div>
  );
}
