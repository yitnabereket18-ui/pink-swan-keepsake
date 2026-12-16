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
} from 'lucide-react';
import {
  AUTHORIZED_ADMIN_EMAILS,
  DateIdea,
  isAuthorizedAdminEmail,
  MemoryPhoto,
  QuizQuestion,
  SwanKeyHolderConfig,
  VoiceNote,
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
import { MemoryGallery } from './components/MemoryGallery';
import { PinkSwanKeyHolder } from './components/PinkSwanKeyHolder';
import { FloatingHeartsOverlay } from './components/FloatingHeartsOverlay';
import { AnniversaryTimer } from './components/AnniversaryTimer';
import { DateNightWheelSection } from './components/DateNightWheelSection';
import { CoupleQuizSection } from './components/CoupleQuizSection';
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
  deleteCloudQuizQuestion,
  deleteCloudVoiceNote,
  fetchAuthorizedKeepsake,
  fetchCloudDateIdeas,
  fetchCloudMemories,
  fetchCloudQuizQuestions,
  fetchCloudVoiceNotes,
  PRIMARY_KEEPSAKE_ID,
  saveCloudDateIdea,
  saveCloudMemory,
  saveCloudQuizQuestion,
  saveCloudVoiceNote,
} from './utils/firebaseKeepsakeSync';

export default function App() {
  const [state, setState] = useState<KeepsakeState>(DEFAULT_KEEPSAKE_STATE);
  const [loaded, setLoaded] = useState(false);
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [heartsEnabled, setHeartsEnabled] = useState(true);
  const [isExportingHtml, setIsExportingHtml] = useState(false);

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

  const musicBarRef = useRef<YouTubeMusicHandle | null>(null);

  useEffect(() => {
    loadKeepsakeState().then((saved) => {
      setState(saved);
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

  // Load cloud keepsake & subcollections when an authorized admin signs in
  useEffect(() => {
    if (!authReady || !currentUser) {
      setCloudDoc(null);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const docData = await fetchAuthorizedKeepsake(requestedKeepsakeId);
        if (cancelled) return;
        setCloudDoc(docData);
        if (docData) {
          const [cloudMems, cloudVoices, cloudIdeas, cloudQuestions] = await Promise.all([
            fetchCloudMemories(docData.id),
            fetchCloudVoiceNotes(docData.id),
            fetchCloudDateIdeas(docData.id),
            fetchCloudQuizQuestions(docData.id),
          ]);
          if (cancelled) return;
          setState((prev) => {
            const memMap = new Map(prev.memories.map((m) => [m.id, m]));
            cloudMems.forEach((cm) => memMap.set(cm.id, cm));

            const mergedVoices =
              cloudVoices.length > 0
                ? [
                    ...cloudVoices,
                    ...prev.voiceNotes.filter(
                      (v) => !v.isSampleChime && !cloudVoices.some((cv) => cv.id === v.id)
                    ),
                  ]
                : prev.voiceNotes;

            const ideaMap = new Map(prev.dateIdeas.map((d) => [d.id, d]));
            cloudIdeas.forEach((ci) => ideaMap.set(ci.id, ci));

            const quizMap = new Map(prev.quizQuestions.map((q) => [q.id, q]));
            cloudQuestions.forEach((cq) => quizMap.set(cq.id, cq));

            return {
              ...prev,
              coupleTitle: docData.coupleTitle || prev.coupleTitle,
              subtitle: docData.subtitle || prev.subtitle,
              loveLetter: docData.loveLetter || prev.loveLetter,
              anniversaryDate: docData.anniversaryDate || prev.anniversaryDate,
              swanConfig: docData.swanConfig ?? prev.swanConfig,
              memories: Array.from(memMap.values()),
              voiceNotes: mergedVoices,
              dateIdeas: Array.from(ideaMap.values()),
              quizQuestions: Array.from(quizMap.values()),
            };
          });
        }
      } catch (err) {
        if (!cancelled) {
          setAuthError(err instanceof Error ? err.message : 'Unable to load cloud keepsake.');
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authReady, currentUser, requestedKeepsakeId]);

  const isSignedInAdmin = Boolean(
    currentUser?.emailVerified && isAuthorizedAdminEmail(currentUser.email)
  );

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
      const targetId = cloudDoc?.id || PRIMARY_KEEPSAKE_ID;
      await createOrUpdateCloudKeepsake({
        keepsakeId: targetId,
        coupleTitle: state.coupleTitle,
        subtitle: state.subtitle,
        loveLetter: state.loveLetter,
        anniversaryDate: state.anniversaryDate,
        swanConfig: state.swanConfig,
        isNew: !cloudDoc,
      });

      const customVoices = state.voiceNotes.filter((v) => v.audioDataUrl);
      for (const voice of customVoices) {
        await saveCloudVoiceNote(targetId, voice);
      }

      const refreshed = await fetchAuthorizedKeepsake(targetId);
      setCloudDoc(refreshed);
      setCloudStatusMessage('Synced to Firebase for both admins');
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

  const handlePauseMusicForVoice = () => {
    musicBarRef.current?.pause();
  };

  const handleAddVoiceNote = (note: VoiceNote) => {
    setState((prev) => ({
      ...prev,
      voiceNotes: [note, ...prev.voiceNotes],
    }));
    if (isSignedInAdmin && cloudDoc && note.audioDataUrl) {
      saveCloudVoiceNote(cloudDoc.id, note).catch(() => {});
    }
  };

  const handleDeleteVoiceNote = (id: string) => {
    setState((prev) => ({
      ...prev,
      voiceNotes: prev.voiceNotes.filter((v) => v.id !== id),
    }));
    if (isSignedInAdmin && cloudDoc) {
      deleteCloudVoiceNote(cloudDoc.id, id).catch(() => {});
    }
  };

  const handleUpdateLoveLetter = (loveLetter: string) => {
    setState((prev) => ({ ...prev, loveLetter }));
    if (isSignedInAdmin && cloudDoc) {
      createOrUpdateCloudKeepsake({
        keepsakeId: cloudDoc.id,
        coupleTitle: state.coupleTitle,
        subtitle: state.subtitle,
        loveLetter,
        anniversaryDate: state.anniversaryDate,
        swanConfig: state.swanConfig,
        isNew: false,
      }).catch(() => {});
    }
  };

  const handleUpdateAnniversaryDate = (anniversaryDate: string) => {
    setState((prev) => ({ ...prev, anniversaryDate }));
    if (isSignedInAdmin && cloudDoc) {
      createOrUpdateCloudKeepsake({
        keepsakeId: cloudDoc.id,
        coupleTitle: state.coupleTitle,
        subtitle: state.subtitle,
        loveLetter: state.loveLetter,
        anniversaryDate,
        swanConfig: state.swanConfig,
        isNew: false,
      }).catch(() => {});
    }
  };

  const handleAddMemory = (memory: MemoryPhoto) => {
    setState((prev) => ({
      ...prev,
      memories: [memory, ...prev.memories],
    }));
    if (isSignedInAdmin && cloudDoc) {
      saveCloudMemory(cloudDoc.id, memory).catch(() => {});
    }
  };

  const handleUpdateMemory = (id: string, patch: Partial<MemoryPhoto>) => {
    setState((prev) => {
      const nextMemories = prev.memories.map((m) => (m.id === id ? { ...m, ...patch } : m));
      const updated = nextMemories.find((m) => m.id === id);
      if (updated && isSignedInAdmin && cloudDoc) {
        saveCloudMemory(cloudDoc.id, updated).catch(() => {});
      }
      return { ...prev, memories: nextMemories };
    });
  };

  const handleAddDateIdea = (idea: DateIdea) => {
    setState((prev) => ({
      ...prev,
      dateIdeas: [...prev.dateIdeas, idea],
    }));
    if (isSignedInAdmin && cloudDoc) {
      saveCloudDateIdea(cloudDoc.id, idea).catch(() => {});
    }
  };

  const handleDeleteDateIdea = (id: string) => {
    setState((prev) => ({
      ...prev,
      dateIdeas: prev.dateIdeas.filter((d) => d.id !== id),
    }));
    if (isSignedInAdmin && cloudDoc) {
      deleteCloudDateIdea(cloudDoc.id, id).catch(() => {});
    }
  };

  const handleAddQuizQuestion = (q: QuizQuestion) => {
    setState((prev) => ({
      ...prev,
      quizQuestions: [...prev.quizQuestions, q],
    }));
    if (isSignedInAdmin && cloudDoc) {
      saveCloudQuizQuestion(cloudDoc.id, q).catch(() => {});
    }
  };

  const handleDeleteQuizQuestion = (id: string) => {
    setState((prev) => ({
      ...prev,
      quizQuestions: prev.quizQuestions.filter((q) => q.id !== id),
    }));
    if (isSignedInAdmin && cloudDoc) {
      deleteCloudQuizQuestion(cloudDoc.id, id).catch(() => {});
    }
  };

  const handleUpdateSwanConfig = (swanConfig: SwanKeyHolderConfig) => {
    setState((prev) => ({ ...prev, swanConfig }));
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
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  // Strict Two-Account Portal Gate: ONLY yitnabereket18@gmail.com and bruktawitwoubshet@gmail.com can access
  if (!authReady || !isSignedInAdmin) {
    return (
      <div className="min-h-screen bg-[#FDFBF9] text-[#1F171A] flex items-center justify-center p-6 relative overflow-hidden">
        <FloatingHeartsOverlay enabled={heartsEnabled} />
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
              This private portal is restricted exclusively to its two co-admins. Both accounts share full control over memories, voice notes, date wheel, quiz, and key holder settings.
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

      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-[#FDFBF9]/92 backdrop-blur-md border-b border-[rgba(190,24,93,0.1)]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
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

          {/* Zone 2: 5 Concise Single-Line Text Navigation Links */}
          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-[#6E5B62]">
            <a
              href="#voice-mail"
              className="hover:text-[#BE185D] transition-colors whitespace-nowrap shrink-0"
            >
              Voice Mail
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
            {!scannedKeepsakeView && (
              <a
                href="#swan-studio"
                className="hover:text-[#BE185D] transition-colors whitespace-nowrap shrink-0"
              >
                Key Holder
              </a>
            )}
          </nav>

          {/* Zone 3: Floating Heart Toggle + Primary Song Action */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setHeartsEnabled((prev) => !prev)}
              aria-pressed={heartsEnabled}
              title={heartsEnabled ? 'Pause floating hearts' : 'Show floating hearts'}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#BE185D] text-white hover:bg-[#9D174D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Music className="w-3.5 h-3.5" />
              <span>{musicPlaying ? 'Pause Song' : 'Play Our Song'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Split-Screen Hero */}
      <main className="relative z-10">
        <section
          id="our-story"
          className="mx-auto max-w-6xl px-4 sm:px-6 pt-10 pb-12 lg:pt-14 lg:pb-16"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            {/* Left Typographic Hierarchy + Love Anniversary Timer */}
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-medium tracking-wide text-[#BE185D] mb-3">
                Admin Signed In · {currentUser?.email}
              </p>

              <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-semibold tracking-tight text-[#1F171A] leading-[1.08] text-balance">
                {state.coupleTitle}
              </h1>

              <p className="mt-4 text-base sm:text-lg text-[#6E5B62] leading-relaxed max-w-xl">
                {state.subtitle}
              </p>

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
                  src={state.memories[0]?.src ?? '/assets/aistudio/image_da8e9b1b.png'}
                  alt={state.memories[0]?.title ?? 'Our Forever Keepsake'}
                  referrerPolicy="no-referrer"
                  className="w-full h-full lg:absolute lg:inset-0 object-cover object-top"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/35 to-transparent p-6 text-white">
                  <div className="text-xs text-white/80 mb-1">
                    {state.memories[0]?.dateLabel ?? 'Cherished Moment'} · {state.swanConfig.engraving}
                  </div>
                  <p className="font-display text-2xl font-medium leading-snug">
                    “{state.memories[0]?.caption ?? 'Every moment with you is my favorite keepsake.'}”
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
                Shared frames, celebrations, and editable captions.
              </p>
            </div>
            <div>
              <div className="font-display text-2xl font-semibold text-[#1F171A] tabular-nums">
                9 Background Songs
              </div>
              <p className="text-sm text-[#6E5B62] mt-1">
                Plays softly beneath your letters, wheel, and quiz.
              </p>
            </div>
            <div>
              <div className="font-display text-2xl font-semibold text-[#1F171A]">
                Dual-Admin Control
              </div>
              <p className="text-sm text-[#6E5B62] mt-1">
                Full identical access for both verified accounts.
              </p>
            </div>
          </div>
        </section>

        {/* Voice Mail & Written Keepsake (Full Admin Privileges for Both Accounts) */}
        <VoiceMailSection
          voiceNotes={state.voiceNotes}
          loveLetter={state.loveLetter}
          readOnlyMode={false}
          onAddVoiceNote={handleAddVoiceNote}
          onDeleteVoiceNote={handleDeleteVoiceNote}
          onUpdateLoveLetter={handleUpdateLoveLetter}
          onVoicePlaybackStart={handlePauseMusicForVoice}
        />

        {/* Shared Photo Memories Gallery (Full Admin Privileges for Both Accounts) */}
        <MemoryGallery
          memories={state.memories}
          readOnlyMode={false}
          onAddMemory={handleAddMemory}
          onUpdateMemory={handleUpdateMemory}
        />

        {/* Interactive Date Night Idea Wheel */}
        <DateNightWheelSection
          ideas={state.dateIdeas}
          canManage={true}
          onAddIdea={handleAddDateIdea}
          onDeleteIdea={handleDeleteDateIdea}
        />

        {/* Interactive Couple Quiz */}
        <CoupleQuizSection
          questions={state.quizQuestions}
          canManage={true}
          onAddQuestion={handleAddQuizQuestion}
          onDeleteQuestion={handleDeleteQuizQuestion}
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

      {/* Persistent Background YouTube Music Bar */}
      <YouTubeMusicBar
        ref={musicBarRef}
        onPlayStateChange={setMusicPlaying}
      />
    </div>
  );
}
