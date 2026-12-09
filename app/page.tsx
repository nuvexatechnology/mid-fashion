import React from "react";
import Link from "next/link";
import Image from "next/image";
import { getProducts, getCategories } from "@/lib/db/catalog";
import { HomeProductCard } from "@/components/catalog/home-product-card";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let allProducts: any[] = [];
  let allCategories: any[] = [];

  try {
    const [prods, cats] = await Promise.all([
      getProducts(),
      getCategories(),
    ]);
    allProducts = prods || [];
    allCategories = cats || [];
  } catch (err) {
    console.error("Error loading home page catalog:", err);
  }

  const categoryNames = Array.from(
    new Set([
      ...allCategories.map((c) => c.name),
      ...allProducts.map((p) => p.category),
    ])
  ).filter(Boolean);

  const dynamicSections = categoryNames
    .map((catName) => {
      const categoryProducts = allProducts.filter(
        (p) => p.category?.toLowerCase().trim() === catName.toLowerCase().trim()
      );
      return {
        name: catName,
        slug: encodeURIComponent(catName),
        products: categoryProducts,
      };
    })
    .filter((sec) => sec.products.length > 0);

  return (
    <div className="min-h-screen bg-[#1B242B] text-[#F4F6F8]">
      {/* Full-Bleed Editorial Campaign Hero */}
      <section className="relative w-full bg-[#151D23] border-b border-[#374957] overflow-hidden">
        <div className="relative w-full min-h-[520px] sm:min-h-[600px] lg:min-h-[680px] max-w-[1920px] mx-auto flex items-end md:items-center">
          {/* Editorial Photography */}
          <Image
            src="/images/hero-midfashion.jpg"
            alt="midfashion Contemporary Streetwear Collection"
            fill
            priority
            className="object-cover object-right md:object-center"
            sizes="100vw"
          />

          {/* Directional Scrims for Natural Text Legibility */}
          <div className="absolute inset-0 bg-gradient-to-t from-[#151D23] via-[#151D23]/65 to-transparent md:hidden" />
          <div className="hidden md:block absolute inset-0 bg-gradient-to-r from-[#151D23]/95 via-[#151D23]/55 to-transparent" />

          {/* Editorial Copy Overlay */}
          <div className="relative z-10 w-full max-w-[1600px] 2xl:max-w-[1720px] mx-auto px-4 sm:px-6 lg:px-10 py-12 sm:py-16 lg:py-24">
            <div className="max-w-lg space-y-5">
              <p className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.28em] text-[#CFC27E]">
                MIDFASHION · SEASON 04
              </p>

              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight text-[#F4F6F8] leading-[1.03] uppercase">
                FORM &amp;
                <br />
                <span className="text-[#CFC27E]">SILHOUETTE.</span>
              </h1>

              <p className="text-xs sm:text-sm lg:text-base text-[#CBD5DF] leading-relaxed max-w-md font-normal">
                Heavyweight brushed fleece, structured wool-blend overshirts, and tailored everyday essentials in slate blue and warm stone.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <Link
                  href="/shop"
                  className="inline-flex items-center gap-3 px-7 py-3.5 bg-[#CFC27E] text-[#151D23] font-black text-xs uppercase tracking-[0.18em] hover:bg-[#BFB06A] active:scale-[0.98] transition cursor-pointer"
                >
                  SHOP COLLECTION
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    strokeWidth={2.2}
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M17 8l4 4m0 0l-4 4m4-4H3" />
                  </svg>
                </Link>

                <Link
                  href="/track"
                  className="inline-flex items-center px-6 py-3.5 border border-[#CBD5DF]/40 text-[#F4F6F8] font-bold text-xs uppercase tracking-[0.18em] hover:border-[#CFC27E] hover:text-[#CFC27E] transition backdrop-blur-sm bg-[#151D23]/40 cursor-pointer"
                >
                  TRACK ORDER
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Minimalist Hairline Service Bar */}
      <section className="bg-[#151D23] border-b border-[#374957]">
        <div className="max-w-[1600px] 2xl:max-w-[1720px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#374957]/70">
            <div className="flex items-center gap-3 py-4 sm:py-5 lg:px-6 first:lg:pl-0">
              <svg className="w-5 h-5 text-[#CFC27E] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.6}>
                <rect x="1" y="5" width="15" height="11" rx="1" />
                <path d="M16 8h4l3 4v4h-7V8z" />
                <circle cx="5.5" cy="18.5" r="2.5" />
                <circle cx="18.5" cy="18.5" r="2.5" />
              </svg>
              <div>
                <h4 className="text-[11px] font-bold text-[#F4F6F8] uppercase tracking-[0.14em]">
                  FREE SHIPPING
                </h4>
                <p className="text-[11px] text-[#9AAAB8]">Orders over ₹999</p>
              </div>
            </div>

            <div className="flex items-center gap-3 py-4 sm:py-5 pl-4 lg:px-6">
              <svg className="w-5 h-5 text-[#CFC27E] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.6}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              <div>
                <h4 className="text-[11px] font-bold text-[#F4F6F8] uppercase tracking-[0.14em]">
                  7-DAY RETURNS
                </h4>
                <p className="text-[11px] text-[#9AAAB8]">Hassle-free exchange</p>
              </div>
            </div>

            <div className="flex items-center gap-3 py-4 sm:py-5 lg:px-6">
              <svg className="w-5 h-5 text-[#CFC27E] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.6}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              </svg>
              <div>
                <h4 className="text-[11px] font-bold text-[#F4F6F8] uppercase tracking-[0.14em]">
                  SECURE CHECKOUT
                </h4>
                <p className="text-[11px] text-[#9AAAB8]">Cashfree &amp; WhatsApp</p>
              </div>
            </div>

            <div className="flex items-center gap-3 py-4 sm:py-5 pl-4 lg:px-6 last:lg:pr-0">
              <svg className="w-5 h-5 text-[#CFC27E] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.6}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 18v-6a9 9 0 0118 0v6M21 19a2 2 0 01-2 2h-1a2 2 0 01-2-2v-3a2 2 0 012-2h3zM3 19a2 2 0 002 2h1a2 2 0 002-2v-3a2 2 0 00-2-2H3z" />
              </svg>
              <div>
                <h4 className="text-[11px] font-bold text-[#F4F6F8] uppercase tracking-[0.14em]">
                  INDIA POST TRACKING
                </h4>
                <p className="text-[11px] text-[#9AAAB8]">Pan-India dispatch</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Dynamic Category Sections */}
      {dynamicSections.length === 0 ? (
        <section className="max-w-[1600px] 2xl:max-w-[1720px] mx-auto px-4 sm:px-6 lg:px-8 py-16 text-center">
          <p className="text-sm text-[#9AAAB8]">No products available in the catalog yet.</p>
          <Link
            href="/shop"
            className="inline-block mt-4 px-6 py-2.5 bg-[#CFC27E] text-[#151D23] font-bold text-xs uppercase tracking-wider hover:bg-[#BFB06A] transition"
          >
            Browse Shop
          </Link>
        </section>
      ) : (
        dynamicSections.map((sec, idx) => (
          <section
            key={sec.name}
            className={`max-w-[1600px] 2xl:max-w-[1720px] mx-auto px-3 sm:px-6 lg:px-8 py-10 sm:py-16 ${
              idx > 0 ? "border-t border-[#374957]" : ""
            }`}
          >
            <div className="flex items-end justify-between mb-6 sm:mb-8">
              <div>
                <span className="text-[10px] font-mono tracking-[0.25em] text-[#CFC27E] uppercase block mb-1">
                  0{idx + 1} / COLLECTION
                </span>
                <h2 className="text-xl sm:text-3xl font-black text-[#F4F6F8] uppercase tracking-wider">
                  {sec.name}
                </h2>
              </div>
              <Link
                href={`/shop?category=${sec.slug}`}
                className="text-[11px] sm:text-xs font-bold text-[#CFC27E] uppercase tracking-[0.18em] hover:text-[#E5DCB0] transition flex items-center gap-1.5 group pb-1 border-b border-[#CFC27E]/50"
              >
                VIEW ALL ({sec.products.length})
                <span className="transition-transform group-hover:translate-x-1">→</span>
              </Link>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5 gap-3 sm:gap-6 lg:gap-8">
              {sec.products.slice(0, 10).map((product) => (
                <HomeProductCard key={product.id} product={product as any} />
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}