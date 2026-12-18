import { useEffect, useRef, useState } from 'react';
import {
  Heart,
  Music,
  QrCode,
  ArrowDown,
  Download,
  Lock,
  ShieldCheck,
  LogOut,
  Menu,
  X,
  Edit3,
  Check,
  Sparkles,
} from 'lucide-react';
import {
  AUTHORIZED_ADMIN_EMAILS,
  DEFAULT_DATE_IDEAS,
  DEFAULT_LOVE_NOTES,
  DEFAULT_MEMORIES,
  DEFAULT_QUIZ_QUESTIONS,
  DEFAULT_QUIZ_STATS,
  DEFAULT_YOUTUBE_TRACKS,
  DateIdea,
  isAuthorizedAdminEmail,
  LoveNote,
  MemoryPhoto,
  QuizQuestion,
  resolveAssetUrl,
  SwanKeyHolderConfig,
  VideoMemory,
  VoiceNote,
  YouTubeTrack,
} from './data/keepsakeDefaults';
import {
  DEFAULT_KEEPSAKE_STATE,
  KeepsakeState,
  loadKeepsakeState,
  saveKeepsakeState,
} from './utils/storage';
import { exportStandaloneRomanticHtml } from './utils/exportHtml';
import { YouTubeMusicBar, YouTubeMusicHandle } from './components/YouTubeMusicBar';
import { VoiceMailSection } from './components/VoiceMailSection';
import { VideoKeepsakeSection } from './components/VideoKeepsakeSection';
import { MemoryGallery } from './components/MemoryGallery';
import { PinkSwanKeyHolder } from './components/PinkSwanKeyHolder';
import { FloatingHeartsOverlay } from './components/FloatingHeartsOverlay';
import { CursorSparkleTrail } from './components/CursorSparkleTrail';
import { AnniversaryTimer } from './components/AnniversaryTimer';
import { DateNightWheelSection } from './components/DateNightWheelSection';
import { CoupleQuizSection } from './components/CoupleQuizSection';
import { LoveNotesWallSection } from './components/LoveNotesWallSection';
import {
  auth,
  googleProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from './firebase';
import {
  CloudKeepsakeDoc,
  createOrUpdateCloudKeepsake,
  deleteCloudDateIdea,
  deleteCloudLoveNote,
  deleteCloudMemory,
  deleteCloudQuizQuestion,
  deleteCloudSong,
  deleteCloudVideo,
  deleteCloudVoiceNote,
  fetchAuthorizedKeepsake,
  PRIMARY_KEEPSAKE_ID,
  saveCloudDateIdea,
  saveCloudLoveNote,
  saveCloudMemory,
  saveCloudPreferences,
  saveCloudQuizQuestion,
  saveCloudQuizStats,
  saveCloudSong,
  saveCloudVideo,
  saveCloudVoiceNote,
  subscribeToKeepsakePortal,
} from './utils/firebaseKeepsakeSync';

export default function App() {
  const [state, setState] = useState<KeepsakeState>(DEFAULT_KEEPSAKE_STATE);
  const [loaded, setLoaded] = useState(false);
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [heartsEnabled, setHeartsEnabled] = useState(true);
  const [isExportingHtml, setIsExportingHtml] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Inline Hero Title & Subtitle Editing
  const [editingHero, setEditingHero] = useState(false);
  const [heroTitleDraft, setHeroTitleDraft] = useState('');
  const [heroSubtitleDraft, setHeroSubtitleDraft] = useState('');

  // Firebase Auth & Dual-Admin Cloud Sync state
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [cloudDoc, setCloudDoc] = useState<CloudKeepsakeDoc | null>(null);
  const [isSavingCloud, setIsSavingCloud] = useState(false);
  const [cloudStatusMessage, setCloudStatusMessage] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const searchParams =
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const requestedKeepsakeId = searchParams?.get('k') || PRIMARY_KEEPSAKE_ID;

  const [scannedKeepsakeView, setScannedKeepsakeView] = useState<boolean>(
    () => searchParams?.get('view') === 'keepsake'
  );
  const [qrRevealOpen, setQrRevealOpen] = useState<boolean>(
    () => searchParams?.get('view') === 'keepsake'
  );

  const musicBarRef = useRef<YouTubeMusicHandle | null>(null);
  const stateRef = useRef(state);
  const swanSyncTimerRef = useRef<number | null>(null);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    loadKeepsakeState().then((saved) => {
      setState(saved);
      setHeroTitleDraft(saved.coupleTitle);
      setHeroSubtitleDraft(saved.subtitle);
      setLoaded(true);
    });
  }, []);

  useEffect(() => {
    if (!loaded) return;
    saveKeepsakeState(state);
  }, [state, loaded]);

  // Strict two-account authentication gate
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (user) {
        const verifiedAndAllowed = Boolean(
          user.emailVerified && isAuthorizedAdminEmail(user.email)
        );
        if (!verifiedAndAllowed) {
          const rejectedEmail = user.email || 'this account';
          await signOut(auth).catch(() => {});
          setCurrentUser(null);
          setCloudDoc(null);
          setAuthError(
            `Access denied for ${rejectedEmail}. Only ${AUTHORIZED_ADMIN_EMAILS[0]} and ${AUTHORIZED_ADMIN_EMAILS[1]} may sign in.`
          );
          setAuthReady(true);
          return;
        }
        setAuthError(null);
      }
      setCurrentUser(user);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Live real-time Firestore subscription when an authorized admin signs in
  useEffect(() => {
    if (!authReady || !currentUser || !loaded) {
      if (!currentUser) setCloudDoc(null);
      return;
    }

    let cancelled = false;
    let unsubscribeLive: (() => void) | null = null;

    (async () => {
      try {
        let docData = await fetchAuthorizedKeepsake(requestedKeepsakeId);
        if (!docData && !cancelled) {
          const targetId =
            requestedKeepsakeId && /^[a-zA-Z0-9_-]{1,128}$/.test(requestedKeepsakeId)
              ? requestedKeepsakeId
              : PRIMARY_KEEPSAKE_ID;
          const cur = stateRef.current;
          await createOrUpdateCloudKeepsake({
            keepsakeId: targetId,
            coupleTitle: cur.coupleTitle,
            subtitle: cur.subtitle,
            loveLetter: cur.loveLetter,
            anniversaryDate: cur.anniversaryDate,
            swanConfig: cur.swanConfig,
            isNew: true,
          });
          docData = await fetchAuthorizedKeepsake(targetId);
        }
        if (cancelled || !docData) return;
        setCloudDoc(docData);

        unsubscribeLive = subscribeToKeepsakePortal(docData.id, {
          onMainDoc: (nextDoc) => {
            setCloudDoc(nextDoc);
            setState((prev) => ({
              ...prev,
              coupleTitle: nextDoc.coupleTitle || prev.coupleTitle,
              subtitle: nextDoc.subtitle || prev.subtitle,
              loveLetter: nextDoc.loveLetter || prev.loveLetter,
              anniversaryDate: nextDoc.anniversaryDate || prev.anniversaryDate,
              swanConfig: nextDoc.swanConfig ?? prev.swanConfig,
            }));
          },
          onMemories: (cloudMems) => {
            setState((prev) => {
              const hiddenSet = new Set(prev.hiddenIds);
              const memMap = new Map<string, MemoryPhoto>();
              DEFAULT_MEMORIES.forEach((m) => {
                if (!hiddenSet.has(m.id)) memMap.set(m.id, m);
              });
              prev.memories.forEach((m) => {
                if (!hiddenSet.has(m.id) && !DEFAULT_MEMORIES.some((dm) => dm.id === m.id)) {
                  memMap.set(m.id, m);
                }
              });
              cloudMems.forEach((cm) => {
                if (!hiddenSet.has(cm.id)) memMap.set(cm.id, cm);
              });
              return { ...prev, memories: Array.from(memMap.values()) };
            });
          },
          onVoiceNotes: (cloudVoices) => {
            setState((prev) => {
              const mergedVoices =
                cloudVoices.length > 0
                  ? [
                      ...cloudVoices,
                      ...prev.voiceNotes.filter(
                        (v) => !v.isSampleChime && !cloudVoices.some((cv) => cv.id === v.id)
                      ),
                    ]
                  : prev.voiceNotes;
              return { ...prev, voiceNotes: mergedVoices };
            });
          },
          onDateIdeas: (cloudIdeas) => {
            setState((prev) => {
              const hiddenSet = new Set(prev.hiddenIds);
              const ideaMap = new Map<string, DateIdea>();
              DEFAULT_DATE_IDEAS.forEach((d) => {
                if (!hiddenSet.has(d.id)) ideaMap.set(d.id, d);
              });
              cloudIdeas.forEach((ci) => {
                if (!hiddenSet.has(ci.id)) ideaMap.set(ci.id, ci);
              });
              return { ...prev, dateIdeas: Array.from(ideaMap.values()) };
            });
          },
          onQuizQuestions: (cloudQuestions) => {
            setState((prev) => {
              const hiddenSet = new Set(prev.hiddenIds);
              const quizMap = new Map<string, QuizQuestion>();
              DEFAULT_QUIZ_QUESTIONS.forEach((q) => {
                if (!hiddenSet.has(q.id)) quizMap.set(q.id, q);
              });
              cloudQuestions.forEach((cq) => {
                if (!hiddenSet.has(cq.id)) quizMap.set(cq.id, cq);
              });
              return { ...prev, quizQuestions: Array.from(quizMap.values()) };
            });
          },
          onLoveNotes: (cloudNotes) => {
            setState((prev) => {
              const hiddenSet = new Set(prev.hiddenIds);
              const notesMap = new Map<string, LoveNote>();
              cloudNotes.forEach((cn) => {
                if (!hiddenSet.has(cn.id)) notesMap.set(cn.id, cn);
              });
              DEFAULT_LOVE_NOTES.forEach((dn) => {
                if (!hiddenSet.has(dn.id) && !notesMap.has(dn.id)) notesMap.set(dn.id, dn);
              });
              return { ...prev, loveNotes: Array.from(notesMap.values()) };
            });
          },
          onVideos: (cloudVideos) => {
            setState((prev) => {
              const localOnly = prev.videos.filter(
                (v) =>
                  v.videoType === 'upload' &&
                  v.videoUrl.length > 840000 &&
                  !cloudVideos.some((cv) => cv.id === v.id)
              );
              return { ...prev, videos: [...cloudVideos, ...localOnly] };
            });
          },
          onSongs: (cloudSongs) => {
            setState((prev) => {
              if (cloudSongs.length > 0) {
                return { ...prev, songs: cloudSongs, songsCustomized: true };
              }
              return prev;
            });
          },
          onQuizStats: (stats) => {
            setState((prev) => ({ ...prev, quizStats: stats }));
          },
          onPreferences: (prefs) => {
            setState((prev) => {
              const hiddenSet = new Set(prefs.hiddenIds);
              return {
                ...prev,
                heroMemoryId: prefs.heroMemoryId || prev.heroMemoryId,
                hiddenIds: prefs.hiddenIds,
                songsCustomized: prefs.songsCustomized,
                songs: !prefs.songsCustomized ? DEFAULT_YOUTUBE_TRACKS : prev.songs,
                memories: prev.memories.filter((m) => !hiddenSet.has(m.id)),
                dateIdeas: prev.dateIdeas.filter((d) => !hiddenSet.has(d.id)),
                quizQuestions: prev.quizQuestions.filter((q) => !hiddenSet.has(q.id)),
                loveNotes: prev.loveNotes.filter((n) => !hiddenSet.has(n.id)),
              };
            });
          },
          onError: (err) => {
            if (!cancelled) setAuthError(err.message);
          },
        });
      } catch (err) {
        if (!cancelled) {
          setAuthError(err instanceof Error ? err.message : 'Unable to load cloud keepsake.');
        }
      }
    })();

    return () => {
      cancelled = true;
      unsubscribeLive?.();
    };
  }, [authReady, currentUser, loaded, requestedKeepsakeId]);

  const isSignedInAdmin = Boolean(
    currentUser?.emailVerified && isAuthorizedAdminEmail(currentUser.email)
  );

  const activeKeepsakeId = cloudDoc?.id || PRIMARY_KEEPSAKE_ID;

  const persistPreferences = (nextHeroId: string, nextHiddenIds: string[], songsCustomized: boolean) => {
    if (!isSignedInAdmin) return;
    saveCloudPreferences(activeKeepsakeId, {
      heroMemoryId: nextHeroId,
      hiddenIds: nextHiddenIds,
      songsCustomized,
    }).catch(() => {});
  };

  const handleSignInGoogle = async () => {
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (!cred.user.emailVerified || !isAuthorizedAdminEmail(cred.user.email)) {
        const rejectedEmail = cred.user.email || 'this account';
        await signOut(auth);
        setAuthError(
          `Access denied for ${rejectedEmail}. Only ${AUTHORIZED_ADMIN_EMAILS[0]} and ${AUTHORIZED_ADMIN_EMAILS[1]} can access this portal.`
        );
      }
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Google sign-in was cancelled or blocked.'
      );
    }
  };

  const handleSignOutGoogle = async () => {
    await signOut(auth);
    setCloudDoc(null);
  };

  const handleSaveToCloud = async () => {
    if (!isSignedInAdmin) return;
    setIsSavingCloud(true);
    setCloudStatusMessage(null);
    try {
      await createOrUpdateCloudKeepsake({
        keepsakeId: activeKeepsakeId,
        coupleTitle: state.coupleTitle,
        subtitle: state.subtitle,
        loveLetter: state.loveLetter,
        anniversaryDate: state.anniversaryDate,
        swanConfig: state.swanConfig,
        isNew: !cloudDoc,
      });

      const customVoices = state.voiceNotes.filter((v) => v.audioDataUrl);
      for (const voice of customVoices) {
        await saveCloudVoiceNote(activeKeepsakeId, voice);
      }

      for (const note of state.loveNotes) {
        if (note.id.startsWith('note-')) {
          await saveCloudLoveNote(activeKeepsakeId, note);
        }
      }

      for (const vid of state.videos) {
        if (vid.videoUrl.length <= 840000) {
          await saveCloudVideo(activeKeepsakeId, vid);
        }
      }

      await saveCloudPreferences(activeKeepsakeId, {
        heroMemoryId: state.heroMemoryId,
        hiddenIds: state.hiddenIds,
        songsCustomized: state.songsCustomized,
      });

      const refreshed = await fetchAuthorizedKeepsake(activeKeepsakeId);
      setCloudDoc(refreshed);
      setCloudStatusMessage('Synced live across both admins');
      window.setTimeout(() => setCloudStatusMessage(null), 3200);
    } catch (err) {
      setCloudStatusMessage(err instanceof Error ? err.message : 'Cloud sync failed');
    } finally {
      setIsSavingCloud(false);
    }
  };

  const handleToggleMusic = () => {
    musicBarRef.current?.toggle();
  };

  const handlePauseMusicForMedia = () => {
    musicBarRef.current?.pause();
  };

  const handleSaveHeroText = (e: React.FormEvent) => {
    e.preventDefault();
    const nextTitle = heroTitleDraft.trim().slice(0, 120) || 'Our Forever Keepsake';
    const nextSubtitle = heroSubtitleDraft.trim().slice(0, 280) || state.subtitle;
    setState((prev) => ({
      ...prev,
      coupleTitle: nextTitle,
      subtitle: nextSubtitle,
    }));
    setEditingHero(false);
    if (isSignedInAdmin) {
      createOrUpdateCloudKeepsake({
        keepsakeId: activeKeepsakeId,
        coupleTitle: nextTitle,
        subtitle: nextSubtitle,
        loveLetter: state.loveLetter,
        anniversaryDate: state.anniversaryDate,
        swanConfig: state.swanConfig,
        isNew: !cloudDoc,
      }).catch(() => {});
    }
  };

  const handleAddVoiceNote = (note: VoiceNote) => {
    setState((prev) => ({
      ...prev,
      voiceNotes: [note, ...prev.voiceNotes],
    }));
    if (isSignedInAdmin && note.audioDataUrl) {
      saveCloudVoiceNote(activeKeepsakeId, note).catch(() => {});
    }
  };

  const handleDeleteVoiceNote = (id: string) => {
    setState((prev) => ({
      ...prev,
      voiceNotes: prev.voiceNotes.filter((v) => v.id !== id),
    }));
    if (isSignedInAdmin) {
      deleteCloudVoiceNote(activeKeepsakeId, id).catch(() => {});
    }
  };

  const handleUpdateLoveLetter = (loveLetter: string) => {
    setState((prev) => ({ ...prev, loveLetter }));
    if (isSignedInAdmin) {
      createOrUpdateCloudKeepsake({
        keepsakeId: activeKeepsakeId,
        coupleTitle: state.coupleTitle,
        subtitle: state.subtitle,
        loveLetter,
        anniversaryDate: state.anniversaryDate,
        swanConfig: state.swanConfig,
        isNew: !cloudDoc,
      }).catch(() => {});
    }
  };

  const handleUpdateAnniversaryDate = (anniversaryDate: string) => {
    setState((prev) => ({ ...prev, anniversaryDate }));
    if (isSignedInAdmin) {
      createOrUpdateCloudKeepsake({
        keepsakeId: activeKeepsakeId,
        coupleTitle: state.coupleTitle,
        subtitle: state.subtitle,
        loveLetter: state.loveLetter,
        anniversaryDate,
        swanConfig: state.swanConfig,
        isNew: !cloudDoc,
      }).catch(() => {});
    }
  };

  const handleAddMemory = (memory: MemoryPhoto) => {
    setState((prev) => ({
      ...prev,
      memories: [memory, ...prev.memories],
    }));
    if (isSignedInAdmin) {
      saveCloudMemory(activeKeepsakeId, memory).catch(() => {});
    }
  };

  const handleUpdateMemory = (id: string, patch: Partial<MemoryPhoto>) => {
    setState((prev) => {
      const nextMemories = prev.memories.map((m) => (m.id === id ? { ...m, ...patch } : m));
      const updated = nextMemories.find((m) => m.id === id);
      if (updated && isSignedInAdmin) {
        saveCloudMemory(activeKeepsakeId, updated).catch(() => {});
      }
      return { ...prev, memories: nextMemories };
    });
  };

  const handleDeleteMemory = (id: string) => {
    const isDefault = DEFAULT_MEMORIES.some((m) => m.id === id);
    setState((prev) => {
      const remaining = prev.memories.filter((m) => m.id !== id);
      const nextHeroId =
        prev.heroMemoryId === id ? remaining[0]?.id || '' : prev.heroMemoryId;
      const nextHiddenIds =
        isDefault && !prev.hiddenIds.includes(id)
          ? [...prev.hiddenIds, id]
          : prev.hiddenIds;
      persistPreferences(nextHeroId, nextHiddenIds, prev.songsCustomized);
      return {
        ...prev,
        memories: remaining,
        heroMemoryId: nextHeroId,
        hiddenIds: nextHiddenIds,
      };
    });
    if (isSignedInAdmin) {
      deleteCloudMemory(activeKeepsakeId, id).catch(() => {});
    }
  };

  const handleSetHeroMemory = (id: string) => {
    setState((prev) => {
      persistPreferences(id, prev.hiddenIds, prev.songsCustomized);
      return { ...prev, heroMemoryId: id };
    });
  };

  const handleAddDateIdea = (idea: DateIdea) => {
    setState((prev) => ({
      ...prev,
      dateIdeas: [...prev.dateIdeas, idea],
    }));
    if (isSignedInAdmin) {
      saveCloudDateIdea(activeKeepsakeId, idea).catch(() => {});
    }
  };

  const handleDeleteDateIdea = (id: string) => {
    const isDefault = DEFAULT_DATE_IDEAS.some((d) => d.id === id);
    setState((prev) => {
      const nextHiddenIds =
        isDefault && !prev.hiddenIds.includes(id)
          ? [...prev.hiddenIds, id]
          : prev.hiddenIds;
      if (isDefault) {
        persistPreferences(prev.heroMemoryId, nextHiddenIds, prev.songsCustomized);
      }
      return {
        ...prev,
        dateIdeas: prev.dateIdeas.filter((d) => d.id !== id),
        hiddenIds: nextHiddenIds,
      };
    });
    if (isSignedInAdmin) {
      deleteCloudDateIdea(activeKeepsakeId, id).catch(() => {});
    }
  };

  const handleAddQuizQuestion = (q: QuizQuestion) => {
    setState((prev) => ({
      ...prev,
      quizQuestions: [...prev.quizQuestions, q],
    }));
    if (isSignedInAdmin) {
      saveCloudQuizQuestion(activeKeepsakeId, q).catch(() => {});
    }
  };

  const handleDeleteQuizQuestion = (id: string) => {
    const isDefault = DEFAULT_QUIZ_QUESTIONS.some((q) => q.id === id);
    setState((prev) => {
      const nextHiddenIds =
        isDefault && !prev.hiddenIds.includes(id)
          ? [...prev.hiddenIds, id]
          : prev.hiddenIds;
      if (isDefault) {
        persistPreferences(prev.heroMemoryId, nextHiddenIds, prev.songsCustomized);
      }
      return {
        ...prev,
        quizQuestions: prev.quizQuestions.filter((q) => q.id !== id),
        hiddenIds: nextHiddenIds,
      };
    });
    if (isSignedInAdmin) {
      deleteCloudQuizQuestion(activeKeepsakeId, id).catch(() => {});
    }
  };

  const handleRecordQuizAttempt = (scorePct: number) => {
    setState((prev) => {
      const nextStats = {
        attempts: prev.quizStats.attempts + 1,
        totalScorePct: prev.quizStats.totalScorePct + scorePct,
        lastScorePct: scorePct,
      };
      if (isSignedInAdmin) {
        saveCloudQuizStats(activeKeepsakeId, nextStats).catch(() => {});
      }
      return { ...prev, quizStats: nextStats };
    });
  };

  const handleResetQuizStats = () => {
    setState((prev) => {
      if (isSignedInAdmin) {
        saveCloudQuizStats(activeKeepsakeId, DEFAULT_QUIZ_STATS).catch(() => {});
      }
      return { ...prev, quizStats: DEFAULT_QUIZ_STATS };
    });
  };

  const handleAddLoveNote = (note: LoveNote) => {
    setState((prev) => ({
      ...prev,
      loveNotes: [note, ...prev.loveNotes],
    }));
    if (isSignedInAdmin) {
      saveCloudLoveNote(activeKeepsakeId, note).catch(() => {});
    }
  };

  const handleDeleteLoveNote = (id: string) => {
    const isDefault = DEFAULT_LOVE_NOTES.some((n) => n.id === id);
    setState((prev) => {
      const nextHiddenIds =
        isDefault && !prev.hiddenIds.includes(id)
          ? [...prev.hiddenIds, id]
          : prev.hiddenIds;
      if (isDefault) {
        persistPreferences(prev.heroMemoryId, nextHiddenIds, prev.songsCustomized);
      }
      return {
        ...prev,
        loveNotes: prev.loveNotes.filter((n) => n.id !== id),
        hiddenIds: nextHiddenIds,
      };
    });
    if (isSignedInAdmin) {
      deleteCloudLoveNote(activeKeepsakeId, id).catch(() => {});
    }
  };

  const handleAddVideo = (video: VideoMemory) => {
    setState((prev) => ({
      ...prev,
      videos: [video, ...prev.videos],
    }));
    if (isSignedInAdmin && video.videoUrl.length <= 840000) {
      saveCloudVideo(activeKeepsakeId, video).catch(() => {});
    }
  };

  const handleDeleteVideo = (id: string) => {
    setState((prev) => ({
      ...prev,
      videos: prev.videos.filter((v) => v.id !== id),
    }));
    if (isSignedInAdmin) {
      deleteCloudVideo(activeKeepsakeId, id).catch(() => {});
    }
  };

  const syncPlaylistToCloud = (nextSongs: YouTubeTrack[], songsCustomized: boolean) => {
    if (!isSignedInAdmin) return;
    persistPreferences(stateRef.current.heroMemoryId, stateRef.current.hiddenIds, songsCustomized);
    nextSongs.forEach((song, idx) => {
      saveCloudSong(activeKeepsakeId, song, idx).catch(() => {});
    });
  };

  const handleAddSong = (track: YouTubeTrack) => {
    setState((prev) => {
      const nextSongs = [...prev.songs, track];
      syncPlaylistToCloud(nextSongs, true);
      return { ...prev, songs: nextSongs, songsCustomized: true };
    });
  };

  const handleRenameSong = (id: string, nextTitle: string) => {
    setState((prev) => {
      const nextSongs = prev.songs.map((s) =>
        s.id === id ? { ...s, fallbackTitle: nextTitle.slice(0, 120) } : s
      );
      syncPlaylistToCloud(nextSongs, true);
      return { ...prev, songs: nextSongs, songsCustomized: true };
    });
  };

  const handleDeleteSong = (id: string) => {
    setState((prev) => {
      if (prev.songs.length <= 1) return prev;
      const nextSongs = prev.songs.filter((s) => s.id !== id);
      if (isSignedInAdmin) {
        if (!prev.songsCustomized) {
          syncPlaylistToCloud(nextSongs, true);
        } else {
          deleteCloudSong(activeKeepsakeId, id).catch(() => {});
          persistPreferences(prev.heroMemoryId, prev.hiddenIds, true);
        }
      }
      return { ...prev, songs: nextSongs, songsCustomized: true };
    });
  };

  const handleRestoreDefaultSongs = () => {
    setState((prev) => {
      if (isSignedInAdmin) {
        prev.songs.forEach((s) => {
          deleteCloudSong(activeKeepsakeId, s.id).catch(() => {});
        });
        persistPreferences(prev.heroMemoryId, prev.hiddenIds, false);
      }
      return { ...prev, songs: DEFAULT_YOUTUBE_TRACKS, songsCustomized: false };
    });
  };

  const handleUpdateSwanConfig = (swanConfig: SwanKeyHolderConfig) => {
    setState((prev) => ({ ...prev, swanConfig }));
    if (swanSyncTimerRef.current !== null) {
      window.clearTimeout(swanSyncTimerRef.current);
    }
    if (isSignedInAdmin) {
      swanSyncTimerRef.current = window.setTimeout(() => {
        const cur = stateRef.current;
        createOrUpdateCloudKeepsake({
          keepsakeId: activeKeepsakeId,
          coupleTitle: cur.coupleTitle,
          subtitle: cur.subtitle,
          loveLetter: cur.loveLetter,
          anniversaryDate: cur.anniversaryDate,
          swanConfig,
          isNew: !cloudDoc,
        }).catch(() => {});
      }, 650);
    }
  };

  const handleExportHtml = async () => {
    setIsExportingHtml(true);
    try {
      const html = await exportStandaloneRomanticHtml({
        coupleTitle: state.coupleTitle,
        subtitle: state.subtitle,
        loveLetter: state.loveLetter,
        memories: state.memories,
        voiceNotes: state.voiceNotes,
      });
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'our-pink-swan-memories.html';
      link.click();
      URL.revokeObjectURL(url);
    } finally {
      setIsExportingHtml(false);
    }
  };

  const scrollToSection = (id: string) => {
    setMobileMenuOpen(false);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const heroMemory =
    state.memories.find((m) => m.id === state.heroMemoryId) ?? state.memories[0] ?? DEFAULT_MEMORIES[0];

  // Strict Two-Account Portal Gate: ONLY yitnabereket18@gmail.com and bruktawitwoubshet@gmail.com can access
  if (!authReady || !isSignedInAdmin) {
    return (
      <div className="min-h-screen bg-[#FDFBF9] text-[#1F171A] flex items-center justify-center p-6 relative overflow-hidden">
        <FloatingHeartsOverlay enabled={heartsEnabled} />
        <CursorSparkleTrail />
        <div className="relative z-30 max-w-md w-full bg-white border border-[rgba(190,24,93,0.16)] rounded-2xl p-8 text-center space-y-5">
          <div className="w-14 h-14 mx-auto rounded-full bg-[#FFF5F7] border border-[rgba(190,24,93,0.16)] flex items-center justify-center text-[#BE185D]">
            <Lock className="w-6 h-6" />
          </div>

          <div>
            <p className="text-xs font-medium text-[#BE185D] mb-1">
              Pink Swan Private Portal
            </p>
            <h1 className="font-display text-3xl font-semibold text-[#1F171A]">
              Sign In to Enter
            </h1>
            <p className="mt-2 text-sm text-[#6E5B62] leading-relaxed">
              This private portal is restricted exclusively to its two co-admins. Both accounts share full control over memories, voice notes, videos, songs, date wheel, quiz, notes wall, and key holder settings.
            </p>
          </div>

          <div className="rounded-xl bg-[#FFF5F7] border border-[rgba(190,24,93,0.12)] px-4 py-3 text-xs text-[#6E5B62] font-mono leading-relaxed">
            <div>{AUTHORIZED_ADMIN_EMAILS[0]}</div>
            <div>{AUTHORIZED_ADMIN_EMAILS[1]}</div>
          </div>

          {!authReady ? (
            <p className="text-xs text-[#6E5B62]">Checking authentication...</p>
          ) : (
            <button
              type="button"
              onClick={handleSignInGoogle}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold rounded-xl bg-[#BE185D] text-white hover:bg-[#9D174D] transition-colors cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              Sign in with Google
            </button>
          )}

          {authError && (
            <p className="text-xs font-medium text-[#BE185D]" role="alert">
              {authError}
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FDFBF9] text-[#1F171A] pb-24 relative">
      <FloatingHeartsOverlay enabled={heartsEnabled} />
      <CursorSparkleTrail />

      {/* Romantic QR Scan Envelope Reveal Overlay */}
      {scannedKeepsakeView && qrRevealOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#1F171A]/75 backdrop-blur-md flex items-center justify-center p-5"
          role="dialog"
          aria-modal="true"
          aria-label="Open your Pink Swan Keepsake"
        >
          <div className="max-w-md w-full bg-[#FDFBF9] border border-[rgba(190,24,93,0.28)] rounded-3xl p-8 text-center space-y-6 shadow-2xl">
            <div className="w-16 h-16 mx-auto rounded-full bg-[#FFF5F7] border border-[rgba(190,24,93,0.2)] flex items-center justify-center text-[#BE185D]">
              <Heart className="w-7 h-7 fill-[#F472B6] text-[#BE185D]" />
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium tracking-wide text-[#BE185D]">
                Pink Swan QR Keepsake · {state.swanConfig.engraving || 'Forever Us'}
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#1F171A] leading-tight">
                {state.coupleTitle}
              </h2>
              <p className="text-sm text-[#6E5B62] leading-relaxed">
                Tap below to unwrap our photos, listen to voice notes, read your letter, and start our song together.
              </p>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  setQrRevealOpen(false);
                  musicBarRef.current?.play();
                }}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 text-sm font-semibold rounded-xl bg-[#BE185D] text-white hover:bg-[#9D174D] transition-colors cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                Open Keepsake &amp; Play Our Song
              </button>
              <button
                type="button"
                onClick={() => setQrRevealOpen(false)}
                className="w-full py-2 text-xs font-medium text-[#6E5B62] hover:text-[#1F171A] cursor-pointer"
              >
                Enter quietly without music
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Strict 3-Zone Top Bar Contract + Mobile Jump Drawer */}
      <header className="sticky top-0 z-30 bg-[#FDFBF9]/92 backdrop-blur-md border-b border-[rgba(190,24,93,0.1)]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <a
            href="#our-story"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="font-display text-2xl font-semibold tracking-tight text-[#1F171A] whitespace-nowrap shrink-0"
          >
            Pink Swan
          </a>

          {/* Zone 2: Concise Single-Line Text Navigation Links (Desktop) */}
          <nav className="hidden lg:flex items-center gap-5 text-sm font-medium text-[#6E5B62]">
            <a
              href="#voice-mail"
              className="hover:text-[#BE185D] transition-colors whitespace-nowrap shrink-0"
            >
              Voice Mail
            </a>
            <a
              href="#video-memories"
              className="hover:text-[#BE185D] transition-colors whitespace-nowrap shrink-0"
            >
              Video
            </a>
            <a
              href="#memories"
              className="hover:text-[#BE185D] transition-colors whitespace-nowrap shrink-0"
            >
              Memories
            </a>
            <a
              href="#date-wheel"
              className="hover:text-[#BE185D] transition-colors whitespace-nowrap shrink-0"
            >
              Date Wheel
            </a>
            <a
              href="#couple-quiz"
              className="hover:text-[#BE185D] transition-colors whitespace-nowrap shrink-0"
            >
              Quiz
            </a>
            <a
              href="#love-notes"
              className="hover:text-[#BE185D] transition-colors whitespace-nowrap shrink-0"
            >
              Notes Wall
            </a>
            {!scannedKeepsakeView && (
              <a
                href="#swan-studio"
                className="hover:text-[#BE185D] transition-colors whitespace-nowrap shrink-0"
              >
                Key Holder
              </a>
            )}
          </nav>

          {/* Zone 3: Floating Heart Toggle + Primary Song Action + Mobile Menu */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setHeartsEnabled((prev) => !prev)}
              aria-pressed={heartsEnabled}
              title={heartsEnabled ? 'Pause floating hearts' : 'Show floating hearts'}
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                heartsEnabled
                  ? 'border-[#F472B6] bg-[#FFF5F7] text-[#BE185D]'
                  : 'border-[rgba(190,24,93,0.18)] bg-white text-[#6E5B62] hover:text-[#1F171A]'
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${heartsEnabled ? 'fill-[#F472B6] text-[#BE185D]' : ''}`} />
              <span className="hidden sm:inline">{heartsEnabled ? 'Hearts On' : 'Hearts'}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleMusic}
              className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 text-xs font-semibold rounded-lg bg-[#BE185D] text-white hover:bg-[#9D174D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Music className="w-3.5 h-3.5" />
              <span>{musicPlaying ? 'Pause' : 'Play Song'}</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-expanded={mobileMenuOpen}
              aria-label="Open section menu"
              className="lg:hidden w-9 h-9 rounded-lg border border-[rgba(190,24,93,0.18)] bg-white text-[#1F171A] flex items-center justify-center cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Quick-Jump Menu */}
        {mobileMenuOpen && (
          <nav
            aria-label="Mobile sections"
            className="lg:hidden border-t border-[rgba(190,24,93,0.1)] bg-[#FDFBF9] px-4 py-3 flex flex-wrap gap-2"
          >
            {[
              { id: 'voice-mail', label: 'Voice Mail' },
              { id: 'video-memories', label: 'Video' },
              { id: 'memories', label: 'Memories' },
              { id: 'date-wheel', label: 'Date Wheel' },
              { id: 'couple-quiz', label: 'Quiz' },
              { id: 'love-notes', label: 'Notes Wall' },
              ...(!scannedKeepsakeView ? [{ id: 'swan-studio', label: 'Key Holder' }] : []),
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
                className="px-3 py-1.5 text-xs font-medium rounded-lg bg-white border border-[rgba(190,24,93,0.16)] text-[#1F171A] hover:bg-[#FFF5F7] hover:text-[#BE185D] whitespace-nowrap cursor-pointer"
              >
                {item.label}
              </button>
            ))}
          </nav>
        )}
      </header>

      {/* Split-Screen Hero */}
      <main className="relative z-10">
        <section
          id="our-story"
          className="mx-auto max-w-6xl px-4 sm:px-6 pt-10 pb-12 lg:pt-14 lg:pb-16"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            {/* Left Typographic Hierarchy + Inline Editor + Love Anniversary Timer */}
            <div className="lg:col-span-6 flex flex-col justify-center">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <p className="text-xs font-medium tracking-wide text-[#BE185D]">
                  Live Sync Active · {currentUser?.email}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    if (!editingHero) {
                      setHeroTitleDraft(state.coupleTitle);
                      setHeroSubtitleDraft(state.subtitle);
                    }
                    setEditingHero((v) => !v);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#6E5B62] hover:text-[#BE185D] cursor-pointer"
                >
                  <Edit3 className="w-3 h-3" />
                  {editingHero ? 'Cancel' : 'Edit Title'}
                </button>
              </div>

              {editingHero ? (
                <form
                  onSubmit={handleSaveHeroText}
                  className="rounded-2xl bg-white border border-[rgba(190,24,93,0.2)] p-4 space-y-3 mb-2"
                >
                  <input
                    type="text"
                    maxLength={120}
                    value={heroTitleDraft}
                    onChange={(e) => setHeroTitleDraft(e.target.value)}
                    aria-label="Hero couple title"
                    className="w-full px-3.5 py-2 font-display text-2xl font-semibold rounded-xl border border-[rgba(190,24,93,0.18)] bg-[#FDFBF9] text-[#1F171A] focus:outline-none focus:ring-2 focus:ring-[#F472B6]"
                  />
                  <textarea
                    rows={2}
                    maxLength={280}
                    value={heroSubtitleDraft}
                    onChange={(e) => setHeroSubtitleDraft(e.target.value)}
                    aria-label="Hero subtitle"
                    className="w-full px-3.5 py-2 text-sm rounded-xl border border-[rgba(190,24,93,0.18)] bg-[#FDFBF9] text-[#1F171A] focus:outline-none focus:ring-2 focus:ring-[#F472B6] resize-none"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#BE185D] text-white hover:bg-[#9D174D] cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" /> Save Hero Text
                  </button>
                </form>
              ) : (
                <>
                  <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-semibold tracking-tight text-[#1F171A] leading-[1.08] text-balance">
                    {state.coupleTitle}
                  </h1>

                  <p className="mt-4 text-base sm:text-lg text-[#6E5B62] leading-relaxed max-w-xl">
                    {state.subtitle}
                  </p>
                </>
              )}

              {/* Both Admins Have Full Edit Privileges */}
              <AnniversaryTimer
                anniversaryDate={state.anniversaryDate}
                editable={true}
                onChangeDate={handleUpdateAnniversaryDate}
              />

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    if (!musicPlaying) handleToggleMusic();
                    scrollToSection('voice-mail');
                  }}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold rounded-xl bg-[#BE185D] text-white hover:bg-[#9D174D] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Heart className="w-4 h-4" />
                  Listen to Voice Mail &amp; Music
                </button>

                {!scannedKeepsakeView ? (
                  <button
                    type="button"
                    onClick={() => scrollToSection('date-wheel')}
                    className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold rounded-xl border border-[rgba(190,24,93,0.24)] bg-white text-[#1F171A] hover:bg-[#FFF5F7] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <QrCode className="w-4 h-4 text-[#BE185D]" />
                    Spin Date Wheel
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => scrollToSection('memories')}
                    className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold rounded-xl border border-[rgba(190,24,93,0.24)] bg-white text-[#1F171A] hover:bg-[#FFF5F7] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <ArrowDown className="w-4 h-4 text-[#BE185D]" />
                    Browse Our Memories
                  </button>
                )}
              </div>
            </div>

            {/* Right Dominant Hero Visual */}
            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[360px] lg:min-h-[500px] rounded-2xl overflow-hidden border border-[rgba(190,24,93,0.14)] bg-[#FFF5F7]">
                <img
                  src={resolveAssetUrl(heroMemory.src)}
                  alt={heroMemory.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full lg:absolute lg:inset-0 object-cover object-top"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent p-6 text-white">
                  <div className="text-xs text-white/80 mb-1">
                    {heroMemory.dateLabel} · {state.swanConfig.engraving}
                  </div>
                  <p className="font-display text-2xl font-medium leading-snug">
                    “{heroMemory.caption}”
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Full-Width 3-Column Summary Row Below Hero Split */}
          <div className="mt-10 pt-8 border-t border-[rgba(190,24,93,0.1)] grid grid-cols-1 sm:grid-cols-3 gap-6">
            <div>
              <div className="font-display text-2xl font-semibold text-[#1F171A] tabular-nums">
                {state.memories.length} Cherished Photos
              </div>
              <p className="text-sm text-[#6E5B62] mt-1">
                Shared frames, custom hero cover, and editable captions.
              </p>
            </div>
            <div>
              <div className="font-display text-2xl font-semibold text-[#1F171A] tabular-nums">
                {state.songs.length} Background Songs
              </div>
              <p className="text-sm text-[#6E5B62] mt-1">
                Plays softly beneath your letters, videos, wheel, and quiz.
              </p>
            </div>
            <div>
              <div className="font-display text-2xl font-semibold text-[#1F171A]">
                Real-Time Dual Sync
              </div>
              <p className="text-sm text-[#6E5B62] mt-1">
                Changes by either admin appear live across both phones.
              </p>
            </div>
          </div>
        </section>

        {/* Voice Mail & Written Keepsake */}
        <VoiceMailSection
          voiceNotes={state.voiceNotes}
          loveLetter={state.loveLetter}
          readOnlyMode={false}
          onAddVoiceNote={handleAddVoiceNote}
          onDeleteVoiceNote={handleDeleteVoiceNote}
          onUpdateLoveLetter={handleUpdateLoveLetter}
          onVoicePlaybackStart={handlePauseMusicForMedia}
        />

        {/* Dedicated Romantic Video Memory Player */}
        <VideoKeepsakeSection
          videos={state.videos}
          onAddVideo={handleAddVideo}
          onDeleteVideo={handleDeleteVideo}
          onVideoPlaybackStart={handlePauseMusicForMedia}
        />

        {/* Shared Photo Memories Gallery */}
        <MemoryGallery
          memories={state.memories}
          heroMemoryId={heroMemory.id}
          readOnlyMode={false}
          onAddMemory={handleAddMemory}
          onUpdateMemory={handleUpdateMemory}
          onDeleteMemory={handleDeleteMemory}
          onSetHeroMemory={handleSetHeroMemory}
        />

        {/* Interactive Date Night Idea Wheel */}
        <DateNightWheelSection
          ideas={state.dateIdeas}
          canManage={true}
          onAddIdea={handleAddDateIdea}
          onDeleteIdea={handleDeleteDateIdea}
        />

        {/* Interactive Couple Quiz with Summary Stats */}
        <CoupleQuizSection
          questions={state.quizQuestions}
          quizStats={state.quizStats}
          canManage={true}
          onAddQuestion={handleAddQuizQuestion}
          onDeleteQuestion={handleDeleteQuizQuestion}
          onRecordQuizAttempt={handleRecordQuizAttempt}
          onResetQuizStats={handleResetQuizStats}
        />

        {/* Interactive Love Notes Wall */}
        <LoveNotesWallSection
          notes={state.loveNotes}
          currentUserEmail={currentUser?.email || AUTHORIZED_ADMIN_EMAILS[0]}
          onAddNote={handleAddLoveNote}
          onDeleteNote={handleDeleteLoveNote}
        />

        {/* Pink Swan QR Key Holder Studio */}
        {!scannedKeepsakeView && (
          <div className="border-t border-[rgba(190,24,93,0.1)] bg-[#FFF5F7]/45">
            <PinkSwanKeyHolder
              config={state.swanConfig}
              userEmail={currentUser?.email ?? null}
              cloudSynced={Boolean(cloudDoc)}
              isSavingCloud={isSavingCloud}
              cloudStatusMessage={cloudStatusMessage}
              onChange={handleUpdateSwanConfig}
              onSignInGoogle={handleSignInGoogle}
              onSignOutGoogle={handleSignOutGoogle}
              onSaveToCloud={handleSaveToCloud}
              onPreviewScan={() => {
                setScannedKeepsakeView(true);
                setQrRevealOpen(true);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onExportHtml={handleExportHtml}
              isExportingHtml={isExportingHtml}
            />
          </div>
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 py-10 border-t border-[rgba(190,24,93,0.1)] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#6E5B62]">
        <div className="flex items-center gap-3">
          <span>Pink Swan Keepsake · {state.swanConfig.engraving || 'Forever Us'}</span>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={handleSignOutGoogle}
            className="inline-flex items-center gap-1 text-[#6E5B62] hover:text-[#BE185D] cursor-pointer"
          >
            <LogOut className="w-3 h-3" /> Sign Out
          </button>
        </div>
        <div className="flex items-center gap-5">
          {scannedKeepsakeView ? (
            <button
              type="button"
              onClick={() => {
                setScannedKeepsakeView(false);
                setQrRevealOpen(false);
                window.setTimeout(() => scrollToSection('swan-studio'), 80);
              }}
              className="text-[#BE185D] font-medium hover:underline cursor-pointer"
            >
              Open Pink Swan Key Holder Studio
            </button>
          ) : (
            <button
              type="button"
              onClick={handleExportHtml}
              disabled={isExportingHtml}
              className="inline-flex items-center gap-1.5 text-[#BE185D] font-medium hover:underline cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              {isExportingHtml ? 'Exporting HTML...' : 'Download Standalone .html'}
            </button>
          )}
        </div>
      </footer>

      {/* Persistent Background YouTube Music Bar with Custom Song Manager */}
      <YouTubeMusicBar
        ref={musicBarRef}
        tracks={state.songs}
        songsCustomized={state.songsCustomized}
        onPlayStateChange={setMusicPlaying}
        onAddSong={handleAddSong}
        onRenameSong={handleRenameSong}
        onDeleteSong={handleDeleteSong}
        onRestoreDefaultSongs={handleRestoreDefaultSongs}
      />
    </div>
  );
}
