"use client";
/* eslint-disable @next/next/no-img-element -- product photos will come from the API's /storage */

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "@/components/layout/siteLink";
import {
  CART_HREF,
  CHECKOUT_HREF,
  SIZES,
  discountPct,
  genderLabel,
  naira,
  shopHref,
  type Product,
} from "@/data/essentials";
import { cart, cartDrawer, stockFor, useCart } from "./cart";
import { useCatalogue } from "./catalogue";
import { ProductNotFound, ShopError, ShopLoading } from "./essentialsState";
import EssentialsCard from "./essentialsCard";
import WishButton from "./wishButton";
import S from "./essentials.module.css";

/** Photos, colour, size, quantity and add-to-cart for one product. */
export default function ProductDetail({ product }: { product: Product }) {
  const router = useRouter();
  const { rows } = useCart();
  const [image, setImage] = useState(0);
  const [color, setColor] = useState(product.colors[0]?.name ?? "");
  const [size, setSize] = useState<string | null>(null);
  const [qty, setQty] = useState(1);
  const [sizeError, setSizeError] = useState(false);
  const [added, setAdded] = useState(false);
  const [openTab, setOpenTab] = useState<string | null>("details");

  const off = discountPct(product);
  // Stock for each size in the chosen colour (a "Navy M" and a "Wine M" are different shelves).
  const sizes = SIZES.map((label) => ({ label, stock: stockFor(product, label, color) }));
  const chosen = sizes.find((s) => s.label === size);
  const inCart = rows.find((r) => r.slug === product.slug && r.size === size && r.color === color)?.qty ?? 0;
  const room = chosen ? chosen.stock - inCart : 0;
  const soldOut = !product.sizes.some((s) => s.stock > 0);

  const add = (thenCheckout = false) => {
    if (!size || !chosen) {
      setSizeError(true);
      return;
    }
    if (room <= 0) return;
    cart.add({ slug: product.slug, size, color, qty: Math.min(qty, room) });
    setQty(1);
    if (thenCheckout) router.push(CHECKOUT_HREF);
    else {
      setAdded(true);
      cartDrawer.open();
    }
  };

  return (
    <div className={S.pd}>
      {/* ---------- gallery ---------- */}
      <div className={S.gallery}>
        {product.images.length > 1 && (
          <div className={S.thumbs}>
            {product.images.map((src, i) => (
              <button
                key={src}
                type="button"
                className={`${S.thumb} ${i === image ? S.thumbOn : ""}`}
                onClick={() => setImage(i)}
                aria-label={`Show photo ${i + 1}`}
                aria-pressed={i === image}
              >
                <img src={src} alt="" />
              </button>
            ))}
          </div>
        )}
        <div className={S.mainImg}>
          <img src={product.images[image]} alt={`${product.name}, photo ${image + 1}`} />
          <span className={S.badges}>
            {off > 0 && <span className={`${S.badge} ${S.badgeSale}`}>-{off}%</span>}
            {product.isNew && <span className={S.badge}>New</span>}
          </span>
        </div>
      </div>

      {/* ---------- buy box ---------- */}
      <div className={S.buy}>
        <nav className={S.crumbs} aria-label="Breadcrumb">
          <Link href={shopHref()}>Shop</Link>
          <span>/</span>
          <Link href={shopHref({ gender: product.gender })}>{genderLabel[product.gender]}</Link>
          <span>/</span>
          <Link href={shopHref({ gender: product.gender, category: product.category })}>{product.category}</Link>
        </nav>

        <div className={S.pdNameRow}>
          <h1 className={S.pdName}>{product.name}</h1>
          <WishButton slug={product.slug} name={product.name} />
        </div>

        <div className={S.pdPrice}>
          <span>{naira(product.price)}</span>
          {off > 0 && (
            <>
              <s>{naira(product.compareAt!)}</s>
              <em>Save {naira(product.compareAt! - product.price)}</em>
            </>
          )}
        </div>

        <p className={S.pdSummary}>{product.summary}</p>

        {/* colour */}
        {product.colors.length > 0 && (
        <div className={S.option}>
          <div className={S.optionHead}>
            <span>
              Colour: <b>{color}</b>
            </span>
          </div>
          <div className={S.colorRow}>
            {product.colors.map((c) => (
              <button
                key={c.name}
                type="button"
                className={`${S.colorBtn} ${c.name === color ? S.colorOn : ""}`}
                style={{ background: c.hex }}
                aria-label={c.name}
                aria-pressed={c.name === color}
                onClick={() => {
                  setColor(c.name);
                  // sizes differ per colour, so pick again
                  setSize(null);
                  setQty(1);
                }}
              />
            ))}
          </div>
        </div>
        )}

        {/* size */}
        <div className={S.option}>
          <div className={S.optionHead}>
            <span>
              Size: <b>{size ?? "Choose one"}</b>
            </span>
            <button type="button" className={S.linkBtn} onClick={() => setOpenTab("size")}>
              Size guide
            </button>
          </div>
          <div className={S.sizeRow} role="radiogroup" aria-label="Size">
            {sizes.map((s) => (
              <button
                key={s.label}
                type="button"
                role="radio"
                aria-checked={s.label === size}
                disabled={s.stock === 0}
                className={`${S.sizeBtn} ${s.label === size ? S.sizeOn : ""}`}
                onClick={() => {
                  setSize(s.label);
                  setSizeError(false);
                  setQty(1);
                  setAdded(false);
                }}
              >
                {s.label}
              </button>
            ))}
          </div>
          {sizeError && <p className={S.err}>Please choose a size.</p>}
          {chosen && chosen.stock <= 3 && <p className={S.lowStockText}>Only {chosen.stock} left in {chosen.label}</p>}
        </div>

        {/* quantity + buttons */}
        {soldOut ? (
          <div className={S.soldOut}>This item is sold out. Check back soon or browse similar pieces below.</div>
        ) : (
          <>
            <div className={S.buyRow}>
              <div className={S.qty}>
                <button type="button" aria-label="Less" onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={qty <= 1}>
                  −
                </button>
                <span aria-live="polite">{qty}</span>
                <button
                  type="button"
                  aria-label="More"
                  onClick={() => setQty((q) => q + 1)}
                  disabled={!!chosen && qty >= room}
                >
                  +
                </button>
              </div>
              <button type="button" className={`ul-btn ${S.addBtn}`} onClick={() => add()} disabled={!!chosen && room <= 0}>
                <i className="flaticon-fast-forward-double-right-arrows-symbol" />
                {chosen && room <= 0 ? "All in your cart" : "Add to Cart"}
              </button>
            </div>
            <button type="button" className={S.buyNow} onClick={() => add(true)} disabled={!!chosen && room <= 0}>
              Buy Now
            </button>
          </>
        )}

        {added && (
          <div className={S.added} role="status">
            <span>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M20 6 9 17l-5-5" />
              </svg>
              Added to your cart
            </span>
            <Link href={CART_HREF}>View Cart →</Link>
          </div>
        )}

        {/* perks */}
        <ul className={S.perks}>
          <li>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2" /><path d="M15 18H9" /><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.62l-3.48-4.35A1 1 0 0 0 17.52 8H14" /><circle cx="17" cy="18" r="2" /><circle cx="7" cy="18" r="2" />
            </svg>
            <span><b>Delivery nationwide</b> Fee shown at checkout</span>
          </li>
          <li>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M20 10c0 4.99-5.54 10.19-7.4 11.79a1 1 0 0 1-1.2 0C9.54 20.19 4 14.99 4 10a8 8 0 0 1 16 0" /><circle cx="12" cy="10" r="3" />
            </svg>
            <span><b>Free pickup</b> From our pickup points</span>
          </li>
          <li>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect width="18" height="11" x="3" y="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
            <span><b>Secure payment</b> Card, transfer or USSD</span>
          </li>
        </ul>

        {/* details / size guide */}
        <div className={S.accordion}>
          {[
            { id: "details", title: "Product Details" },
            { id: "size", title: "Size Guide" },
            { id: "delivery", title: "Delivery & Returns" },
          ].map((t) => (
            <div key={t.id} className={S.accItem}>
              <button
                type="button"
                className={S.accHead}
                aria-expanded={openTab === t.id}
                onClick={() => setOpenTab(openTab === t.id ? null : t.id)}
              >
                {t.title}
                <span aria-hidden="true">{openTab === t.id ? "−" : "+"}</span>
              </button>
              {openTab === t.id && (
                <div className={S.accBody}>
                  {t.id === "details" && (
                    <ul>
                      {product.details.map((d) => (
                        <li key={d}>{d}</li>
                      ))}
                    </ul>
                  )}
                  {t.id === "size" && <SizeGuide />}
                  {t.id === "delivery" && (
                    <p>
                      Choose home delivery or free pickup at checkout. Delivery fees and times depend on where you are
                      and are shown before you pay. If something doesn&apos;t fit, contact us within 7 days of delivery
                      to arrange an exchange.
                    </p>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function SizeGuide() {
  const rows = [
    ["XS", "32–34", "26–28"],
    ["S", "35–37", "29–31"],
    ["M", "38–40", "32–34"],
    ["L", "41–43", "35–37"],
    ["XL", "44–46", "38–40"],
    ["XXL", "47–49", "41–43"],
  ];
  return (
    <table className={S.sizeTable}>
      <thead>
        <tr>
          <th>Size</th>
          <th>Chest (in)</th>
          <th>Waist (in)</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r[0]}>
            {r.map((c) => (
              <td key={c}>{c}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/**
 * The product page body: loads the product from the shared catalogue (one
 * request for the whole shop), then shows the detail and "You may also like".
 */
export function ProductPageView({ slug }: { slug: string }) {
  const { data, loading, error, retry } = useCatalogue();
  const product = data?.products.find((p) => p.slug === slug);

  const name = product?.name;
  useEffect(() => {
    if (name) document.title = `${name} | Koje Essentials`;
  }, [name]);

  return (
    <>
      <section className="ul-section-spacing" style={{ paddingTop: "clamp(28px, 2.5vw, 48px)" }}>
        <div className="ul-container">
          {error ? (
            <ShopError message={error} retry={retry} />
          ) : loading ? (
            <ShopLoading label="Loading product…" />
          ) : product ? (
            <ProductDetail product={product} />
          ) : (
            <ProductNotFound />
          )}
        </div>
      </section>
      {product && <RelatedProducts product={product} products={data!.products} />}
    </>
  );
}

/** Same category first, then same gender. */
export function RelatedProducts({ product, products }: { product: Product; products: Product[] }) {
  const others = products.filter((p) => p.slug !== product.slug && p.gender === product.gender);
  const related = [
    ...others.filter((p) => p.category === product.category),
    ...others.filter((p) => p.category !== product.category),
  ].slice(0, 4);
  if (!related.length) return null;

  return (
    <section className="ul-section-spacing pt-0">
      <div className="ul-container">
        <div className="ul-section-heading align-items-center">
          <div className="left">
            <span className="ul-section-sub-title">You May Also Like</span>
            <h2 className="ul-section-title">Complete The Look</h2>
          </div>
          <Link href={shopHref({ gender: product.gender })} className="ul-btn">
            <i className="flaticon-fast-forward-double-right-arrows-symbol" /> Shop {genderLabel[product.gender]}
          </Link>
        </div>
        <div className={S.grid4}>
          {related.map((p) => (
            <EssentialsCard key={p.slug} product={p} />
          ))}
        </div>
      </div>
    </section>
  );
}
