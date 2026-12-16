import { useMemo, useState } from 'react';
import { Plus, RotateCw, Trash2, Heart } from 'lucide-react';
import { DateIdea } from '../data/keepsakeDefaults';

interface DateNightWheelSectionProps {
  ideas: DateIdea[];
  canManage: boolean;
  onAddIdea: (idea: DateIdea) => void;
  onDeleteIdea: (id: string) => void;
}

const SLICE_COLORS = [
  { fill: '#FCE7F3', text: '#831843' },
  { fill: '#FBCFE8', text: '#831843' },
  { fill: '#FFF1F2', text: '#9F1239' },
  { fill: '#F9A8D4', text: '#500724' },
];

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeSlice(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y} Z`;
}

export function DateNightWheelSection({
  ideas,
  canManage,
  onAddIdea,
  onDeleteIdea,
}: DateNightWheelSectionProps) {
  const [rotation, setRotation] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [selectedIdea, setSelectedIdea] = useState<DateIdea | null>(null);

  // Admin add form
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState('Romantic Evening');
  const [newNote, setNewNote] = useState('');

  const safeIdeas = useMemo(
    () =>
      ideas.length > 0
        ? ideas
        : [
            {
              id: 'fallback-1',
              title: 'Candlelit Dinner',
              category: 'Romantic',
              note: 'Add more date ideas on the right to customize your wheel.',
            },
          ],
    [ideas]
  );

  const sliceAngle = 360 / safeIdeas.length;

  const handleSpin = () => {
    if (isSpinning || safeIdeas.length === 0) return;
    setIsSpinning(true);
    setSelectedIdea(null);

    const chosenIndex = Math.floor(Math.random() * safeIdeas.length);
    const chosenCenterAngle = chosenIndex * sliceAngle + sliceAngle / 2;
    // Align chosen slice center to 0deg (top pointer)
    const targetRemainder = (360 - chosenCenterAngle) % 360;
    const currentMod = ((rotation % 360) + 360) % 360;
    const deltaToTarget = (targetRemainder - currentMod + 360) % 360;
    const extraSpins = 5 * 360;
    const nextRotation = rotation + extraSpins + deltaToTarget;

    setRotation(nextRotation);
    window.setTimeout(() => {
      setIsSpinning(false);
      setSelectedIdea(safeIdeas[chosenIndex]);
    }, 3250);
  };

  const handleCreateIdea = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    onAddIdea({
      id: `date-${Date.now()}`,
      title: newTitle.trim().slice(0, 80),
      category: newCategory.trim().slice(0, 40) || 'Romantic',
      note: newNote.trim().slice(0, 300) || 'A special evening together.',
    });
    setNewTitle('');
    setNewNote('');
  };

  return (
    <section
      id="date-wheel"
      className="mx-auto max-w-6xl px-4 sm:px-6 py-12 lg:py-16 border-t border-[rgba(190,24,93,0.1)]"
    >
      <div className="mb-10 max-w-2xl">
        <p className="text-xs font-medium tracking-wide text-[#BE185D] mb-2">
          Interactive Date Picker · Spin Together
        </p>
        <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#1F171A] text-balance">
          Date Night Idea Wheel
        </h2>
        <p className="mt-3 text-base text-[#6E5B62] leading-relaxed">
          Cannot decide what to do tonight? Spin the wheel to pick a romantic activity together, or add your own favorite ideas.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Spinning Wheel & Result */}
        <div className="lg:col-span-6 bg-white border border-[rgba(190,24,93,0.14)] rounded-2xl p-6 sm:p-8 flex flex-col items-center">
          {/* Top Pointer Indicator */}
          <div className="relative w-full max-w-[360px] flex flex-col items-center">
            <div className="z-20 -mb-3" aria-hidden="true">
              <svg width="28" height="24" viewBox="0 0 28 24">
                <path d="M14 24L2 2h24L14 24z" fill="#BE185D" stroke="#FFFFFF" strokeWidth="2" />
              </svg>
            </div>

            <div className="relative w-full aspect-square">
              <svg
                viewBox="0 0 400 400"
                className="w-full h-full drop-shadow-[0_14px_30px_rgba(190,24,93,0.12)]"
                style={{
                  transform: `rotate(${rotation}deg)`,
                  transition: isSpinning
                    ? 'transform 3.2s cubic-bezier(0.16, 1, 0.3, 1)'
                    : 'none',
                }}
                role="img"
                aria-label="Date Night Idea Wheel"
              >
                <circle cx="200" cy="200" r="196" fill="#FFFFFF" stroke="#BE185D" strokeWidth="4" />
                {safeIdeas.map((idea, idx) => {
                  const startAngle = idx * sliceAngle;
                  const endAngle = (idx + 1) * sliceAngle;
                  const midAngle = startAngle + sliceAngle / 2;
                  const palette = SLICE_COLORS[idx % SLICE_COLORS.length];
                  const labelRadius = 118;
                  const labelPos = polarToCartesian(200, 200, labelRadius, midAngle);
                  const shortTitle =
                    idea.title.length > 18 ? `${idea.title.slice(0, 16)}…` : idea.title;

                  return (
                    <g key={idea.id}>
                      <path
                        d={describeSlice(200, 200, 190, startAngle, endAngle)}
                        fill={palette.fill}
                        stroke="#FFFFFF"
                        strokeWidth="2"
                      />
                      <text
                        x={labelPos.x}
                        y={labelPos.y}
                        fill={palette.text}
                        fontSize={safeIdeas.length > 10 ? '10' : '11.5'}
                        fontWeight="600"
                        fontFamily="Plus Jakarta Sans, sans-serif"
                        textAnchor="middle"
                        dominantBaseline="middle"
                        transform={`rotate(${midAngle - 90}, ${labelPos.x}, ${labelPos.y})`}
                      >
                        {shortTitle}
                      </text>
                    </g>
                  );
                })}
                <circle cx="200" cy="200" r="34" fill="#BE185D" stroke="#FFFFFF" strokeWidth="4" />
              </svg>

              {/* Center Spin Button */}
              <button
                type="button"
                onClick={handleSpin}
                disabled={isSpinning}
                aria-label="Spin the Date Night Wheel"
                className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-16 h-16 rounded-full bg-[#BE185D] text-white font-semibold text-xs flex flex-col items-center justify-center hover:bg-[#9D174D] transition-colors cursor-pointer disabled:opacity-75"
              >
                <RotateCw className={`w-4 h-4 mb-0.5 ${isSpinning ? 'animate-spin' : ''}`} />
                <span>{isSpinning ? '...' : 'Spin'}</span>
              </button>
            </div>
          </div>

          <div className="mt-6 w-full">
            <button
              type="button"
              onClick={handleSpin}
              disabled={isSpinning}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold rounded-xl bg-[#BE185D] text-white hover:bg-[#9D174D] transition-colors cursor-pointer disabled:opacity-60"
            >
              <RotateCw className="w-4 h-4" />
              {isSpinning ? 'Choosing Your Date...' : 'Spin for Tonight’s Date'}
            </button>
          </div>

          {selectedIdea && (
            <div className="mt-5 w-full rounded-xl bg-[#FFF5F7] border border-[rgba(190,24,93,0.18)] p-5 text-center">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#BE185D] mb-1">
                <Heart className="w-3.5 h-3.5 fill-[#F472B6]" />
                <span>Tonight’s Pick · {selectedIdea.category}</span>
              </div>
              <h3 className="font-display text-2xl font-semibold text-[#1F171A]">
                {selectedIdea.title}
              </h3>
              <p className="mt-1.5 text-sm text-[#6E5B62] leading-relaxed">
                {selectedIdea.note}
              </p>
            </div>
          )}
        </div>

        {/* Right: Manage Wheel Ideas */}
        <div className="lg:col-span-6 bg-white border border-[rgba(190,24,93,0.14)] rounded-2xl p-6 sm:p-8 space-y-5">
          <div>
            <h3 className="font-display text-2xl font-semibold text-[#1F171A]">
              Activities on the Wheel ({safeIdeas.length})
            </h3>
            <p className="text-sm text-[#6E5B62] mt-1">
              Both admins can add new romantic ideas or remove items anytime.
            </p>
          </div>

          {canManage && (
            <form
              onSubmit={handleCreateIdea}
              className="rounded-xl bg-[#FFF5F7] border border-[rgba(190,24,93,0.14)] p-4 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  maxLength={80}
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="New date idea (e.g. Rooftop Tea)"
                  aria-label="Date idea title"
                  className="px-3 py-2 text-sm rounded-lg border border-[rgba(190,24,93,0.18)] bg-white text-[#1F171A] focus:outline-none focus:ring-2 focus:ring-[#F472B6]"
                />
                <input
                  type="text"
                  maxLength={40}
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  placeholder="Category (e.g. Outdoors)"
                  aria-label="Date idea category"
                  className="px-3 py-2 text-sm rounded-lg border border-[rgba(190,24,93,0.18)] bg-white text-[#1F171A] focus:outline-none focus:ring-2 focus:ring-[#F472B6]"
                />
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  maxLength={300}
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                  placeholder="Short plan or note for this date"
                  aria-label="Date idea description"
                  className="flex-1 px-3 py-2 text-sm rounded-lg border border-[rgba(190,24,93,0.18)] bg-white text-[#1F171A] focus:outline-none focus:ring-2 focus:ring-[#F472B6]"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#BE185D] text-white hover:bg-[#9D174D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Idea
                </button>
              </div>
            </form>
          )}

          <div className="divide-y divide-[rgba(190,24,93,0.1)] max-h-[380px] overflow-y-auto pr-1">
            {safeIdeas.map((idea) => (
              <div
                key={idea.id}
                className="py-3 flex items-start justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-xs text-[#BE185D] font-medium">{idea.category}</div>
                  <div className="text-sm font-semibold text-[#1F171A]">{idea.title}</div>
                  <p className="text-xs text-[#6E5B62] mt-0.5">{idea.note}</p>
                </div>
                {canManage && safeIdeas.length > 2 && (
                  <button
                    type="button"
                    onClick={() => onDeleteIdea(idea.id)}
                    aria-label={`Remove ${idea.title}`}
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-[#6E5B62] hover:text-[#BE185D] hover:bg-[#FFF5F7] shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
