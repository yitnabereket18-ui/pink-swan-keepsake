import { useState } from 'react';
import { Heart, Plus, StickyNote, Trash2 } from 'lucide-react';
import { LoveNote, LoveNoteColor } from '../data/keepsakeDefaults';

interface LoveNotesWallSectionProps {
  notes: LoveNote[];
  currentUserEmail: string;
  onAddNote: (note: LoveNote) => void;
  onDeleteNote: (id: string) => void;
}

const PASTEL_STYLES: Record<
  LoveNoteColor,
  { label: string; cardBg: string; border: string; swatch: string; accent: string }
> = {
  blush: {
    label: 'Rose Blush',
    cardBg: 'bg-[#FFF1F5]',
    border: 'border-[rgba(219,39,119,0.22)]',
    swatch: 'bg-[#FBCFE8]',
    accent: 'text-[#BE185D]',
  },
  cream: {
    label: 'Warm Butter',
    cardBg: 'bg-[#FEFCE8]',
    border: 'border-[rgba(202,138,4,0.24)]',
    swatch: 'bg-[#FEF08A]',
    accent: 'text-[#A16207]',
  },
  lavender: {
    label: 'Soft Lavender',
    cardBg: 'bg-[#F5F3FF]',
    border: 'border-[rgba(124,58,237,0.2)]',
    swatch: 'bg-[#DDD6FE]',
    accent: 'text-[#6D28D9]',
  },
  peach: {
    label: 'Apricot Peach',
    cardBg: 'bg-[#FFF7ED]',
    border: 'border-[rgba(234,88,12,0.2)]',
    swatch: 'bg-[#FED7AA]',
    accent: 'text-[#C2410C]',
  },
  mint: {
    label: 'Sage Mint',
    cardBg: 'bg-[#ECFDF5]',
    border: 'border-[rgba(5,150,105,0.2)]',
    swatch: 'bg-[#A7F3D0]',
    accent: 'text-[#047857]',
  },
};

const COLOR_ORDER: LoveNoteColor[] = ['blush', 'cream', 'lavender', 'peach', 'mint'];

function formatAuthorName(email: string): string {
  const lower = email.trim().toLowerCase();
  if (lower.startsWith('yitna')) return 'Yitna';
  if (lower.startsWith('bruktawit')) return 'Bruktawit';
  return lower.split('@')[0] || 'Love Note';
}

export function LoveNotesWallSection({
  notes,
  currentUserEmail,
  onAddNote,
  onDeleteNote,
}: LoveNotesWallSectionProps) {
  const [message, setMessage] = useState('');
  const [selectedColor, setSelectedColor] = useState<LoveNoteColor>('blush');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = message.trim();
    if (!trimmed) return;

    const todayLabel = new Date().toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });

    onAddNote({
      id: `note-${Date.now()}`,
      authorEmail: currentUserEmail.toLowerCase(),
      message: trimmed.slice(0, 500),
      color: selectedColor,
      dateLabel: todayLabel,
    });
    setMessage('');
  };

  return (
    <section
      id="love-notes"
      className="mx-auto max-w-6xl px-4 sm:px-6 py-12 lg:py-16 border-t border-[rgba(190,24,93,0.1)]"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
        <div className="max-w-2xl">
          <p className="text-xs font-medium tracking-wide text-[#BE185D] mb-2">
            Love Notes Wall · {notes.length} Sticky Notes
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#1F171A] text-balance">
            Little Notes &amp; Love Confessions
          </h2>
          <p className="mt-3 text-base text-[#6E5B62] leading-relaxed">
            Pin spontaneous reminders, sweet confessions, and everyday notes in your favorite pastel colors.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Compose Sticky Note Card */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-4 bg-white border border-[rgba(190,24,93,0.14)] rounded-2xl p-6 space-y-4"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-[#1F171A]">
            <StickyNote className="w-4 h-4 text-[#BE185D]" />
            <span>Pin a New Love Note</span>
          </div>

          <div>
            <label htmlFor="love-note-text" className="sr-only">
              Write your love note
            </label>
            <textarea
              id="love-note-text"
              rows={4}
              maxLength={500}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Write something sweet, funny, or unforgettable for us to find later..."
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[rgba(190,24,93,0.18)] bg-[#FDFBF9] text-[#1F171A] placeholder:text-[#9A848C] focus:outline-none focus:ring-2 focus:ring-[#F472B6] resize-none"
            />
            <div className="mt-1 flex items-center justify-between text-[11px] text-[#6E5B62]">
              <span>Posting as {formatAuthorName(currentUserEmail)}</span>
              <span className="tabular-nums">{message.length}/500</span>
            </div>
          </div>

          <div>
            <div className="text-xs font-semibold text-[#1F171A] mb-2">Pastel Paper Color</div>
            <div className="flex items-center gap-2.5">
              {COLOR_ORDER.map((colorKey) => {
                const palette = PASTEL_STYLES[colorKey];
                const isSelected = selectedColor === colorKey;
                return (
                  <button
                    key={colorKey}
                    type="button"
                    onClick={() => setSelectedColor(colorKey)}
                    aria-label={palette.label}
                    title={palette.label}
                    aria-pressed={isSelected}
                    className={`w-8 h-8 rounded-full ${palette.swatch} border transition-transform cursor-pointer ${
                      isSelected
                        ? 'border-[#BE185D] ring-2 ring-[#F472B6]/40 scale-110'
                        : 'border-black/15 hover:scale-105'
                    }`}
                  />
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={!message.trim()}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl bg-[#BE185D] text-white hover:bg-[#9D174D] disabled:opacity-50 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Pin to Love Wall
          </button>
        </form>

        {/* Sticky Notes Grid */}
        <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {notes.map((note, idx) => {
            const palette = PASTEL_STYLES[note.color] ?? PASTEL_STYLES.blush;
            const tiltClass =
              idx % 3 === 0 ? 'sm:-rotate-1' : idx % 3 === 1 ? 'sm:rotate-1' : 'sm:rotate-0';
            return (
              <article
                key={note.id}
                className={`relative rounded-2xl border p-5 flex flex-col justify-between gap-4 transition-transform hover:rotate-0 ${palette.cardBg} ${palette.border} ${tiltClass}`}
              >
                {/* Tiny decorative top pin */}
                <div className="flex items-start justify-between gap-3">
                  <Heart className={`w-4 h-4 shrink-0 fill-current ${palette.accent} opacity-75`} />
                  <button
                    type="button"
                    onClick={() => onDeleteNote(note.id)}
                    aria-label="Delete love note"
                    className="w-7 h-7 rounded-lg flex items-center justify-center text-[#6E5B62] hover:text-[#BE185D] hover:bg-white/70 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <p className="font-display text-xl leading-snug text-[#1F171A] whitespace-pre-wrap">
                  “{note.message}”
                </p>

                <div className="pt-2 border-t border-black/8 flex items-center justify-between text-xs text-[#6E5B62]">
                  <span className={`font-semibold ${palette.accent}`}>
                    {formatAuthorName(note.authorEmail)}
                  </span>
                  <span>{note.dateLabel}</span>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
