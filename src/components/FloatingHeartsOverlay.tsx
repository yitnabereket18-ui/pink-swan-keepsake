interface FloatingHeartsOverlayProps {
  enabled: boolean;
}

const HEART_PARTICLES = [
  { left: '6%', size: 14, duration: '13s', delay: '0s', color: '#F472B6' },
  { left: '14%', size: 18, duration: '16s', delay: '-4s', color: '#FB7185' },
  { left: '23%', size: 12, duration: '12s', delay: '-8s', color: '#BE185D' },
  { left: '31%', size: 16, duration: '15s', delay: '-2s', color: '#F9A8D4' },
  { left: '41%', size: 13, duration: '14s', delay: '-10s', color: '#EC4899' },
  { left: '52%', size: 19, duration: '17s', delay: '-6s', color: '#F472B6' },
  { left: '61%', size: 12, duration: '11.5s', delay: '-3s', color: '#FB7185' },
  { left: '70%', size: 17, duration: '15.5s', delay: '-9s', color: '#F9A8D4' },
  { left: '79%', size: 14, duration: '13.5s', delay: '-1s', color: '#BE185D' },
  { left: '88%', size: 16, duration: '14.5s', delay: '-7s', color: '#EC4899' },
  { left: '94%', size: 13, duration: '12.5s', delay: '-5s', color: '#F472B6' },
  { left: '47%', size: 15, duration: '18s', delay: '-12s', color: '#FB7185' },
];

export function FloatingHeartsOverlay({ enabled }: FloatingHeartsOverlayProps) {
  if (!enabled) return null;

  return (
    <div
      className="fixed inset-0 pointer-events-none z-20 overflow-hidden"
      aria-hidden="true"
    >
      {HEART_PARTICLES.map((heart, idx) => (
        <span
          key={idx}
          className="floating-heart-particle absolute top-0 block"
          style={{
            left: heart.left,
            width: `${heart.size}px`,
            height: `${heart.size}px`,
            animationDuration: heart.duration,
            animationDelay: heart.delay,
          }}
        >
          <svg
            viewBox="0 0 24 24"
            fill={heart.color}
            fillOpacity="0.55"
            className="w-full h-full"
          >
            <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
          </svg>
        </span>
      ))}
    </div>
  );
}
