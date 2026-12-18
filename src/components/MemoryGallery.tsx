import { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Heart,
  ImagePlus,
  X,
  Edit3,
  Check,
  Trash2,
  Star,
} from 'lucide-react';
import { MemoryCategory, MemoryPhoto, resolveAssetUrl } from '../data/keepsakeDefaults';

interface MemoryGalleryProps {
  memories: MemoryPhoto[];
  heroMemoryId?: string;
  readOnlyMode?: boolean;
  onAddMemory: (memory: MemoryPhoto) => void;
  onUpdateMemory: (id: string, patch: Partial<MemoryPhoto>) => void;
  onDeleteMemory?: (id: string) => void;
  onSetHeroMemory?: (id: string) => void;
}

const CATEGORIES: ('All' | MemoryCategory)[] = ['All', 'Together', 'Celebrations', 'Portraits'];

function ResilientImage({
  src,
  alt,
  className,
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const resolvedSrc = resolveAssetUrl(src);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#FFF5F7] to-[#FCE7F3] text-[#BE185D] p-6 text-center ${className ?? ''}`}
      >
        <Heart className="w-7 h-7 mb-2 opacity-70" />
        <span className="font-display text-lg font-semibold text-[#1F171A]">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function MemoryGallery({
  memories,
  heroMemoryId,
  readOnlyMode = false,
  onAddMemory,
  onUpdateMemory,
  onDeleteMemory,
  onSetHeroMemory,
}: MemoryGalleryProps) {
  const [filter, setFilter] = useState<'All' | MemoryCategory>('All');
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [editingCaption, setEditingCaption] = useState(false);
  const [captionDraft, setCaptionDraft] = useState('');
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const visibleMemories =
    filter === 'All' ? memories : memories.filter((m) => m.category === filter);

  const activePhoto = lightboxIdx !== null ? visibleMemories[lightboxIdx] ?? null : null;

  useEffect(() => {
    if (activePhoto) {
      setCaptionDraft(activePhoto.caption);
      setEditingCaption(false);
    }
  }, [activePhoto]);

  useEffect(() => {
    if (lightboxIdx === null) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxIdx(null);
      } else if (e.key === 'ArrowRight') {
        setLightboxIdx((prev) =>
          prev === null ? null : (prev + 1) % visibleMemories.length
        );
      } else if (e.key === 'ArrowLeft') {
        setLightboxIdx((prev) =>
          prev === null
            ? null
            : (prev - 1 + visibleMemories.length) % visibleMemories.length
        );
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [lightboxIdx, visibleMemories.length]);

  const handleUploadPhoto = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      const rawUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!rawUrl) return;
      const img = new Image();
      img.onload = () => {
        const maxDim = 1200;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        const compressed = ctx ? (ctx.drawImage(img, 0, 0, w, h), canvas.toDataURL('image/jpeg', 0.82)) : rawUrl;
        onAddMemory({
          id: `mem-${Date.now()}`,
          src: compressed.length <= 580000 ? compressed : rawUrl.slice(0, 580000),
          title: file.name.replace(/\.[^/.]+$/, '') || 'New Shared Memory',
          caption: 'Added to our pink swan keepsake.',
          dateLabel: new Date().toLocaleDateString(undefined, {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          }),
          category: filter === 'All' ? 'Together' : filter,
        });
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  };

  return (
    <section
      id="memories"
      className="mx-auto max-w-6xl px-4 sm:px-6 py-12 lg:py-16 border-t border-[rgba(190,24,93,0.1)]"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
        <div className="max-w-xl">
          <p className="text-xs font-medium tracking-wide text-[#BE185D] mb-2">
            Our Shared Moments · {memories.length} Photographs
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#1F171A] text-balance">
            Every Frame Holds a Memory
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Interactive Category Filter Segmented Control */}
          <div className="flex items-center gap-1 p-1 bg-[#FFF5F7] rounded-xl border border-[rgba(190,24,93,0.1)]">
            {CATEGORIES.map((cat) => {
              const active = filter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setFilter(cat);
                    setLightboxIdx(null);
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white text-[#BE185D] shadow-xs'
                      : 'text-[#6E5B62] hover:text-[#1F171A]'
                  }`}
                >
                  {cat === 'All' ? 'All Moments' : cat}
                </button>
              );
            })}
          </div>

          {!readOnlyMode && (
            <>
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  handleUploadPhoto(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-xl border border-[rgba(190,24,93,0.2)] bg-white text-[#1F171A] hover:bg-[#FFF5F7] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ImagePlus className="w-3.5 h-3.5 text-[#BE185D]" />
                Add Photo
              </button>
            </>
          )}
        </div>
      </div>

      {/* Editorial Masonry Photo Grid */}
      <div className="columns-1 sm:columns-2 lg:columns-3 gap-5 space-y-5">
        {visibleMemories.map((memory, idx) => (
          <figure
            key={memory.id}
            onClick={() => setLightboxIdx(idx)}
            className="break-inside-avoid bg-white border border-[rgba(190,24,93,0.12)] rounded-2xl overflow-hidden cursor-pointer group transition-transform duration-200 hover:-translate-y-0.5"
          >
            <div className="overflow-hidden bg-[#FFF5F7]">
              <ResilientImage
                src={memory.src}
                alt={memory.title}
                className="w-full h-auto object-cover block transition-transform duration-300 group-hover:scale-[1.02]"
              />
            </div>
            <figcaption className="p-4 sm:p-5">
              <div className="flex items-center gap-2 text-xs text-[#6E5B62] mb-1">
                <span>{memory.dateLabel}</span>
                <span aria-hidden="true">·</span>
                <span>{memory.category}</span>
                {heroMemoryId === memory.id && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-[#BE185D]">Hero Cover</span>
                  </>
                )}
              </div>
              <h3 className="font-display text-xl font-semibold text-[#1F171A] leading-snug">
                {memory.title}
              </h3>
              <p className="mt-1.5 text-sm text-[#6E5B62] leading-relaxed">
                {memory.caption}
              </p>
            </figcaption>
          </figure>
        ))}
      </div>

      {/* Fullscreen Lightbox Modal */}
      {activePhoto && lightboxIdx !== null && (
        <div
          className="fixed inset-0 z-50 bg-[#140D10]/90 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6"
          onClick={(e) => {
            if (e.target === e.currentTarget) setLightboxIdx(null);
          }}
          role="dialog"
          aria-modal="true"
          aria-label={activePhoto.title}
        >
          <div className="relative w-full max-w-4xl bg-white rounded-2xl overflow-hidden border border-[rgba(190,24,93,0.2)]">
            <button
              type="button"
              onClick={() => setLightboxIdx(null)}
              aria-label="Close photo viewer"
              className="absolute top-3 right-3 z-10 w-10 h-10 rounded-full bg-black/65 text-white flex items-center justify-center hover:bg-black transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="relative bg-[#140D10] flex items-center justify-center">
              <ResilientImage
                src={activePhoto.src}
                alt={activePhoto.title}
                className="w-full max-h-[68vh] object-contain"
              />

              {visibleMemories.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxIdx(
                        (lightboxIdx - 1 + visibleMemories.length) % visibleMemories.length
                      )
                    }
                    aria-label="Previous photo"
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxIdx((lightboxIdx + 1) % visibleMemories.length)
                    }
                    aria-label="Next photo"
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black transition-colors cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>

            <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 text-xs text-[#6E5B62]">
                  <span>{activePhoto.dateLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activePhoto.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {lightboxIdx + 1} / {visibleMemories.length}
                  </span>
                </div>
                <h3 className="font-display text-2xl font-semibold text-[#1F171A] mt-1">
                  {activePhoto.title}
                </h3>

                {editingCaption ? (
                  <div className="mt-2 flex gap-2">
                    <input
                      type="text"
                      value={captionDraft}
                      onChange={(e) => setCaptionDraft(e.target.value)}
                      className="flex-1 px-3 py-2 text-sm rounded-lg border border-[rgba(190,24,93,0.22)] text-[#1F171A] focus:outline-none focus:ring-2 focus:ring-[#F472B6]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateMemory(activePhoto.id, { caption: captionDraft });
                        setEditingCaption(false);
                      }}
                      className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold rounded-lg bg-[#BE185D] text-white cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" /> Save
                    </button>
                  </div>
                ) : (
                  <p className="mt-1 text-sm text-[#6E5B62] leading-relaxed">
                    {activePhoto.caption}
                  </p>
                )}
              </div>

              {!readOnlyMode && !editingCaption && (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {onSetHeroMemory && (
                    <button
                      type="button"
                      onClick={() => onSetHeroMemory(activePhoto.id)}
                      disabled={heroMemoryId === activePhoto.id}
                      className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer disabled:cursor-default ${
                        heroMemoryId === activePhoto.id
                          ? 'border-[#BE185D] bg-[#FFF5F7] text-[#BE185D]'
                          : 'border-[rgba(190,24,93,0.2)] text-[#1F171A] hover:bg-[#FFF5F7]'
                      }`}
                    >
                      <Star
                        className={`w-3.5 h-3.5 ${
                          heroMemoryId === activePhoto.id ? 'fill-[#F472B6] text-[#BE185D]' : 'text-[#BE185D]'
                        }`}
                      />
                      {heroMemoryId === activePhoto.id ? 'Hero Cover' : 'Set as Cover'}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setEditingCaption(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[rgba(190,24,93,0.2)] text-[#BE185D] hover:bg-[#FFF5F7] transition-colors cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Edit Caption
                  </button>

                  {onDeleteMemory && memories.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        const targetId = activePhoto.id;
                        setLightboxIdx(null);
                        onDeleteMemory(targetId);
                      }}
                      aria-label={`Delete ${activePhoto.title}`}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[rgba(190,24,93,0.2)] text-[#6E5B62] hover:text-[#BE185D] hover:bg-[#FFF5F7] transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
