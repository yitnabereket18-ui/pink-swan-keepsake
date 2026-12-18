export const AUTHORIZED_ADMIN_EMAILS = [
  'yitnabereket18@gmail.com',
  'bruktawitwoubshet@gmail.com',
] as const;

export function isAuthorizedAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  return (AUTHORIZED_ADMIN_EMAILS as readonly string[]).includes(normalized);
}

export function resolveAssetUrl(src: string): string {
  if (!src) return src;
  if (
    src.startsWith('data:') ||
    src.startsWith('blob:') ||
    src.startsWith('http://') ||
    src.startsWith('https://')
  ) {
    return src;
  }
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  if (normalizedBase !== '/' && src.startsWith(normalizedBase)) {
    return src;
  }
  const cleanPath = src.startsWith('/') ? src.slice(1) : src;
  return `${normalizedBase}${cleanPath}`;
}

export type MemoryCategory = 'Together' | 'Celebrations' | 'Portraits';

export interface MemoryPhoto {
  id: string;
  src: string;
  title: string;
  caption: string;
  dateLabel: string;
  category: MemoryCategory;
  featured?: boolean;
}

export interface YouTubeTrack {
  id: string;
  videoId: string;
  url: string;
  fallbackTitle: string;
  subtitle: string;
}

export interface VoiceNote {
  id: string;
  title: string;
  note: string;
  recordedAt: string;
  durationSec: number;
  audioDataUrl?: string;
  isSampleChime?: boolean;
}

export interface DateIdea {
  id: string;
  title: string;
  category: string;
  note: string;
}

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  revealNote: string;
}

export type LoveNoteColor = 'blush' | 'cream' | 'lavender' | 'peach' | 'mint';

export interface LoveNote {
  id: string;
  authorEmail: string;
  message: string;
  color: LoveNoteColor;
  dateLabel: string;
}

export type VideoSourceType = 'youtube' | 'url' | 'upload';

export interface VideoMemory {
  id: string;
  title: string;
  caption: string;
  videoType: VideoSourceType;
  videoUrl: string;
  youtubeId: string;
  dateLabel: string;
}

export interface QuizStats {
  attempts: number;
  totalScorePct: number;
  lastScorePct: number | null;
}

export interface KeepsakePreferences {
  heroMemoryId: string;
  hiddenIds: string[];
  songsCustomized: boolean;
}

export const DEFAULT_QUIZ_STATS: QuizStats = {
  attempts: 0,
  totalScorePct: 0,
  lastScorePct: null,
};

export function extractYouTubeVideoId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    const host = parsed.hostname.toLowerCase();
    if (host.includes('youtu.be')) {
      const seg = parsed.pathname.split('/').filter(Boolean)[0];
      return seg && /^[a-zA-Z0-9_-]{11}$/.test(seg) ? seg : null;
    }
    if (host.includes('youtube.com')) {
      const v = parsed.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const parts = parsed.pathname.split('/').filter(Boolean);
      const idx = parts.findIndex((p) => p === 'shorts' || p === 'embed' || p === 'live');
      if (idx >= 0 && parts[idx + 1] && /^[a-zA-Z0-9_-]{11}$/.test(parts[idx + 1])) {
        return parts[idx + 1];
      }
    }
  } catch {
    // Ignore invalid URL parse
  }
  return null;
}

export type SwanShadeId = 'rose-blush' | 'sakura-pearl' | 'velvet-rose' | 'coral-petal';
export type ClaspStyleId = 'rose-gold' | 'champagne-gold' | 'sterling-silver';

export interface SwanShade {
  id: SwanShadeId;
  name: string;
  bodyLight: string;
  bodyMid: string;
  bodyDeep: string;
  wingFill: string;
  wingStroke: string;
  cheek: string;
  collar: string;
}

export interface SwanKeyHolderConfig {
  shadeId: SwanShadeId;
  claspId: ClaspStyleId;
  engraving: string;
  qrFrameLabel: string;
  customTargetUrl: string;
}

export const SWAN_SHADES: SwanShade[] = [
  {
    id: 'rose-blush',
    name: 'Rose Blush',
    bodyLight: '#FBCFE8',
    bodyMid: '#F472B6',
    bodyDeep: '#DB2777',
    wingFill: '#FCE7F3',
    wingStroke: '#EC4899',
    cheek: '#FB7185',
    collar: '#BE185D',
  },
  {
    id: 'sakura-pearl',
    name: 'Sakura Pearl',
    bodyLight: '#FFF1F2',
    bodyMid: '#FDA4AF',
    bodyDeep: '#F43F5E',
    wingFill: '#FFFFFF',
    wingStroke: '#FB7185',
    cheek: '#F43F5E',
    collar: '#E11D48',
  },
  {
    id: 'velvet-rose',
    name: 'Velvet Berry',
    bodyLight: '#F9A8D4',
    bodyMid: '#EC4899',
    bodyDeep: '#9D174D',
    wingFill: '#FDF2F8',
    wingStroke: '#BE185D',
    cheek: '#F472B6',
    collar: '#831843',
  },
  {
    id: 'coral-petal',
    name: 'Petal Pink',
    bodyLight: '#FECDD3',
    bodyMid: '#FB7185',
    bodyDeep: '#E11D48',
    wingFill: '#FFF1F2',
    wingStroke: '#F43F5E',
    cheek: '#FB7185',
    collar: '#BE123C',
  },
];

export const CLASP_STYLES: { id: ClaspStyleId; name: string; light: string; mid: string; dark: string }[] = [
  { id: 'rose-gold', name: 'Rose Gold', light: '#FDE8E8', mid: '#E09F87', dark: '#A8644D' },
  { id: 'champagne-gold', name: 'Brushed Gold', light: '#FEF3C7', mid: '#D9A74A', dark: '#92671D' },
  { id: 'sterling-silver', name: 'Champagne Silver', light: '#F8FAFC', mid: '#CBD5E1', dark: '#64748B' },
];

export const DEFAULT_YOUTUBE_TRACKS: YouTubeTrack[] = [
  {
    id: 'track-1',
    videoId: 'UV8KBrj1JHY',
    url: 'https://youtu.be/UV8KBrj1JHY',
    fallbackTitle: 'Our Song I',
    subtitle: 'Track 01 · Background Serenade',
  },
  {
    id: 'track-2',
    videoId: '2-bpd35Gx4U',
    url: 'https://youtu.be/2-bpd35Gx4U?list=RD2-bpd35Gx4U',
    fallbackTitle: 'Our Song II',
    subtitle: 'Track 02 · Warm Evening Melody',
  },
  {
    id: 'track-3',
    videoId: '8YMAVexixX4',
    url: 'https://youtu.be/8YMAVexixX4?list=RD2-bpd35Gx4U',
    fallbackTitle: 'Our Song III',
    subtitle: 'Track 03 · Forever Keepsake',
  },
  {
    id: 'track-4',
    videoId: 'geKxhmZL8ao',
    url: 'https://youtu.be/geKxhmZL8ao',
    fallbackTitle: 'Our Song IV',
    subtitle: 'Track 04 · Sweet Dedication',
  },
  {
    id: 'track-5',
    videoId: 'E7VLyRjp5vg',
    url: 'https://youtu.be/E7VLyRjp5vg',
    fallbackTitle: 'Our Song V',
    subtitle: 'Track 05 · Heartbeat Ballad',
  },
  {
    id: 'track-6',
    videoId: 'IYf-RLJNMGU',
    url: 'https://youtu.be/IYf-RLJNMGU?list=PL5CIBc_cNRjDuCXAjrUaM8dlactJuX828',
    fallbackTitle: 'Our Song VI',
    subtitle: 'Track 06 · Golden Memory',
  },
  {
    id: 'track-7',
    videoId: 'V5Wv8hqayGw',
    url: 'https://youtu.be/V5Wv8hqayGw?list=RDNMRPclIGu2k',
    fallbackTitle: 'Our Song VII',
    subtitle: 'Track 07 · Starlight Echo',
  },
  {
    id: 'track-8',
    videoId: 'DsH_LxBB4l8',
    url: 'https://youtu.be/DsH_LxBB4l8?list=PL5CIBc_cNRjDuCXAjrUaM8dlactJuX828',
    fallbackTitle: 'Our Song VIII',
    subtitle: 'Track 08 · Midnight Promise',
  },
  {
    id: 'track-9',
    videoId: 'pRHWe6Lz2mY',
    url: 'https://youtu.be/pRHWe6Lz2mY?list=PL5CIBc_cNRjDuCXAjrUaM8dlactJuX828',
    fallbackTitle: 'Our Song IX',
    subtitle: 'Track 09 · Always & Forever',
  },
];

export const DEFAULT_MEMORIES: MemoryPhoto[] = [
  {
    id: 'mem-1',
    src: '/assets/aistudio/image_da8e9b1b.png',
    title: 'In Your Arms',
    caption: 'The way you look at me makes every ordinary room feel like home.',
    dateLabel: 'Cherished Moment',
    category: 'Together',
    featured: true,
  },
  {
    id: 'mem-18',
    src: '/assets/aistudio/image_8c1c4c8a.png',
    title: 'Pink Shirt & Floral Blue',
    caption: 'Holding your arm with the happiest smiles we have ever worn.',
    dateLabel: 'Together',
    category: 'Together',
  },
  {
    id: 'mem-19',
    src: '/assets/aistudio/image_af796bf9.png',
    title: 'We Met Again',
    caption: 'Rose petals in a heart, glowing candles, and a cake celebrating our reunion.',
    dateLabel: 'Reunion Night',
    category: 'Celebrations',
  },
  {
    id: 'mem-20',
    src: '/assets/aistudio/image_bb4c55ac.png',
    title: 'Candlelight & Balloons',
    caption: 'Sticky notes on the wall, balloons behind you, and the sweetest celebration.',
    dateLabel: 'We Met Again',
    category: 'Celebrations',
  },
  {
    id: 'mem-21',
    src: '/assets/aistudio/image_34c8d06c.png',
    title: 'LOVE Teddy Gift',
    caption: 'A soft plush bear holding a red heart—a little reminder of how much you mean to me.',
    dateLabel: 'Sweet Gift',
    category: 'Celebrations',
  },
  {
    id: 'mem-22',
    src: '/assets/aistudio/image_f071db77.png',
    title: 'Suit & Braids Rooftop',
    caption: 'Dressed up side by side against the city skyline.',
    dateLabel: 'Special Day',
    category: 'Together',
  },
  {
    id: 'mem-23',
    src: '/assets/aistudio/image_6678b85b.png',
    title: 'Classroom Smiles',
    caption: 'Even between classes, sharing a phone screen and laughing together.',
    dateLabel: 'Campus Days',
    category: 'Together',
  },
  {
    id: 'mem-24',
    src: '/assets/aistudio/image_b917a060.png',
    title: 'Mirror Check Together',
    caption: 'Warm knitwear, crisp white shirt, and another memory caught in the mirror.',
    dateLabel: 'Together',
    category: 'Together',
  },
  {
    id: 'mem-25',
    src: '/assets/aistudio/image_43edc014.png',
    title: 'Elevator Reflection',
    caption: 'Full-length mirror frame on our way out—playful faces and matched steps.',
    dateLabel: 'Harmony Evening',
    category: 'Together',
  },
  {
    id: 'mem-26',
    src: '/assets/aistudio/image_bcd8557e.png',
    title: 'Golden Chandelier Glow',
    caption: 'Soft warm lights overhead and your calm glance across the table.',
    dateLabel: 'Dinner Date',
    category: 'Portraits',
  },
  {
    id: 'mem-27',
    src: '/assets/aistudio/image_27fcaf4c.png',
    title: 'Crocheting in White Knit',
    caption: 'Focused hands, cozy sweater, and peaceful quiet moments.',
    dateLabel: 'Cozy Afternoon',
    category: 'Portraits',
  },
  {
    id: 'mem-2',
    src: '/assets/aistudio/image_e400abc2.png',
    title: 'Pink Roses by the Water',
    caption: 'Pink polka dots, fresh roses, and that golden afternoon smile.',
    dateLabel: 'Lakeside Afternoon',
    category: 'Celebrations',
  },
  {
    id: 'mem-3',
    src: '/assets/aistudio/image_67346508.png',
    title: 'A Bouquet for You',
    caption: 'Holding out pink blooms—still nowhere near as bright as you.',
    dateLabel: 'Rose Day',
    category: 'Celebrations',
  },
  {
    id: 'mem-4',
    src: '/assets/aistudio/image_45933ce5.png',
    title: 'Birthday Candle Wishes',
    caption: 'Pink ribbons on the frosting, glowing candles, and your joyful laugh.',
    dateLabel: 'Birthday Celebration',
    category: 'Celebrations',
    featured: true,
  },
  {
    id: 'mem-5',
    src: '/assets/aistudio/image_cb2d8073.png',
    title: 'Side by Side',
    caption: 'Close together, matching warmth, and smiles we never have to fake.',
    dateLabel: 'Together',
    category: 'Together',
  },
  {
    id: 'mem-6',
    src: '/assets/aistudio/image_7e92d244.png',
    title: 'Under One Umbrella',
    caption: 'Sharing shade and laughter—my favorite place to stand.',
    dateLabel: 'Out & About',
    category: 'Together',
  },
  {
    id: 'mem-7',
    src: '/assets/aistudio/image_6a682e83.png',
    title: 'Sweet Cheek Kiss',
    caption: 'Playful, sunlit, and completely ourselves.',
    dateLabel: 'Sunny Day',
    category: 'Together',
  },
  {
    id: 'mem-8',
    src: '/assets/aistudio/image_0eecba3f.png',
    title: 'Morning Light Together',
    caption: 'Quiet morning smiles caught on camera—still my favorite wake-up.',
    dateLabel: '09 Feb 2024',
    category: 'Together',
  },
  {
    id: 'mem-9',
    src: '/assets/aistudio/image_eac1e1b2.png',
    title: 'Before We Headed Out',
    caption: 'A quick mirror frame together before another afternoon adventure.',
    dateLabel: 'Weekend Date',
    category: 'Together',
  },
  {
    id: 'mem-10',
    src: '/assets/aistudio/image_18289932.png',
    title: 'Cafe Window Seat',
    caption: 'Sitting across from you is always the best view in the city.',
    dateLabel: 'Coffee Date',
    category: 'Portraits',
  },
  {
    id: 'mem-11',
    src: '/assets/aistudio/image_5ce6e98e.png',
    title: 'Midnight Blue Evening',
    caption: 'Radiant in satin blue with that effortless smile.',
    dateLabel: 'Evening Glow',
    category: 'Portraits',
  },
  {
    id: 'mem-12',
    src: '/assets/aistudio/image_a0053595.png',
    title: 'Warm Lounge Lights',
    caption: 'Golden lights overhead and calm conversation across the table.',
    dateLabel: 'Night Out',
    category: 'Portraits',
  },
  {
    id: 'mem-13',
    src: '/assets/aistudio/image_493ba594.png',
    title: 'Heartlit Frame',
    caption: 'Soft pink glow around the face I always look forward to seeing.',
    dateLabel: 'Sweet Portrait',
    category: 'Portraits',
  },
  {
    id: 'mem-14',
    src: '/assets/aistudio/image_cb10ea56.png',
    title: 'Mirror Smile',
    caption: 'That little smile that always brightens my whole day.',
    dateLabel: 'Everyday Magic',
    category: 'Portraits',
  },
  {
    id: 'mem-15',
    src: '/assets/aistudio/image_c529fc08.png',
    title: 'Garden Sunlight',
    caption: 'Natural sun, green leaves, and timeless beauty.',
    dateLabel: 'Afternoon Walk',
    category: 'Portraits',
  },
  {
    id: 'mem-16',
    src: '/assets/aistudio/image_6d6a67c3.png',
    title: 'Curls & Playful Charm',
    caption: 'Every version of you—dressed up or cozy—is my favorite.',
    dateLabel: 'Cozy Day',
    category: 'Portraits',
  },
  {
    id: 'mem-17',
    src: '/assets/aistudio/image_daecfdc1.png',
    title: 'Our Illustrated Keepsake',
    caption: 'Even on a phone screen, holding your arm feels just like us.',
    dateLabel: '43 Min Call',
    category: 'Together',
  },
];

export const DEFAULT_LOVE_LETTER = `Every time you hold this pink swan key holder, remember that a piece of my heart travels right beside your keys.

Whenever the day feels long or quiet, scan the swan, press play on our songs, and listen to my voice reminding you how deeply you are loved, cherished, and celebrated—today and always.`;

export const DEFAULT_VOICE_NOTES: VoiceNote[] = [
  {
    id: 'sample-voice-1',
    title: 'A Melody Until You Record Yours',
    note: 'Tap "Record Voice Mail" or "Upload Audio" below to replace or add your real spoken voice message for your loved one.',
    recordedAt: 'Ready for your voice',
    durationSec: 18,
    isSampleChime: true,
  },
];

export const DEFAULT_SWAN_CONFIG: SwanKeyHolderConfig = {
  shadeId: 'rose-blush',
  claspId: 'rose-gold',
  engraving: 'Forever Us',
  qrFrameLabel: 'Scan Me',
  customTargetUrl: '',
};

export const DEFAULT_DATE_IDEAS: DateIdea[] = [
  {
    id: 'date-1',
    title: 'Candlelit Dinner',
    category: 'Romantic Evening',
    note: 'Cook or order our favorite meal, light two candles, and play our songs softly.',
  },
  {
    id: 'date-2',
    title: 'Sunset Lakeside Walk',
    category: 'Outdoors',
    note: 'Walk hand in hand by the water and take a golden hour photo together.',
  },
  {
    id: 'date-3',
    title: 'Coffee & Pastry Date',
    category: 'Cozy Morning',
    note: 'Pick a quiet window seat at our favorite cafe and talk without checking phones.',
  },
  {
    id: 'date-4',
    title: 'Movie Fort Night',
    category: 'At Home',
    note: 'Blankets, warm snacks, and a double-feature marathon of our favorite films.',
  },
  {
    id: 'date-5',
    title: 'Rose & Dessert Surprise',
    category: 'Sweet Treat',
    note: 'Share cake or ice cream while revisiting our favorite photos in this keepsake.',
  },
  {
    id: 'date-6',
    title: 'Slow Dance at Home',
    category: 'Music',
    note: 'Turn the lights low, press play on our playlist, and dance in the living room.',
  },
  {
    id: 'date-7',
    title: 'Handwritten Letter Swap',
    category: 'Heartfelt',
    note: 'Write down three things we adore about each other and read them aloud.',
  },
  {
    id: 'date-8',
    title: 'Stargazing & Warm Tea',
    category: 'Late Night',
    note: 'Sit outside under the night sky with warm mugs and dream about our future.',
  },
];

export const DEFAULT_QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    id: 'quiz-1',
    question: 'What was written on the special dark chocolate cake at our candlelit celebration?',
    options: ['Happy Anniversary', 'We Met Again', 'Forever Yours', 'My Sweetheart'],
    correctIndex: 1,
    revealNote: '“We Met Again” — surrounded by rose petals in a heart and glowing candles!',
  },
  {
    id: 'quiz-2',
    question: 'What color top and flowers did you hold by the lakeside window?',
    options: ['Navy satin & white lilies', 'Pink polka dots & pink roses', 'Black cardigan & red roses', 'White knit & sunflowers'],
    correctIndex: 1,
    revealNote: 'Pink polka dots with a bright bouquet of pink roses—matching our Pink Swan!',
  },
  {
    id: 'quiz-3',
    question: 'Which cozy craft can you be spotted doing in your white knit sweater?',
    options: ['Painting watercolor', 'Crocheting yarn', 'Baking cookies', 'Playing guitar'],
    correctIndex: 1,
    revealNote: 'Focused hands crocheting in that cozy white sweater.',
  },
  {
    id: 'quiz-4',
    question: 'How long was our illustrated call-screen phone call moment?',
    options: ['12 minutes', '25 minutes', '43 minutes', '60 minutes'],
    correctIndex: 2,
    revealNote: '43:08 on the clock—because time flies whenever we talk.',
  },
  {
    id: 'quiz-5',
    question: 'What word was stitched on the foot of our cream plush teddy bear gift?',
    options: ['KISS', 'MINE', 'LOVE', 'SWAN'],
    correctIndex: 2,
    revealNote: 'LOVE—right beside the big red heart he holds!',
  },
];

export const DEFAULT_LOVE_NOTES: LoveNote[] = [
  {
    id: 'wall-1',
    authorEmail: 'yitnabereket18@gmail.com',
    message: 'Every single day feels brighter knowing I get to share my life and laughs with you.',
    color: 'blush',
    dateLabel: 'From Yitna',
  },
  {
    id: 'wall-2',
    authorEmail: 'bruktawitwoubshet@gmail.com',
    message: 'No matter how busy the week gets, you are always my calmest, sweetest place to land.',
    color: 'cream',
    dateLabel: 'From Bruktawit',
  },
  {
    id: 'wall-3',
    authorEmail: 'yitnabereket18@gmail.com',
    message: 'Keep this pink swan close—whenever you miss me, open this wall and leave me a sticky note too.',
    color: 'lavender',
    dateLabel: 'Forever Yours',
  },
];
