"use client";

import { useEffect } from "react";

export default function BootstrapProvider() {
  useEffect(() => {
    // @ts-expect-error: bootstrap bundle has no type declarations for this path
    import("bootstrap/dist/js/bootstrap.min.js");
  }, []);

  return null;
}