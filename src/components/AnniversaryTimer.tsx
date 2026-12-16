import { useEffect, useMemo, useState } from 'react';
import { CalendarHeart } from 'lucide-react';

interface AnniversaryTimerProps {
  anniversaryDate: string; // YYYY-MM-DD
  editable?: boolean;
  onChangeDate?: (nextDate: string) => void;
}

interface TimeBreakdown {
  days: number;
  hours: number;
  minutes: number;
}

function computeElapsedAndCountdown(dateStr: string, nowMs: number): {
  together: TimeBreakdown;
  nextMilestone: TimeBreakdown;
  yearsLabel: string;
} {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  const year = match ? Number(match[1]) : 2024;
  const month = match ? Number(match[2]) - 1 : 1;
  const day = match ? Number(match[3]) : 9;

  const start = new Date(year, month, day, 0, 0, 0).getTime();
  const diffMs = Math.max(0, nowMs - start);

  const totalMinutes = Math.floor(diffMs / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  // Next anniversary milestone
  const nowDate = new Date(nowMs);
  let targetYear = nowDate.getFullYear();
  let nextAnniv = new Date(targetYear, month, day, 0, 0, 0).getTime();
  if (nextAnniv <= nowMs) {
    targetYear += 1;
    nextAnniv = new Date(targetYear, month, day, 0, 0, 0).getTime();
  }
  const remMs = Math.max(0, nextAnniv - nowMs);
  const remTotalMins = Math.floor(remMs / 60000);
  const remDays = Math.floor(remTotalMins / (60 * 24));
  const remHours = Math.floor((remTotalMins % (60 * 24)) / 60);
  const remMinutes = remTotalMins % 60;

  const anniversaryNumber = Math.max(1, targetYear - year);
  const suffix =
    anniversaryNumber % 10 === 1 && anniversaryNumber % 100 !== 11
      ? 'st'
      : anniversaryNumber % 10 === 2 && anniversaryNumber % 100 !== 12
        ? 'nd'
        : anniversaryNumber % 10 === 3 && anniversaryNumber % 100 !== 13
          ? 'rd'
          : 'th';

  return {
    together: { days, hours, minutes },
    nextMilestone: { days: remDays, hours: remHours, minutes: remMinutes },
    yearsLabel: `${anniversaryNumber}${suffix} Anniversary`,
  };
}

export function AnniversaryTimer({
  anniversaryDate,
  editable = false,
  onChangeDate,
}: AnniversaryTimerProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [showPicker, setShowPicker] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 15000);
    return () => window.clearInterval(id);
  }, []);

  const { together, nextMilestone, yearsLabel } = useMemo(
    () => computeElapsedAndCountdown(anniversaryDate, nowMs),
    [anniversaryDate, nowMs]
  );

  return (
    <div className="mt-6 rounded-2xl bg-[#FFF5F7] border border-[rgba(190,24,93,0.14)] p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#BE185D]">
          <CalendarHeart className="w-4 h-4 shrink-0" />
          <span>Love Anniversary Timer · Since {anniversaryDate}</span>
        </div>
        {editable && onChangeDate && (
          <button
            type="button"
            onClick={() => setShowPicker((p) => !p)}
            className="text-xs font-medium text-[#6E5B62] hover:text-[#BE185D] underline cursor-pointer"
          >
            {showPicker ? 'Done' : 'Change Date'}
          </button>
        )}
      </div>

      {showPicker && editable && onChangeDate && (
        <div className="mb-3">
          <input
            type="date"
            value={anniversaryDate}
            onChange={(e) => {
              if (e.target.value) onChangeDate(e.target.value);
            }}
            aria-label="Anniversary start date"
            className="px-3 py-1.5 text-xs font-mono rounded-lg border border-[rgba(190,24,93,0.22)] bg-white text-[#1F171A] focus:outline-none focus:ring-2 focus:ring-[#F472B6]"
          />
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Time Together */}
        <div>
          <div className="text-[11px] font-medium text-[#6E5B62] mb-1">
            Together So Far
          </div>
          <div className="flex items-baseline gap-3 font-mono tabular-nums text-[#1F171A]">
            <div>
              <span className="text-xl sm:text-2xl font-semibold">{together.days}</span>
              <span className="text-xs text-[#6E5B62] ml-1">days</span>
            </div>
            <div>
              <span className="text-xl sm:text-2xl font-semibold">
                {String(together.hours).padStart(2, '0')}
              </span>
              <span className="text-xs text-[#6E5B62] ml-1">hrs</span>
            </div>
            <div>
              <span className="text-xl sm:text-2xl font-semibold">
                {String(together.minutes).padStart(2, '0')}
              </span>
              <span className="text-xs text-[#6E5B62] ml-1">min</span>
            </div>
          </div>
        </div>

        {/* Countdown to Next Anniversary */}
        <div className="sm:border-l sm:border-[rgba(190,24,93,0.12)] sm:pl-4">
          <div className="text-[11px] font-medium text-[#6E5B62] mb-1">
            Countdown to {yearsLabel}
          </div>
          <div className="flex items-baseline gap-3 font-mono tabular-nums text-[#BE185D]">
            <div>
              <span className="text-xl sm:text-2xl font-semibold">{nextMilestone.days}</span>
              <span className="text-xs text-[#6E5B62] ml-1">days</span>
            </div>
            <div>
              <span className="text-xl sm:text-2xl font-semibold">
                {String(nextMilestone.hours).padStart(2, '0')}
              </span>
              <span className="text-xs text-[#6E5B62] ml-1">hrs</span>
            </div>
            <div>
              <span className="text-xl sm:text-2xl font-semibold">
                {String(nextMilestone.minutes).padStart(2, '0')}
              </span>
              <span className="text-xs text-[#6E5B62] ml-1">min</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
