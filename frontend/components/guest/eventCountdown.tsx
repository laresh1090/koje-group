"use client";

import { useEffect, useState } from "react";

type Remaining = {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
};

function remainingUntil(target: number): Remaining | null {
  const distance = target - Date.now();
  if (distance <= 0) return null;
  return {
    days: Math.floor(distance / 86_400_000),
    hours: Math.floor((distance % 86_400_000) / 3_600_000),
    minutes: Math.floor((distance % 3_600_000) / 60_000),
    seconds: Math.floor((distance % 60_000) / 1000),
  };
}

const UNITS: { key: keyof Remaining; label: string }[] = [
  { key: "days", label: "Days" },
  { key: "hours", label: "Hours" },
  { key: "minutes", label: "Minutes" },
  { key: "seconds", label: "Seconds" },
];

/**
 * Live countdown to an event start.
 *
 * Starts as null on both server and first client render, then fills in from an
 * effect. Computing the value during render would produce different HTML on the
 * server than on the client and trip a hydration mismatch, because "now" moves
 * between the two.
 */
export default function EventCountdown({ startsAt }: { startsAt: string }) {
  const [left, setLeft] = useState<Remaining | null>(null);

  useEffect(() => {
    const target = new Date(startsAt).getTime();
    if (Number.isNaN(target)) return;

    // Deferred rather than called straight away: setting state synchronously in
    // an effect body forces a second render pass before paint. A frame is
    // imperceptible here and the row already reserves its own height.
    const tick = () => setLeft(remainingUntil(target));
    const first = requestAnimationFrame(tick);
    const id = setInterval(tick, 1000);

    return () => {
      cancelAnimationFrame(first);
      clearInterval(id);
    };
  }, [startsAt]);

  // Reserve the row's height before the first tick so the CTA below it does not
  // jump down a beat after the page paints.
  if (!left) return <div className="ul-countdown ul-countdown--idle" aria-hidden />;

  return (
    <div
      className="ul-countdown"
      role="timer"
      aria-label={`${left.days} days, ${left.hours} hours, ${left.minutes} minutes until this event starts`}
    >
      {UNITS.map((unit, i) => (
        <div className="ul-countdown-unit" key={unit.key}>
          {i > 0 && <span className="ul-countdown-sep">:</span>}
          <div>
            <div className="ul-countdown-num">
              {String(left[unit.key]).padStart(2, "0")}
            </div>
            <div className="ul-countdown-label">{unit.label}</div>
          </div>
        </div>
      ))}
    </div>
  );
}
