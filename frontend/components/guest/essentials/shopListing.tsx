"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { SIZES, discountPct, genderLabel, type Gender } from "@/data/essentials";
import { useCatalogue } from "./catalogue";
import { ShopError, ShopLoading } from "./essentialsState";
import EssentialsCard from "./essentialsCard";
import S from "./essentials.module.css";

export type ShopFilters = { gender?: Gender; category?: string; sort?: string };

const SORTS = [
  { id: "featured", label: "Featured" },
  { id: "new", label: "New In" },
  { id: "price-asc", label: "Price: Low to High" },
  { id: "price-desc", label: "Price: High to Low" },
  { id: "sale", label: "On Sale First" },
];

const PRICE_BANDS = [
  { id: "all", label: "Any price", min: 0, max: Infinity },
  { id: "u30", label: "Under ₦30,000", min: 0, max: 30000 },
  { id: "30-45", label: "₦30,000 – ₦45,000", min: 30000, max: 45000 },
  { id: "o45", label: "Over ₦45,000", min: 45000, max: Infinity },
];

type Menu = "size" | "price" | "sort" | null;

const Chevron = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m6 9 6 6 6-6" />
  </svg>
);

/**
 * The shop grid with a filter bar on top (no sidebar): Men / Women switch and
 * category pills, then Size / Price / In stock / Sort dropdowns, then the
 * active filters as removable chips. Starts from the URL's filters (menu links).
 */
export default function ShopListing({ initial }: { initial: ShopFilters }) {
  const [gender, setGender] = useState<Gender | "all">(initial.gender ?? "all");
  const [category, setCategory] = useState(initial.category ?? "all");
  const [sizes, setSizes] = useState<string[]>([]);
  const [band, setBand] = useState("all");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sort, setSort] = useState(initial.sort && SORTS.some((s) => s.id === initial.sort) ? initial.sort : "featured");
  const [menu, setMenu] = useState<Menu>(null);
  const barRef = useRef<HTMLDivElement>(null);

  // close an open dropdown on outside click or Esc
  useEffect(() => {
    if (!menu) return;
    const onDown = (e: MouseEvent) => !barRef.current?.contains(e.target as Node) && setMenu(null);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenu(null);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menu]);

  const { data, loading, error, retry } = useCatalogue();
  const cats = data?.categories ?? { men: [], women: [] };
  const categories = gender === "all" ? [...new Set([...cats.men, ...cats.women])] : cats[gender];
  const bandObj = PRICE_BANDS.find((x) => x.id === band)!;
  const sortObj = SORTS.find((x) => x.id === sort)!;

  const results = useMemo(() => {
    const list = (data?.products ?? []).filter(
      (p) =>
        (gender === "all" || p.gender === gender) &&
        (category === "all" || p.category === category) &&
        p.price >= bandObj.min &&
        p.price < bandObj.max &&
        (!sizes.length || p.sizes.some((s) => sizes.includes(s.label) && s.stock > 0)) &&
        (!inStockOnly || p.sizes.some((s) => s.stock > 0)),
    );
    const by: Record<string, (a: (typeof list)[0], b: (typeof list)[0]) => number> = {
      featured: (a, b) => Number(!!b.bestSeller) - Number(!!a.bestSeller),
      new: (a, b) => Number(!!b.isNew) - Number(!!a.isNew),
      "price-asc": (a, b) => a.price - b.price,
      "price-desc": (a, b) => b.price - a.price,
      sale: (a, b) => discountPct(b) - discountPct(a),
    };
    return [...list].sort(by[sort]);
  }, [data, gender, category, sizes, bandObj, inStockOnly, sort]);

  const reset = () => {
    setGender("all");
    setCategory("all");
    setSizes([]);
    setBand("all");
    setInStockOnly(false);
  };
  const toggleSize = (s: string) => setSizes((cur) => (cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s]));
  const flip = (m: Menu) => setMenu((cur) => (cur === m ? null : m));

  const chips = [
    gender !== "all" && { key: "g", label: genderLabel[gender as Gender], clear: () => { setGender("all"); setCategory("all"); } },
    category !== "all" && { key: "c", label: category, clear: () => setCategory("all") },
    ...sizes.map((s) => ({ key: `s-${s}`, label: `Size ${s}`, clear: () => toggleSize(s) })),
    band !== "all" && { key: "p", label: bandObj.label, clear: () => setBand("all") },
    inStockOnly && { key: "i", label: "In stock", clear: () => setInStockOnly(false) },
  ].filter(Boolean) as { key: string; label: string; clear: () => void }[];

  return (
    <>
      <div className={S.fbar} ref={barRef}>
        {/* row 1: who + what */}
        <div className={S.fbarTop}>
          <div className={S.seg} role="radiogroup" aria-label="Shop for">
            {(["all", "men", "women"] as const).map((g) => (
              <button
                key={g}
                type="button"
                role="radio"
                aria-checked={gender === g}
                className={gender === g ? S.segOn : ""}
                onClick={() => {
                  setGender(g);
                  setCategory("all");
                }}
              >
                {g === "all" ? "All" : genderLabel[g]}
              </button>
            ))}
          </div>
          <div className={S.catPills} role="radiogroup" aria-label="Category">
            {["all", ...categories].map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={category === c}
                className={category === c ? S.catOn : ""}
                onClick={() => setCategory(c)}
              >
                {c === "all" ? "All Categories" : c}
              </button>
            ))}
          </div>
        </div>

        {/* row 2: refine + sort */}
        <div className={S.fbarBottom}>
          <div className={S.dd}>
            <button type="button" className={`${S.ddBtn} ${sizes.length ? S.ddBtnOn : ""}`} aria-expanded={menu === "size"} onClick={() => flip("size")}>
              Size{sizes.length > 0 && <i>{sizes.length}</i>} <Chevron />
            </button>
            {menu === "size" && (
              <div className={S.ddPanel}>
                <div className={S.sizeGrid}>
                  {SIZES.map((s) => (
                    <button
                      key={s}
                      type="button"
                      className={`${S.sizeBtn} ${sizes.includes(s) ? S.sizeOn : ""}`}
                      aria-pressed={sizes.includes(s)}
                      onClick={() => toggleSize(s)}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className={S.dd}>
            <button type="button" className={`${S.ddBtn} ${band !== "all" ? S.ddBtnOn : ""}`} aria-expanded={menu === "price"} onClick={() => flip("price")}>
              {band === "all" ? "Price" : bandObj.label} <Chevron />
            </button>
            {menu === "price" && (
              <div className={S.ddPanel}>
                {PRICE_BANDS.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    className={`${S.ddItem} ${band === b.id ? S.ddItemOn : ""}`}
                    onClick={() => {
                      setBand(b.id);
                      setMenu(null);
                    }}
                  >
                    {b.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <label className={S.switch}>
            <input type="checkbox" checked={inStockOnly} onChange={(e) => setInStockOnly(e.target.checked)} />
            <span aria-hidden="true" />
            In stock only
          </label>

          <p className={S.count}>
            <strong>{results.length}</strong> {results.length === 1 ? "item" : "items"}
          </p>

          <div className={`${S.dd} ${S.ddRight}`}>
            <button type="button" className={S.ddBtn} aria-expanded={menu === "sort"} onClick={() => flip("sort")}>
              <span className={S.muted}>Sort:</span> {sortObj.label} <Chevron />
            </button>
            {menu === "sort" && (
              <div className={S.ddPanel}>
                {SORTS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className={`${S.ddItem} ${sort === s.id ? S.ddItemOn : ""}`}
                    onClick={() => {
                      setSort(s.id);
                      setMenu(null);
                    }}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* row 3: what's on */}
        {chips.length > 0 && (
          <div className={S.activeChips}>
            {chips.map((c) => (
              <button key={c.key} type="button" onClick={c.clear} aria-label={`Remove ${c.label}`}>
                {c.label} <span aria-hidden="true">×</span>
              </button>
            ))}
            <button type="button" className={S.linkBtn} onClick={reset}>
              Clear all
            </button>
          </div>
        )}
      </div>

      {error ? (
        <ShopError message={error} retry={retry} />
      ) : loading ? (
        <ShopLoading label="Loading products…" />
      ) : results.length ? (
        <div className={S.grid4}>
          {results.map((p) => (
            <EssentialsCard key={p.slug} product={p} />
          ))}
        </div>
      ) : (
        <div className={S.empty}>
          <h3>Nothing matches those filters</h3>
          <p>Try another size or price, or clear the filters to see everything.</p>
          <button type="button" className="ul-btn" onClick={reset}>
            <i className="flaticon-fast-forward-double-right-arrows-symbol" /> Clear Filters
          </button>
        </div>
      )}
    </>
  );
}
