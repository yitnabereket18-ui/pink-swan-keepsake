import { useState } from 'react';
import { Award, CheckCircle2, Heart, Plus, RotateCcw, Trash2, XCircle } from 'lucide-react';
import { QuizQuestion, QuizStats } from '../data/keepsakeDefaults';

interface CoupleQuizSectionProps {
  questions: QuizQuestion[];
  quizStats: QuizStats;
  canManage: boolean;
  onAddQuestion: (q: QuizQuestion) => void;
  onDeleteQuestion: (id: string) => void;
  onRecordQuizAttempt: (scorePct: number) => void;
  onResetQuizStats: () => void;
}

export function CoupleQuizSection({
  questions,
  quizStats,
  canManage,
  onAddQuestion,
  onDeleteQuestion,
  onRecordQuizAttempt,
  onResetQuizStats,
}: CoupleQuizSectionProps) {
  const [mode, setMode] = useState<'play' | 'manage'>('play');
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);

  // Admin question builder state
  const [prompt, setPrompt] = useState('');
  const [optA, setOptA] = useState('');
  const [optB, setOptB] = useState('');
  const [optC, setOptC] = useState('');
  const [optD, setOptD] = useState('');
  const [correctIdx, setCorrectIdx] = useState(0);
  const [revealNote, setRevealNote] = useState('');

  const safeQuestions = questions;
  const activeQ = safeQuestions[currentIdx] ?? null;

  const handleSelectOption = (idx: number) => {
    if (selectedOpt !== null || !activeQ) return;
    setSelectedOpt(idx);
    if (idx === activeQ.correctIndex) {
      setScore((prev) => prev + 1);
    }
  };

  const handleNext = () => {
    if (currentIdx + 1 >= safeQuestions.length) {
      const pct = safeQuestions.length > 0 ? Math.round((score / safeQuestions.length) * 100) : 0;
      setFinished(true);
      onRecordQuizAttempt(pct);
    } else {
      setCurrentIdx((prev) => prev + 1);
      setSelectedOpt(null);
    }
  };

  const handleRestart = () => {
    setCurrentIdx(0);
    setSelectedOpt(null);
    setScore(0);
    setFinished(false);
  };

  const handleCreateQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    const rawOpts = [optA, optB, optC, optD].map((s) => s.trim()).filter(Boolean);
    if (!prompt.trim() || rawOpts.length < 2) return;
    const boundedCorrect = Math.min(correctIdx, rawOpts.length - 1);
    onAddQuestion({
      id: `quiz-${Date.now()}`,
      question: prompt.trim().slice(0, 240),
      options: rawOpts.map((o) => o.slice(0, 120)),
      correctIndex: boundedCorrect,
      revealNote: revealNote.trim().slice(0, 300) || 'A favorite memory between us.',
    });
    setPrompt('');
    setOptA('');
    setOptB('');
    setOptC('');
    setOptD('');
    setCorrectIdx(0);
    setRevealNote('');
  };

  const scorePct =
    safeQuestions.length > 0 ? Math.round((score / safeQuestions.length) * 100) : 0;

  return (
    <section
      id="couple-quiz"
      className="mx-auto max-w-6xl px-4 sm:px-6 py-12 lg:py-16 border-t border-[rgba(190,24,93,0.1)]"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
        <div className="max-w-2xl">
          <p className="text-xs font-medium tracking-wide text-[#BE185D] mb-2">
            Couple Trivia · Shared Memories Test
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#1F171A] text-balance">
            How Well Do You Know Us?
          </h2>
          <p className="mt-3 text-base text-[#6E5B62] leading-relaxed">
            Test how closely we remember our favorite little moments, or add custom questions for each other.
          </p>
        </div>

        {canManage && (
          <div className="flex items-center gap-1 p-1 bg-[#FFF5F7] rounded-xl border border-[rgba(190,24,93,0.12)] shrink-0">
            <button
              type="button"
              onClick={() => setMode('play')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'play'
                  ? 'bg-white text-[#BE185D] shadow-xs'
                  : 'text-[#6E5B62] hover:text-[#1F171A]'
              }`}
            >
              Play Quiz
            </button>
            <button
              type="button"
              onClick={() => setMode('manage')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'manage'
                  ? 'bg-white text-[#BE185D] shadow-xs'
                  : 'text-[#6E5B62] hover:text-[#1F171A]'
              }`}
            >
              Manage Questions ({safeQuestions.length})
            </button>
          </div>
        )}
      </div>

      <div className="mb-8 rounded-2xl bg-[#FFF5F7]/70 border border-[rgba(190,24,93,0.14)] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="grid grid-cols-3 gap-6 sm:gap-10">
          <div>
            <div className="text-xs text-[#6E5B62]">Quiz Attempts</div>
            <div className="font-display text-2xl sm:text-3xl font-semibold text-[#1F171A] tabular-nums mt-0.5">
              {quizStats.attempts}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#6E5B62]">Average Score</div>
            <div className="font-display text-2xl sm:text-3xl font-semibold text-[#BE185D] tabular-nums mt-0.5">
              {quizStats.attempts > 0
                ? `${Math.round(quizStats.totalScorePct / quizStats.attempts)}%`
                : '—'}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#6E5B62]">Latest Score</div>
            <div className="font-display text-2xl sm:text-3xl font-semibold text-[#1F171A] tabular-nums mt-0.5">
              {quizStats.lastScorePct !== null ? `${quizStats.lastScorePct}%` : '—'}
            </div>
          </div>
        </div>

        {canManage && (
          <button
            type="button"
            onClick={onResetQuizStats}
            disabled={quizStats.attempts === 0}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl border border-[rgba(190,24,93,0.22)] bg-white text-[#1F171A] hover:bg-[#FCE7F3] disabled:opacity-45 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-default"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#BE185D]" />
            Reset Quiz History
          </button>
        )}
      </div>

      {mode === 'play' ? (
        <div className="max-w-3xl mx-auto bg-white border border-[rgba(190,24,93,0.14)] rounded-2xl p-6 sm:p-8">
          {safeQuestions.length === 0 ? (
            <p className="text-sm text-[#6E5B62] text-center py-8">
              No questions added yet. Switch to Manage Questions to add your first couple trivia question.
            </p>
          ) : finished ? (
            <div className="text-center py-4 space-y-5">
              <div className="w-16 h-16 mx-auto rounded-full bg-[#FFF5F7] border border-[rgba(190,24,93,0.2)] flex items-center justify-center text-[#BE185D]">
                <Award className="w-8 h-8" />
              </div>

              <div>
                <p className="text-xs font-semibold text-[#BE185D] mb-1">
                  Quiz Complete · {scorePct}% Match
                </p>
                <h3 className="font-display text-3xl sm:text-4xl font-semibold text-[#1F171A] tabular-nums">
                  {score} out of {safeQuestions.length} Correct
                </h3>
                <p className="mt-2 text-sm sm:text-base text-[#6E5B62] max-w-md mx-auto leading-relaxed">
                  {score === safeQuestions.length
                    ? 'A perfect score—you remember every single detail of our story!'
                    : score >= Math.ceil(safeQuestions.length / 2)
                      ? 'So close to perfection—every moment together is worth celebrating.'
                      : 'Time for another date night to make even more unforgettable memories!'}
                </p>
              </div>

              <div className="flex items-center justify-center gap-2 text-[#F472B6]" aria-hidden="true">
                <Heart className="w-5 h-5 fill-current" />
                <Heart className="w-6 h-6 fill-[#BE185D] text-[#BE185D]" />
                <Heart className="w-5 h-5 fill-current" />
              </div>

              <button
                type="button"
                onClick={handleRestart}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-xl bg-[#BE185D] text-white hover:bg-[#9D174D] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Play Again
              </button>
            </div>
          ) : (
            activeQ && (
              <div className="space-y-6">
                <div className="flex items-center justify-between text-xs text-[#6E5B62]">
                  <span className="font-mono tabular-nums">
                    Question {currentIdx + 1} / {safeQuestions.length}
                  </span>
                  <span className="font-mono tabular-nums font-medium text-[#BE185D]">
                    Score: {score}
                  </span>
                </div>

                <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#1F171A] leading-snug">
                  {activeQ.question}
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {activeQ.options.map((opt, idx) => {
                    const isPicked = selectedOpt === idx;
                    const isCorrect = idx === activeQ.correctIndex;
                    const answered = selectedOpt !== null;

                    let stateStyle =
                      'border-[rgba(190,24,93,0.16)] bg-white text-[#1F171A] hover:bg-[#FFF5F7]';
                    if (answered) {
                      if (isCorrect) {
                        stateStyle = 'border-[#059669] bg-[#ECFDF5] text-[#065F46]';
                      } else if (isPicked) {
                        stateStyle = 'border-[#BE185D] bg-[#FFF1F2] text-[#9F1239]';
                      } else {
                        stateStyle = 'border-[rgba(190,24,93,0.1)] bg-[#FDFBF9] text-[#6E5B62]';
                      }
                    }

                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={answered}
                        onClick={() => handleSelectOption(idx)}
                        className={`flex items-center justify-between gap-3 px-4 py-3.5 rounded-xl border text-left text-sm font-medium transition-colors cursor-pointer disabled:cursor-default ${stateStyle}`}
                      >
                        <span>{opt}</span>
                        {answered && isCorrect && (
                          <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0" />
                        )}
                        {answered && isPicked && !isCorrect && (
                          <XCircle className="w-4 h-4 text-[#BE185D] shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {selectedOpt !== null && (
                  <div className="rounded-xl bg-[#FFF5F7] border border-[rgba(190,24,93,0.16)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="text-sm text-[#1F171A]">
                      <span className="font-semibold text-[#BE185D]">
                        {selectedOpt === activeQ.correctIndex ? 'Spot on! ' : 'Sweet reminder: '}
                      </span>
                      <span className="text-[#6E5B62]">{activeQ.revealNote}</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleNext}
                      className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#BE185D] text-white hover:bg-[#9D174D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {currentIdx + 1 >= safeQuestions.length ? 'See Final Score' : 'Next Question'}
                    </button>
                  </div>
                )}
              </div>
            )
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Add Question Form */}
          <form
            onSubmit={handleCreateQuestion}
            className="lg:col-span-6 bg-white border border-[rgba(190,24,93,0.14)] rounded-2xl p-6 space-y-4"
          >
            <h3 className="font-display text-2xl font-semibold text-[#1F171A]">
              Add Custom Question
            </h3>
            <div>
              <label htmlFor="quiz-prompt" className="block text-xs font-semibold text-[#1F171A] mb-1">
                Question Prompt
              </label>
              <input
                id="quiz-prompt"
                type="text"
                maxLength={240}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Where did we share our first coffee?"
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-[rgba(190,24,93,0.18)] bg-[#FDFBF9] text-[#1F171A] focus:outline-none focus:ring-2 focus:ring-[#F472B6]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                maxLength={120}
                value={optA}
                onChange={(e) => setOptA(e.target.value)}
                placeholder="Option A (required)"
                aria-label="Option A"
                className="px-3 py-2 text-sm rounded-xl border border-[rgba(190,24,93,0.18)] bg-[#FDFBF9] text-[#1F171A]"
              />
              <input
                type="text"
                maxLength={120}
                value={optB}
                onChange={(e) => setOptB(e.target.value)}
                placeholder="Option B (required)"
                aria-label="Option B"
                className="px-3 py-2 text-sm rounded-xl border border-[rgba(190,24,93,0.18)] bg-[#FDFBF9] text-[#1F171A]"
              />
              <input
                type="text"
                maxLength={120}
                value={optC}
                onChange={(e) => setOptC(e.target.value)}
                placeholder="Option C (optional)"
                aria-label="Option C"
                className="px-3 py-2 text-sm rounded-xl border border-[rgba(190,24,93,0.18)] bg-[#FDFBF9] text-[#1F171A]"
              />
              <input
                type="text"
                maxLength={120}
                value={optD}
                onChange={(e) => setOptD(e.target.value)}
                placeholder="Option D (optional)"
                aria-label="Option D"
                className="px-3 py-2 text-sm rounded-xl border border-[rgba(190,24,93,0.18)] bg-[#FDFBF9] text-[#1F171A]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="quiz-correct" className="block text-xs font-semibold text-[#1F171A] mb-1">
                  Correct Option
                </label>
                <select
                  id="quiz-correct"
                  value={correctIdx}
                  onChange={(e) => setCorrectIdx(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[rgba(190,24,93,0.18)] bg-[#FDFBF9] text-[#1F171A]"
                >
                  <option value={0}>Option A</option>
                  <option value={1}>Option B</option>
                  <option value={2}>Option C</option>
                  <option value={3}>Option D</option>
                </select>
              </div>
              <div>
                <label htmlFor="quiz-reveal" className="block text-xs font-semibold text-[#1F171A] mb-1">
                  Sweet Reveal Note
                </label>
                <input
                  id="quiz-reveal"
                  type="text"
                  maxLength={300}
                  value={revealNote}
                  onChange={(e) => setRevealNote(e.target.value)}
                  placeholder="Shown after answering"
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[rgba(190,24,93,0.18)] bg-[#FDFBF9] text-[#1F171A]"
                />
              </div>
            </div>

            <button
              type="submit"
              className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl bg-[#BE185D] text-white hover:bg-[#9D174D] transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Save Question
            </button>
          </form>

          {/* Existing Questions List */}
          <div className="lg:col-span-6 bg-white border border-[rgba(190,24,93,0.14)] rounded-2xl p-6 space-y-3">
            <h3 className="font-display text-2xl font-semibold text-[#1F171A]">
              Saved Questions ({safeQuestions.length})
            </h3>
            <div className="divide-y divide-[rgba(190,24,93,0.1)] max-h-[420px] overflow-y-auto pr-1">
              {safeQuestions.map((q, i) => (
                <div key={q.id} className="py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-mono text-[#BE185D]">Q{i + 1}</div>
                    <div className="text-sm font-semibold text-[#1F171A]">{q.question}</div>
                    <div className="text-xs text-[#6E5B62] mt-1">
                      Answer: {q.options[q.correctIndex]}
                    </div>
                  </div>
                  {safeQuestions.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteQuestion(q.id);
                        handleRestart();
                      }}
                      aria-label={`Delete question ${i + 1}`}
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
      )}
    </section>
  );
}
