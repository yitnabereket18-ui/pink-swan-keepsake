import {
  DEFAULT_DATE_IDEAS,
  DEFAULT_LOVE_LETTER,
  DEFAULT_LOVE_NOTES,
  DEFAULT_MEMORIES,
  DEFAULT_QUIZ_QUESTIONS,
  DEFAULT_QUIZ_STATS,
  DEFAULT_SWAN_CONFIG,
  DEFAULT_VOICE_NOTES,
  DEFAULT_YOUTUBE_TRACKS,
  DateIdea,
  LoveNote,
  MemoryPhoto,
  QuizQuestion,
  QuizStats,
  SwanKeyHolderConfig,
  VideoMemory,
  VoiceNote,
  YouTubeTrack,
} from '../data/keepsakeDefaults';

export interface KeepsakeState {
  coupleTitle: string;
  subtitle: string;
  loveLetter: string;
  anniversaryDate: string;
  memories: MemoryPhoto[];
  voiceNotes: VoiceNote[];
  dateIdeas: DateIdea[];
  quizQuestions: QuizQuestion[];
  quizStats: QuizStats;
  loveNotes: LoveNote[];
  videos: VideoMemory[];
  songs: YouTubeTrack[];
  songsCustomized: boolean;
  heroMemoryId: string;
  hiddenIds: string[];
  swanConfig: SwanKeyHolderConfig;
}

const DB_NAME = 'pink_swan_keepsake_db';
const DB_VERSION = 1;
const STORE_NAME = 'keepsake_store';
const STATE_KEY = 'primary_keepsake_v1';

export const DEFAULT_KEEPSAKE_STATE: KeepsakeState = {
  coupleTitle: 'Our Forever Keepsake',
  subtitle: 'Every smile, every song, and every quiet voice note—held together by a pink swan.',
  loveLetter: DEFAULT_LOVE_LETTER,
  anniversaryDate: '2024-02-09',
  memories: DEFAULT_MEMORIES,
  voiceNotes: DEFAULT_VOICE_NOTES,
  dateIdeas: DEFAULT_DATE_IDEAS,
  quizQuestions: DEFAULT_QUIZ_QUESTIONS,
  quizStats: DEFAULT_QUIZ_STATS,
  loveNotes: DEFAULT_LOVE_NOTES,
  videos: [],
  songs: DEFAULT_YOUTUBE_TRACKS,
  songsCustomized: false,
  heroMemoryId: DEFAULT_MEMORIES[0].id,
  hiddenIds: [],
  swanConfig: DEFAULT_SWAN_CONFIG,
};

function mergeMissingDefaultMemories(
  savedMemories?: MemoryPhoto[],
  hiddenIds: string[] = []
): MemoryPhoto[] {
  const hiddenSet = new Set(hiddenIds);
  if (!savedMemories?.length) {
    return DEFAULT_MEMORIES.filter((m) => !hiddenSet.has(m.id));
  }
  const existingIds = new Set(savedMemories.map((m) => m.id));
  const missingDefaults = DEFAULT_MEMORIES.filter(
    (m) => !existingIds.has(m.id) && !hiddenSet.has(m.id)
  );
  return [...savedMemories.filter((m) => !hiddenSet.has(m.id)), ...missingDefaults];
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open DB'));
  });
}

export async function loadKeepsakeState(): Promise<KeepsakeState> {
  try {
    const db = await openDb();
    return await new Promise<KeepsakeState>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const getReq = store.get(STATE_KEY);
      getReq.onsuccess = () => {
        const saved = getReq.result as Partial<KeepsakeState> | undefined;
        if (!saved) {
          resolve(DEFAULT_KEEPSAKE_STATE);
          return;
        }
        const hiddenIds = Array.isArray(saved.hiddenIds) ? saved.hiddenIds : [];
        const hiddenSet = new Set(hiddenIds);
        resolve({
          coupleTitle: saved.coupleTitle ?? DEFAULT_KEEPSAKE_STATE.coupleTitle,
          subtitle: saved.subtitle ?? DEFAULT_KEEPSAKE_STATE.subtitle,
          loveLetter: saved.loveLetter ?? DEFAULT_KEEPSAKE_STATE.loveLetter,
          anniversaryDate: saved.anniversaryDate ?? DEFAULT_KEEPSAKE_STATE.anniversaryDate,
          memories: mergeMissingDefaultMemories(saved.memories, hiddenIds),
          voiceNotes: saved.voiceNotes?.length ? saved.voiceNotes : DEFAULT_VOICE_NOTES,
          dateIdeas: saved.dateIdeas?.length
            ? saved.dateIdeas.filter((d) => !hiddenSet.has(d.id))
            : DEFAULT_DATE_IDEAS.filter((d) => !hiddenSet.has(d.id)),
          quizQuestions: saved.quizQuestions?.length
            ? saved.quizQuestions.filter((q) => !hiddenSet.has(q.id))
            : DEFAULT_QUIZ_QUESTIONS.filter((q) => !hiddenSet.has(q.id)),
          quizStats: saved.quizStats ?? DEFAULT_QUIZ_STATS,
          loveNotes: saved.loveNotes?.length
            ? saved.loveNotes.filter((n) => !hiddenSet.has(n.id))
            : DEFAULT_LOVE_NOTES.filter((n) => !hiddenSet.has(n.id)),
          videos: Array.isArray(saved.videos) ? saved.videos : [],
          songs: saved.songs?.length ? saved.songs : DEFAULT_YOUTUBE_TRACKS,
          songsCustomized: Boolean(saved.songsCustomized),
          heroMemoryId: saved.heroMemoryId ?? DEFAULT_MEMORIES[0].id,
          hiddenIds,
          swanConfig: { ...DEFAULT_SWAN_CONFIG, ...(saved.swanConfig ?? {}) },
        });
      };
      getReq.onerror = () => resolve(DEFAULT_KEEPSAKE_STATE);
    });
  } catch {
    try {
      const raw = localStorage.getItem(STATE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<KeepsakeState>;
        const hiddenIds = Array.isArray(parsed.hiddenIds) ? parsed.hiddenIds : [];
        return {
          ...DEFAULT_KEEPSAKE_STATE,
          ...parsed,
          memories: mergeMissingDefaultMemories(parsed.memories, hiddenIds),
          dateIdeas: parsed.dateIdeas?.length ? parsed.dateIdeas : DEFAULT_DATE_IDEAS,
          quizQuestions: parsed.quizQuestions?.length ? parsed.quizQuestions : DEFAULT_QUIZ_QUESTIONS,
          quizStats: parsed.quizStats ?? DEFAULT_QUIZ_STATS,
          loveNotes: parsed.loveNotes?.length ? parsed.loveNotes : DEFAULT_LOVE_NOTES,
          videos: Array.isArray(parsed.videos) ? parsed.videos : [],
          songs: parsed.songs?.length ? parsed.songs : DEFAULT_YOUTUBE_TRACKS,
          songsCustomized: Boolean(parsed.songsCustomized),
          heroMemoryId: parsed.heroMemoryId ?? DEFAULT_MEMORIES[0].id,
          hiddenIds,
          swanConfig: { ...DEFAULT_SWAN_CONFIG, ...(parsed.swanConfig ?? {}) },
        };
      }
    } catch {
      // Ignore storage fallback error
    }
    return DEFAULT_KEEPSAKE_STATE;
  }
}

export async function saveKeepsakeState(state: KeepsakeState): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const putReq = store.put(state, STATE_KEY);
      putReq.onsuccess = () => resolve();
      putReq.onerror = () => reject(putReq.error);
    });
  } catch {
    try {
      localStorage.setItem(STATE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors on fallback
    }
  }
}
