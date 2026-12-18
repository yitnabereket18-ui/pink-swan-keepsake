import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import {
  DateIdea,
  isAuthorizedAdminEmail,
  KeepsakePreferences,
  LoveNote,
  LoveNoteColor,
  MemoryPhoto,
  QuizQuestion,
  QuizStats,
  SwanKeyHolderConfig,
  VideoMemory,
  VoiceNote,
  YouTubeTrack,
} from '../data/keepsakeDefaults';

export interface CloudKeepsakeDoc {
  id: string;
  ownerUid: string;
  ownerEmail: string;
  coupleTitle: string;
  subtitle: string;
  loveLetter: string;
  anniversaryDate: string;
  swanConfig: SwanKeyHolderConfig;
  isAdmin: boolean;
}

export const PRIMARY_KEEPSAKE_ID = 'pink_swan_main';

export async function fetchAuthorizedKeepsake(
  requestedKeepsakeId?: string
): Promise<CloudKeepsakeDoc | null> {
  const user = auth.currentUser;
  if (!user || !user.email || !user.emailVerified || !isAuthorizedAdminEmail(user.email)) {
    return null;
  }

  const targetId =
    requestedKeepsakeId && /^[a-zA-Z0-9_-]{1,128}$/.test(requestedKeepsakeId)
      ? requestedKeepsakeId
      : PRIMARY_KEEPSAKE_ID;

  const docPath = `keepsakes/${targetId}`;
  try {
    const snap = await getDoc(doc(db, 'keepsakes', targetId));
    if (snap.exists()) {
      const d = snap.data();
      return {
        id: snap.id,
        ownerUid: d.ownerUid,
        ownerEmail: d.ownerEmail,
        coupleTitle: d.coupleTitle,
        subtitle: d.subtitle,
        loveLetter: d.loveLetter,
        anniversaryDate: d.anniversaryDate,
        swanConfig: d.swanConfig,
        isAdmin: true,
      };
    }
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (!msg.toLowerCase().includes('permission') && !msg.toLowerCase().includes('not found')) {
      handleFirestoreError(error, OperationType.GET, docPath);
    }
  }

  const listPath = 'keepsakes';
  try {
    const listSnap = await getDocs(query(collection(db, listPath), limit(1)));
    if (!listSnap.empty) {
      const snap = listSnap.docs[0];
      const d = snap.data();
      return {
        id: snap.id,
        ownerUid: d.ownerUid,
        ownerEmail: d.ownerEmail,
        coupleTitle: d.coupleTitle,
        subtitle: d.subtitle,
        loveLetter: d.loveLetter,
        anniversaryDate: d.anniversaryDate,
        swanConfig: d.swanConfig,
        isAdmin: true,
      };
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, listPath);
  }
}

export async function createOrUpdateCloudKeepsake(params: {
  keepsakeId?: string;
  coupleTitle: string;
  subtitle: string;
  loveLetter: string;
  anniversaryDate: string;
  swanConfig: SwanKeyHolderConfig;
  isNew: boolean;
}): Promise<string> {
  const user = auth.currentUser;
  if (!user || !user.email || !isAuthorizedAdminEmail(user.email)) {
    throw new Error('Only authorized admin accounts can save to the database.');
  }

  const keepsakeId = params.keepsakeId || PRIMARY_KEEPSAKE_ID;
  const docPath = `keepsakes/${keepsakeId}`;

  const safeSwanConfig: SwanKeyHolderConfig = {
    shadeId: params.swanConfig.shadeId,
    claspId: params.swanConfig.claspId,
    engraving: (params.swanConfig.engraving || '').slice(0, 40),
    qrFrameLabel: (params.swanConfig.qrFrameLabel || '').slice(0, 40),
    customTargetUrl: (params.swanConfig.customTargetUrl || '').slice(0, 500),
  };

  try {
    if (params.isNew) {
      await setDoc(doc(db, 'keepsakes', keepsakeId), {
        ownerUid: user.uid,
        ownerEmail: user.email.toLowerCase(),
        coupleTitle: (params.coupleTitle || 'Our Forever Keepsake').slice(0, 120),
        subtitle: (params.subtitle || '').slice(0, 280),
        loveLetter: (params.loveLetter || '').slice(0, 4000),
        anniversaryDate: /^\d{4}-\d{2}-\d{2}$/.test(params.anniversaryDate)
          ? params.anniversaryDate
          : '2024-02-09',
        swanConfig: safeSwanConfig,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'keepsakes', keepsakeId), {
        coupleTitle: (params.coupleTitle || 'Our Forever Keepsake').slice(0, 120),
        subtitle: (params.subtitle || '').slice(0, 280),
        loveLetter: (params.loveLetter || '').slice(0, 4000),
        anniversaryDate: /^\d{4}-\d{2}-\d{2}$/.test(params.anniversaryDate)
          ? params.anniversaryDate
          : '2024-02-09',
        swanConfig: safeSwanConfig,
        updatedAt: serverTimestamp(),
      });
    }
    return keepsakeId;
  } catch (error) {
    handleFirestoreError(
      error,
      params.isNew ? OperationType.CREATE : OperationType.UPDATE,
      docPath
    );
  }
}

export async function fetchCloudMemories(keepsakeId: string): Promise<MemoryPhoto[]> {
  const path = `keepsakes/${keepsakeId}/memories`;
  try {
    const snap = await getDocs(query(collection(db, path), limit(50)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        src: data.src,
        title: data.title,
        caption: data.caption,
        dateLabel: data.dateLabel,
        category: data.category,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCloudMemory(keepsakeId: string, memory: MemoryPhoto): Promise<void> {
  const user = auth.currentUser;
  if (!user || !isAuthorizedAdminEmail(user.email)) return;
  const safeId = memory.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `keepsakes/${keepsakeId}/memories/${safeId}`;
  try {
    await setDoc(doc(db, 'keepsakes', keepsakeId, 'memories', safeId), {
      ownerUid: user.uid,
      src: memory.src.slice(0, 600000),
      title: (memory.title || 'Shared Memory').slice(0, 120),
      caption: (memory.caption || '').slice(0, 500),
      dateLabel: (memory.dateLabel || 'Cherished Moment').slice(0, 60),
      category: memory.category,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCloudMemory(keepsakeId: string, memoryId: string): Promise<void> {
  const safeId = memoryId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `keepsakes/${keepsakeId}/memories/${safeId}`;
  try {
    await deleteDoc(doc(db, 'keepsakes', keepsakeId, 'memories', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchCloudVoiceNotes(keepsakeId: string): Promise<VoiceNote[]> {
  const path = `keepsakes/${keepsakeId}/voiceNotes`;
  try {
    const snap = await getDocs(query(collection(db, path), limit(25)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        title: data.title,
        note: data.note,
        recordedAt: data.recordedAt,
        durationSec: data.durationSec,
        audioDataUrl: data.audioDataUrl,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCloudVoiceNote(keepsakeId: string, voice: VoiceNote): Promise<void> {
  const user = auth.currentUser;
  if (!user || !isAuthorizedAdminEmail(user.email) || !voice.audioDataUrl) return;
  if (voice.audioDataUrl.length > 840000) {
    throw new Error('Voice recording exceeds 840KB cloud limit. Keep recordings under ~45 seconds.');
  }
  const safeId = voice.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `keepsakes/${keepsakeId}/voiceNotes/${safeId}`;
  try {
    await setDoc(doc(db, 'keepsakes', keepsakeId, 'voiceNotes', safeId), {
      ownerUid: user.uid,
      title: (voice.title || 'Voice Note').slice(0, 120),
      note: (voice.note || '').slice(0, 400),
      recordedAt: (voice.recordedAt || 'Voice Note').slice(0, 60),
      durationSec: Math.min(600, Math.max(0, Number(voice.durationSec) || 0)),
      audioDataUrl: voice.audioDataUrl,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCloudVoiceNote(keepsakeId: string, voiceId: string): Promise<void> {
  const safeId = voiceId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `keepsakes/${keepsakeId}/voiceNotes/${safeId}`;
  try {
    await deleteDoc(doc(db, 'keepsakes', keepsakeId, 'voiceNotes', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchCloudDateIdeas(keepsakeId: string): Promise<DateIdea[]> {
  const path = `keepsakes/${keepsakeId}/dateIdeas`;
  try {
    const snap = await getDocs(query(collection(db, path), limit(50)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        title: data.title,
        category: data.category,
        note: data.note,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCloudDateIdea(keepsakeId: string, idea: DateIdea): Promise<void> {
  const user = auth.currentUser;
  if (!user || !isAuthorizedAdminEmail(user.email)) return;
  const safeId = idea.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `keepsakes/${keepsakeId}/dateIdeas/${safeId}`;
  try {
    await setDoc(doc(db, 'keepsakes', keepsakeId, 'dateIdeas', safeId), {
      ownerUid: user.uid,
      title: (idea.title || 'Date Night').slice(0, 80),
      category: (idea.category || 'Romantic').slice(0, 40),
      note: (idea.note || '').slice(0, 300),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCloudDateIdea(keepsakeId: string, ideaId: string): Promise<void> {
  const safeId = ideaId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `keepsakes/${keepsakeId}/dateIdeas/${safeId}`;
  try {
    await deleteDoc(doc(db, 'keepsakes', keepsakeId, 'dateIdeas', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchCloudQuizQuestions(keepsakeId: string): Promise<QuizQuestion[]> {
  const path = `keepsakes/${keepsakeId}/quizQuestions`;
  try {
    const snap = await getDocs(query(collection(db, path), limit(50)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        question: data.question,
        options: Array.isArray(data.options) ? data.options : [],
        correctIndex: Number(data.correctIndex) || 0,
        revealNote: data.revealNote || '',
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCloudQuizQuestion(
  keepsakeId: string,
  q: QuizQuestion
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !isAuthorizedAdminEmail(user.email)) return;
  const safeId = q.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `keepsakes/${keepsakeId}/quizQuestions/${safeId}`;
  const cleanOpts = q.options.map((o) => o.trim().slice(0, 120)).filter(Boolean).slice(0, 4);
  if (cleanOpts.length < 2) return;
  try {
    await setDoc(doc(db, 'keepsakes', keepsakeId, 'quizQuestions', safeId), {
      ownerUid: user.uid,
      question: (q.question || 'Our Question').slice(0, 240),
      options: cleanOpts,
      correctIndex: Math.min(Math.max(0, q.correctIndex), cleanOpts.length - 1),
      revealNote: (q.revealNote || '').slice(0, 300),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCloudQuizQuestion(
  keepsakeId: string,
  questionId: string
): Promise<void> {
  const safeId = questionId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `keepsakes/${keepsakeId}/quizQuestions/${safeId}`;
  try {
    await deleteDoc(doc(db, 'keepsakes', keepsakeId, 'quizQuestions', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

const VALID_LOVE_NOTE_COLORS: readonly LoveNoteColor[] = [
  'blush',
  'cream',
  'lavender',
  'peach',
  'mint',
];

export async function fetchCloudLoveNotes(keepsakeId: string): Promise<LoveNote[]> {
  const path = `keepsakes/${keepsakeId}/loveNotes`;
  try {
    const snap = await getDocs(query(collection(db, path), limit(80)));
    return snap.docs.map((d) => {
      const data = d.data();
      const color = VALID_LOVE_NOTE_COLORS.includes(data.color)
        ? (data.color as LoveNoteColor)
        : 'blush';
      return {
        id: d.id,
        authorEmail: data.authorEmail || '',
        message: data.message || '',
        color,
        dateLabel: data.dateLabel || '',
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCloudLoveNote(keepsakeId: string, note: LoveNote): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.email || !isAuthorizedAdminEmail(user.email)) return;
  const safeId = note.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `keepsakes/${keepsakeId}/loveNotes/${safeId}`;
  const validColor: LoveNoteColor = VALID_LOVE_NOTE_COLORS.includes(note.color)
    ? note.color
    : 'blush';
  try {
    await setDoc(doc(db, 'keepsakes', keepsakeId, 'loveNotes', safeId), {
      ownerUid: user.uid,
      authorEmail: user.email.toLowerCase(),
      message: (note.message || 'Thinking of you').slice(0, 500),
      color: validColor,
      dateLabel: (note.dateLabel || 'Today').slice(0, 60),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCloudLoveNote(keepsakeId: string, noteId: string): Promise<void> {
  const safeId = noteId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `keepsakes/${keepsakeId}/loveNotes/${safeId}`;
  try {
    await deleteDoc(doc(db, 'keepsakes', keepsakeId, 'loveNotes', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveCloudVideo(keepsakeId: string, video: VideoMemory): Promise<void> {
  const user = auth.currentUser;
  if (!user || !isAuthorizedAdminEmail(user.email)) return;
  if (video.videoUrl.length > 840000) {
    throw new Error('Video data exceeds 840KB cloud limit. Use a YouTube link or smaller clip.');
  }
  const safeId = video.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `keepsakes/${keepsakeId}/videos/${safeId}`;
  try {
    await setDoc(doc(db, 'keepsakes', keepsakeId, 'videos', safeId), {
      ownerUid: user.uid,
      title: (video.title || 'Our Special Video').slice(0, 120),
      caption: (video.caption || '').slice(0, 400),
      videoType: video.videoType,
      videoUrl: video.videoUrl.slice(0, 840000),
      youtubeId: (video.youtubeId || '').slice(0, 32),
      dateLabel: (video.dateLabel || 'Video Keepsake').slice(0, 60),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCloudVideo(keepsakeId: string, videoId: string): Promise<void> {
  const safeId = videoId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `keepsakes/${keepsakeId}/videos/${safeId}`;
  try {
    await deleteDoc(doc(db, 'keepsakes', keepsakeId, 'videos', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveCloudSong(
  keepsakeId: string,
  song: YouTubeTrack,
  sortOrder: number
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !isAuthorizedAdminEmail(user.email)) return;
  const safeId = song.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `keepsakes/${keepsakeId}/songs/${safeId}`;
  try {
    await setDoc(doc(db, 'keepsakes', keepsakeId, 'songs', safeId), {
      ownerUid: user.uid,
      videoId: song.videoId.slice(0, 32),
      url: song.url.slice(0, 300),
      fallbackTitle: (song.fallbackTitle || 'Our Song').slice(0, 120),
      subtitle: (song.subtitle || 'Custom Song').slice(0, 120),
      sortOrder: Math.max(0, Math.min(500, sortOrder)),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteCloudSong(keepsakeId: string, songId: string): Promise<void> {
  const safeId = songId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  const path = `keepsakes/${keepsakeId}/songs/${safeId}`;
  try {
    await deleteDoc(doc(db, 'keepsakes', keepsakeId, 'songs', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveCloudQuizStats(keepsakeId: string, stats: QuizStats): Promise<void> {
  const user = auth.currentUser;
  if (!user || !isAuthorizedAdminEmail(user.email)) return;
  const path = `keepsakes/${keepsakeId}/quizStats/summary`;
  try {
    await setDoc(doc(db, 'keepsakes', keepsakeId, 'quizStats', 'summary'), {
      ownerUid: user.uid,
      attempts: Math.max(0, Math.min(100000, Math.round(stats.attempts))),
      totalScorePct: Math.max(0, Math.min(10000000, Math.round(stats.totalScorePct))),
      lastScorePct: stats.lastScorePct === null ? -1 : Math.max(0, Math.min(100, Math.round(stats.lastScorePct))),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveCloudPreferences(
  keepsakeId: string,
  prefs: KeepsakePreferences
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !isAuthorizedAdminEmail(user.email)) return;
  const path = `keepsakes/${keepsakeId}/preferences/main`;
  const safeHidden = prefs.hiddenIds.slice(0, 150).map((id) => String(id).slice(0, 128));
  try {
    await setDoc(doc(db, 'keepsakes', keepsakeId, 'preferences', 'main'), {
      ownerUid: user.uid,
      heroMemoryId: (prefs.heroMemoryId || '').slice(0, 128),
      hiddenIds: safeHidden,
      songsCustomized: Boolean(prefs.songsCustomized),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export interface LiveKeepsakeCallbacks {
  onMainDoc: (docData: CloudKeepsakeDoc) => void;
  onMemories: (items: MemoryPhoto[]) => void;
  onVoiceNotes: (items: VoiceNote[]) => void;
  onDateIdeas: (items: DateIdea[]) => void;
  onQuizQuestions: (items: QuizQuestion[]) => void;
  onLoveNotes: (items: LoveNote[]) => void;
  onVideos: (items: VideoMemory[]) => void;
  onSongs: (items: YouTubeTrack[]) => void;
  onQuizStats: (stats: QuizStats) => void;
  onPreferences: (prefs: KeepsakePreferences) => void;
  onError?: (err: Error) => void;
}

export function subscribeToKeepsakePortal(
  keepsakeId: string,
  callbacks: LiveKeepsakeCallbacks
): () => void {
  const unsubs: (() => void)[] = [];

  const reportErr = (err: unknown, op: OperationType, path: string) => {
    try {
      handleFirestoreError(err, op, path);
    } catch (wrapped) {
      callbacks.onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
    }
  };

  const mainPath = `keepsakes/${keepsakeId}`;
  unsubs.push(
    onSnapshot(
      doc(db, 'keepsakes', keepsakeId),
      (snap) => {
        if (!snap.exists()) return;
        const d = snap.data();
        callbacks.onMainDoc({
          id: snap.id,
          ownerUid: d.ownerUid,
          ownerEmail: d.ownerEmail,
          coupleTitle: d.coupleTitle,
          subtitle: d.subtitle,
          loveLetter: d.loveLetter,
          anniversaryDate: d.anniversaryDate,
          swanConfig: d.swanConfig,
          isAdmin: true,
        });
      },
      (err) => reportErr(err, OperationType.GET, mainPath)
    )
  );

  const memPath = `keepsakes/${keepsakeId}/memories`;
  unsubs.push(
    onSnapshot(
      query(collection(db, memPath), limit(60)),
      (snap) => {
        callbacks.onMemories(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              src: data.src,
              title: data.title,
              caption: data.caption,
              dateLabel: data.dateLabel,
              category: data.category,
            };
          })
        );
      },
      (err) => reportErr(err, OperationType.LIST, memPath)
    )
  );

  const voicePath = `keepsakes/${keepsakeId}/voiceNotes`;
  unsubs.push(
    onSnapshot(
      query(collection(db, voicePath), limit(30)),
      (snap) => {
        callbacks.onVoiceNotes(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              title: data.title,
              note: data.note,
              recordedAt: data.recordedAt,
              durationSec: data.durationSec,
              audioDataUrl: data.audioDataUrl,
            };
          })
        );
      },
      (err) => reportErr(err, OperationType.LIST, voicePath)
    )
  );

  const datePath = `keepsakes/${keepsakeId}/dateIdeas`;
  unsubs.push(
    onSnapshot(
      query(collection(db, datePath), limit(60)),
      (snap) => {
        callbacks.onDateIdeas(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              title: data.title,
              category: data.category,
              note: data.note,
            };
          })
        );
      },
      (err) => reportErr(err, OperationType.LIST, datePath)
    )
  );

  const quizPath = `keepsakes/${keepsakeId}/quizQuestions`;
  unsubs.push(
    onSnapshot(
      query(collection(db, quizPath), limit(60)),
      (snap) => {
        callbacks.onQuizQuestions(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              question: data.question,
              options: Array.isArray(data.options) ? data.options : [],
              correctIndex: Number(data.correctIndex) || 0,
              revealNote: data.revealNote || '',
            };
          })
        );
      },
      (err) => reportErr(err, OperationType.LIST, quizPath)
    )
  );

  const notesPath = `keepsakes/${keepsakeId}/loveNotes`;
  unsubs.push(
    onSnapshot(
      query(collection(db, notesPath), limit(80)),
      (snap) => {
        callbacks.onLoveNotes(
          snap.docs.map((d) => {
            const data = d.data();
            const color = VALID_LOVE_NOTE_COLORS.includes(data.color)
              ? (data.color as LoveNoteColor)
              : 'blush';
            return {
              id: d.id,
              authorEmail: data.authorEmail || '',
              message: data.message || '',
              color,
              dateLabel: data.dateLabel || '',
            };
          })
        );
      },
      (err) => reportErr(err, OperationType.LIST, notesPath)
    )
  );

  const videosPath = `keepsakes/${keepsakeId}/videos`;
  unsubs.push(
    onSnapshot(
      query(collection(db, videosPath), limit(30)),
      (snap) => {
        callbacks.onVideos(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              title: data.title || 'Our Special Video',
              caption: data.caption || '',
              videoType: data.videoType || 'youtube',
              videoUrl: data.videoUrl || '',
              youtubeId: data.youtubeId || '',
              dateLabel: data.dateLabel || 'Video Keepsake',
            };
          })
        );
      },
      (err) => reportErr(err, OperationType.LIST, videosPath)
    )
  );

  const songsPath = `keepsakes/${keepsakeId}/songs`;
  unsubs.push(
    onSnapshot(
      query(collection(db, songsPath), limit(40)),
      (snap) => {
        const sorted = [...snap.docs].sort(
          (a, b) => (Number(a.data().sortOrder) || 0) - (Number(b.data().sortOrder) || 0)
        );
        callbacks.onSongs(
          sorted.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              videoId: data.videoId,
              url: data.url,
              fallbackTitle: data.fallbackTitle,
              subtitle: data.subtitle,
            };
          })
        );
      },
      (err) => reportErr(err, OperationType.LIST, songsPath)
    )
  );

  const statsPath = `keepsakes/${keepsakeId}/quizStats/summary`;
  unsubs.push(
    onSnapshot(
      doc(db, 'keepsakes', keepsakeId, 'quizStats', 'summary'),
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data();
        callbacks.onQuizStats({
          attempts: Number(data.attempts) || 0,
          totalScorePct: Number(data.totalScorePct) || 0,
          lastScorePct:
            typeof data.lastScorePct === 'number' && data.lastScorePct >= 0
              ? data.lastScorePct
              : null,
        });
      },
      (err) => reportErr(err, OperationType.GET, statsPath)
    )
  );

  const prefPath = `keepsakes/${keepsakeId}/preferences/main`;
  unsubs.push(
    onSnapshot(
      doc(db, 'keepsakes', keepsakeId, 'preferences', 'main'),
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data();
        callbacks.onPreferences({
          heroMemoryId: data.heroMemoryId || '',
          hiddenIds: Array.isArray(data.hiddenIds) ? data.hiddenIds : [],
          songsCustomized: Boolean(data.songsCustomized),
        });
      },
      (err) => reportErr(err, OperationType.GET, prefPath)
    )
  );

  return () => {
    unsubs.forEach((u) => u());
  };
}
