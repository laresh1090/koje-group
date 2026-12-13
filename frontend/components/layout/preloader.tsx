"use client";

import { useEffect, useState } from "react";

/**
 * Full-screen loader shown until the window has finished loading (or a short
 * fallback timeout elapses), then it fades out and unmounts.
 */
const Preloader = () => {
  const [hidden, setHidden] = useState(false);
  const [removed, setRemoved] = useState(false);

  useEffect(() => {
    const hide = () => setHidden(true);

    if (document.readyState === "complete") {
      hide();
    } else {
      window.addEventListener("load", hide);
    }
    // fallback so the loader never gets stuck if `load` already fired
    const fallback = window.setTimeout(hide, 1500);

    return () => {
      window.removeEventListener("load", hide);
      window.clearTimeout(fallback);
    };
  }, []);

  useEffect(() => {
    if (!hidden) return;
    const t = window.setTimeout(() => setRemoved(true), 400); // match CSS transition
    return () => window.clearTimeout(t);
  }, [hidden]);

  if (removed) return null;

  return (
    <div
      className="preloader"
      id="preloader"
      style={hidden ? { opacity: 0, visibility: "hidden" } : undefined}
    >
      <div className="loader"></div>
    </div>
  );
};

export default Preloader;
