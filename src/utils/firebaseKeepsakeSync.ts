import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import {
  DateIdea,
  isAuthorizedAdminEmail,
  MemoryPhoto,
  QuizQuestion,
  SwanKeyHolderConfig,
  VoiceNote,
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
