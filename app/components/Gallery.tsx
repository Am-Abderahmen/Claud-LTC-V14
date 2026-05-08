"use client";
/**
 * Gallery v7 — final fixes:
 *
 * "Tous" mode:
 *   • Two infinite rows, row1 → left, row2 → right
 *   • Both rows use the FULL 24-item array (not split) so both
 *     are equally wide and neither has a gap at the loop point
 *   • RAF drives pixel-perfect continuous motion
 *   • Pause freezes in-place (no layout switch, no jump)
 *   • Hover enables drag; mouseleave resumes
 *
 * Specific filter mode (4 items):
 *   • Shows exactly 4 photos in a 2×2 centered grid
 *   • No duplication, no fake carousel
 *   • Autoplay stays off while filter is active
 *   • Lightbox navigates only those 4 items
 *
 * Lightbox: dark modal, arrows, close, navigates current filtered set
 */

import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, ChevronLeft, ChevronRight, ZoomIn } from "lucide-react";
import SectionHeader from "./SectionHeader";
import { useLang } from "../lib/LangContext";

// ── 24 photos ─────────────────────────────────────────────────────────────────
const ALL_ITEMS = [
  { id:1,  cat:1, img:"https://images.unsplash.com/photo-1600585152220-90363fe7e115?w=900&q=80&auto=format&fit=crop", before:true  },
  { id:2,  cat:1, img:"https://images.unsplash.com/photo-1558618047-3c8c76ca7d13?w=900&q=80&auto=format&fit=crop", before:false },
  { id:3,  cat:1, img:"https://images.unsplash.com/photo-1600566752355-35792bedcfea?w=900&q=80&auto=format&fit=crop", before:true  },
  { id:4,  cat:1, img:"https://images.unsplash.com/photo-1484154218962-a197022b5858?w=900&q=80&auto=format&fit=crop", before:false },
  { id:5,  cat:2, img:"https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=900&q=80&auto=format&fit=crop", before:false },
  { id:6,  cat:2, img:"https://images.unsplash.com/photo-1527515637462-cff94edd89b5?w=900&q=80&auto=format&fit=crop", before:true  },
  { id:7,  cat:2, img:"https://images.unsplash.com/photo-1581578731548-c64695cc6952?w=900&q=80&auto=format&fit=crop", before:false },
  { id:8,  cat:2, img:"https://images.unsplash.com/photo-1584622650111-993a426fbf0a?w=900&q=80&auto=format&fit=crop", before:true  },
  { id:9,  cat:3, img:"https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=900&q=80&auto=format&fit=crop", before:false },
  { id:10, cat:3, img:"https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?w=900&q=80&auto=format&fit=crop", before:true  },
  { id:11, cat:3, img:"https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=900&q=80&auto=format&fit=crop", before:false },
  { id:12, cat:3, img:"https://images.unsplash.com/photo-1554995207-c18c203602cb?w=900&q=80&auto=format&fit=crop", before:false },
  { id:13, cat:4, img:"https://images.unsplash.com/photo-1504148455328-c376907d081c?w=900&q=80&auto=format&fit=crop", before:true  },
  { id:14, cat:4, img:"https://images.unsplash.com/photo-1567538096630-e0c55bd6374c?w=900&q=80&auto=format&fit=crop", before:false },
  { id:15, cat:4, img:"https://images.unsplash.com/photo-1565183997392-2f6f122e5912?w=900&q=80&auto=format&fit=crop", before:false },
  { id:16, cat:4, img:"https://images.unsplash.com/photo-1572981779307-38b8cabb2407?w=900&q=80&auto=format&fit=crop", before:true  },
  { id:17, cat:5, img:"https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?w=900&q=80&auto=format&fit=crop", before:false },
  { id:18, cat:5, img:"https://images.unsplash.com/photo-1572120360610-d971b9d7767c?w=900&q=80&auto=format&fit=crop", before:false },
  { id:19, cat:5, img:"https://images.unsplash.com/photo-1558618047-3c8c76ca7d13?w=900&q=80&auto=format&fit=crop", before:true  },
  { id:20, cat:5, img:"https://images.unsplash.com/photo-1504148455328-c376907d081c?w=900&q=80&auto=format&fit=crop", before:false },
  { id:21, cat:6, img:"https://images.unsplash.com/photo-1600566752355-35792bedcfea?w=900&q=80&auto=format&fit=crop", before:false },
  { id:22, cat:6, img:"https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=900&q=80&auto=format&fit=crop", before:false },
  { id:23, cat:6, img:"https://images.unsplash.com/photo-1484154218962-a197022b5858?w=900&q=80&auto=format&fit=crop", before:true  },
  { id:24, cat:6, img:"https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?w=900&q=80&auto=format&fit=crop", before:false },
];

const CARD_W  = 320; // px per card (+ gap)
const GAP     = 16;  // px gap between cards
const SLOT    = CARD_W + GAP;
const SPEED   = 0.42; // px/frame

// ── Infinite row component ─────────────────────────────────────────────────────
function InfiniteRow({
  items, direction, paused, onOpen, filterLabels,
}: {
  items: typeof ALL_ITEMS;
  direction: 1 | -1;
  paused: boolean;
  onOpen: (idx: number) => void;
  filterLabels: string[];
}) {
  const trackRef  = useRef<HTMLDivElement>(null);
  const posRef    = useRef(0);
  const rafRef    = useRef<number>(0);
  const pausedRef = useRef(paused);
  const dragRef   = useRef<{ active: boolean; startX: number; startPos: number }>({
    active: false, startX: 0, startPos: 0,
  });

  useEffect(() => { pausedRef.current = paused; }, [paused]);

  // Build a 3× strip so the loop never shows a gap regardless of viewport width
  const strip = useMemo(() => [...items, ...items, ...items], [items]);
  const oneW  = items.length * SLOT; // width of one full copy

  useEffect(() => {
    // Start at the middle copy so we can scroll both directions without hitting an edge
    posRef.current = oneW;

    function tick() {
      if (!pausedRef.current) {
        posRef.current += SPEED * direction;
        // Seamless wrap — always stay in the middle copy range
        if (posRef.current > oneW * 2) posRef.current -= oneW;
        if (posRef.current < 0)        posRef.current += oneW;
      }
      if (trackRef.current) {
        trackRef.current.style.transform = `translateX(${-posRef.current}px)`;
      }
      rafRef.current = requestAnimationFrame(tick);
    }
    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [items, direction, oneW]);

  // ── Drag handlers ──
  const startDrag = useCallback((clientX: number) => {
    dragRef.current = { active: true, startX: clientX, startPos: posRef.current };
  }, []);
  const moveDrag = useCallback((clientX: number) => {
    if (!dragRef.current.active) return;
    const dx = clientX - dragRef.current.startX;
    let next = dragRef.current.startPos - dx;
    // Wrap
    if (next > oneW * 2) next -= oneW;
    if (next < 0)        next += oneW;
    posRef.current = next;
    if (trackRef.current) trackRef.current.style.transform = `translateX(${-next}px)`;
  }, [oneW]);
  const endDrag = useCallback(() => { dragRef.current.active = false; }, []);

  return (
    <div
      className="overflow-hidden w-full cursor-grab active:cursor-grabbing"
      onMouseDown={(e) => startDrag(e.clientX)}
      onMouseMove={(e) => moveDrag(e.clientX)}
      onMouseUp={endDrag}
      onMouseLeave={endDrag}
      onTouchStart={(e) => startDrag(e.touches[0].clientX)}
      onTouchMove={(e) => moveDrag(e.touches[0].clientX)}
      onTouchEnd={endDrag}
    >
      {/* Track — translateX driven by RAF, width = 3× strip */}
      <div
        ref={trackRef}
        className="flex will-change-transform"
        style={{ gap: GAP, width: strip.length * SLOT }}
      >
        {strip.map((item, idx) => (
          <div
            key={`${item.id}-${idx}`}
            className="flex-shrink-0 relative group overflow-hidden rounded-2xl shadow-md hover:shadow-xl transition-shadow cursor-pointer"
            style={{ width: CARD_W, height: 210 }}
            onClick={() => onOpen(idx % items.length)}
          >
            <img src={item.img} alt="" loading="lazy"
              className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110" />

            {item.before && (
              <div className="absolute top-3 left-3 z-10 px-2 py-1 bg-[#10B65A] text-white text-[9px] font-bold tracking-widest uppercase rounded-lg">
                Avant / Après
              </div>
            )}
            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-all duration-300 flex items-center justify-center z-10">
              <ZoomIn size={22} className="text-white opacity-0 group-hover:opacity-100 transition-all scale-90 group-hover:scale-100" />
            </div>
            <div className="absolute bottom-0 left-0 right-0 p-3 bg-gradient-to-t from-black/70 to-transparent z-10 translate-y-full group-hover:translate-y-0 transition-transform duration-300">
              <p className="text-[#10B65A] text-[10px] font-semibold uppercase tracking-wider">
                {filterLabels[item.cat] ?? filterLabels[0]}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Main Gallery ──────────────────────────────────────────────────────────────
export default function Gallery() {
  const { t }             = useLang();
  const [filter, setFilter]     = useState(0);
  const [lightbox, setLightbox] = useState<number | null>(null);
  const [paused, setPaused]     = useState(false);

  // "Tous" = filter 0 → full carousel
  // specific filter → 2×2 grid of exactly 4 photos
  const filtered = useMemo(
    () => filter === 0 ? ALL_ITEMS : ALL_ITEMS.filter(i => i.cat === filter),
    [filter]
  );

  const isTous    = filter === 0;
  const isPaused  = paused || lightbox !== null || !isTous;

  const handleFilter = (idx: number) => {
    setFilter(idx);
    setPaused(false); // state-driven pause via isTous
    setLightbox(null);
  };

  const openLightbox  = (idx: number) => setLightbox(idx);
  const closeLightbox = () => setLightbox(null);
  const lbPrev = () => setLightbox(p => p !== null ? (p - 1 + filtered.length) % filtered.length : null);
  const lbNext = () => setLightbox(p => p !== null ? (p + 1) % filtered.length : null);

  return (
    <section id="galerie" className="section-y bg-[#f8f8f8]">
      <div className="max-w-[1400px] mx-auto px-6 lg:px-10">
        <SectionHeader tag={t.gallery.tag} title={t.gallery.title} subtitle={t.gallery.subtitle} />

        {/* Filters */}
        <div className="flex flex-wrap justify-center gap-2 mb-10">
          {t.gallery.filters.map((label, i) => (
            <button key={label} onClick={() => handleFilter(i)}
              className={`px-5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                filter === i
                  ? "bg-[#10B65A] text-white shadow-lg shadow-[#10B65A]/20"
                  : "bg-white text-gray-600 border border-gray-200 hover:border-[#10B65A]/30 hover:text-[#10B65A]"
              }`}>
              {label}
            </button>
          ))}
        </div>

        {/* ── Tous: two-row infinite carousel ── */}
        {isTous && (
          <div
            className="flex flex-col gap-4"
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onTouchStart={() => setPaused(true)}
            onTouchEnd={() => setPaused(false)}
          >
            <InfiniteRow
              items={ALL_ITEMS}
              direction={1}
              paused={isPaused}
              onOpen={openLightbox}
              filterLabels={t.gallery.filters}
            />
            <InfiniteRow
              items={ALL_ITEMS}
              direction={-1}
              paused={isPaused}
              onOpen={openLightbox}
              filterLabels={t.gallery.filters}
            />
          </div>
        )}

        {/* ── Specific filter: 2×2 grid of exactly 4 photos ── */}
        {!isTous && (
          <motion.div
            key={filter}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.38 }}
            className="grid grid-cols-2 gap-4 max-w-2xl mx-auto"
          >
            {filtered.slice(0, 4).map((item, idx) => (
              <div key={item.id}
                className="relative group overflow-hidden rounded-2xl shadow-lg hover:shadow-xl cursor-pointer transition-shadow"
                style={{ height: 260 }}
                onClick={() => openLightbox(idx)}
              >
                <img src={item.img} alt="" loading="lazy"
                  className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110" />

                {item.before && (
                  <div className="absolute top-3 left-3 z-10 px-2 py-1 bg-[#10B65A] text-white text-[9px] font-bold tracking-widest uppercase rounded-lg">
                    Avant / Après
                  </div>
                )}
                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-all duration-300 flex items-center justify-center z-10">
                  <ZoomIn size={24} className="text-white opacity-0 group-hover:opacity-100 transition-all" />
                </div>
              </div>
            ))}
          </motion.div>
        )}
      </div>

      {/* Lightbox */}
      <AnimatePresence>
        {lightbox !== null && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            className="fixed inset-0 z-[60] bg-black/96 flex items-center justify-center"
            onClick={closeLightbox}
          >
            <button onClick={closeLightbox}
              className="absolute top-5 right-5 w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white z-10">
              <X size={20} />
            </button>
            <button onClick={(e) => { e.stopPropagation(); lbPrev(); }}
              className="absolute left-4 md:left-8 w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white z-10">
              <ChevronLeft size={20} />
            </button>
            <button onClick={(e) => { e.stopPropagation(); lbNext(); }}
              className="absolute right-4 md:right-8 w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white z-10">
              <ChevronRight size={20} />
            </button>
            <motion.img
              key={lightbox}
              initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }} transition={{ duration: 0.28 }}
              src={filtered[lightbox % filtered.length].img} alt=""
              className="max-w-[90vw] max-h-[86vh] object-contain rounded-2xl"
              onClick={(e) => e.stopPropagation()}
            />
            <div className="absolute bottom-6 left-1/2 -translate-x-1/2 text-white/40 text-sm">
              {(lightbox % filtered.length) + 1} / {filtered.length}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
