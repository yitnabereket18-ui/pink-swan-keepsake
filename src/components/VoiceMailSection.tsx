import { useEffect, useRef, useState } from 'react';
import {
  Mic,
  Square,
  Upload,
  Play,
  Pause,
  Trash2,
  Volume2,
  Edit3,
  Check,
  ListMusic,
  SkipForward,
} from 'lucide-react';
import { VoiceNote } from '../data/keepsakeDefaults';
import { RomanticChimePlayer } from '../utils/audioSynth';

interface VoiceMailSectionProps {
  voiceNotes: VoiceNote[];
  loveLetter: string;
  readOnlyMode?: boolean;
  onAddVoiceNote: (note: VoiceNote) => void;
  onDeleteVoiceNote: (id: string) => void;
  onUpdateLoveLetter: (nextLetter: string) => void;
  onVoicePlaybackStart: () => void;
}

const WAVE_BARS = [28, 48, 72, 42, 86, 60, 92, 54, 78, 38, 66, 84, 52, 74, 44, 62, 80, 46, 70, 34, 58, 76, 40, 52];

function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function VoiceMailSection({
  voiceNotes,
  loveLetter,
  readOnlyMode = false,
  onAddVoiceNote,
  onDeleteVoiceNote,
  onUpdateLoveLetter,
  onVoicePlaybackStart,
}: VoiceMailSectionProps) {
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [totalSec, setTotalSec] = useState(0);
  const [isQueuePlaying, setIsQueuePlaying] = useState(false);
  const [queueIndex, setQueueIndex] = useState(0);

  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const chimeRef = useRef<RomanticChimePlayer | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const voiceNotesRef = useRef<VoiceNote[]>(voiceNotes);
  const queueActiveRef = useRef(false);

  useEffect(() => {
    voiceNotesRef.current = voiceNotes;
  }, [voiceNotes]);

  // Recording state
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [recordError, setRecordError] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('A Voice Note For You');
  const [draftNote, setDraftNote] = useState('Recorded with all my love—listen whenever you miss me.');
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);
  const recordSecondsRef = useRef(0);

  // Love letter edit toggle
  const [editingLetter, setEditingLetter] = useState(false);
  const [letterDraft, setLetterDraft] = useState(loveLetter);

  useEffect(() => {
    setLetterDraft(loveLetter);
  }, [loveLetter]);

  const stopAudioInstancesOnly = () => {
    if (audioElRef.current) {
      audioElRef.current.onended = null;
      audioElRef.current.pause();
      audioElRef.current.currentTime = 0;
    }
    chimeRef.current?.stop();
  };

  const stopAllPlayback = () => {
    queueActiveRef.current = false;
    setIsQueuePlaying(false);
    stopAudioInstancesOnly();
    setPlayingId(null);
    setElapsedSec(0);
  };

  useEffect(() => {
    return () => {
      stopAllPlayback();
      if (recordTimerRef.current !== null) {
        window.clearInterval(recordTimerRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const playSingleVoice = (voice: VoiceNote, onFinished?: () => void) => {
    stopAudioInstancesOnly();
    onVoicePlaybackStart(); // Pause background music so voice is clear

    if (voice.isSampleChime && !voice.audioDataUrl) {
      if (!chimeRef.current) {
        chimeRef.current = new RomanticChimePlayer();
      }
      setPlayingId(voice.id);
      setTotalSec(voice.durationSec);
      setElapsedSec(0);
      chimeRef.current.start(
        voice.durationSec,
        (elapsed) => setElapsedSec(elapsed),
        () => {
          setPlayingId(null);
          setElapsedSec(0);
          onFinished?.();
        }
      );
      return;
    }

    if (!voice.audioDataUrl) {
      onFinished?.();
      return;
    }
    if (!audioElRef.current) {
      audioElRef.current = new Audio();
    }
    const audio = audioElRef.current;
    audio.src = voice.audioDataUrl;
    audio.onloadedmetadata = () => {
      setTotalSec(Number.isFinite(audio.duration) ? audio.duration : voice.durationSec);
    };
    audio.ontimeupdate = () => {
      setElapsedSec(audio.currentTime);
    };
    audio.onended = () => {
      setPlayingId(null);
      setElapsedSec(0);
      onFinished?.();
    };
    setTotalSec(voice.durationSec);
    setPlayingId(voice.id);
    audio.play().catch(() => {
      setPlayingId(null);
      queueActiveRef.current = false;
      setIsQueuePlaying(false);
    });
  };

  const playQueueAt = (index: number) => {
    const list = voiceNotesRef.current;
    if (!queueActiveRef.current || index >= list.length) {
      stopAllPlayback();
      return;
    }
    setQueueIndex(index);
    const nextVoice = list[index];
    playSingleVoice(nextVoice, () => {
      if (queueActiveRef.current) {
        playQueueAt(index + 1);
      }
    });
  };

  const handleTogglePlayAll = () => {
    if (isQueuePlaying) {
      stopAllPlayback();
      return;
    }
    if (voiceNotes.length === 0) return;
    queueActiveRef.current = true;
    setIsQueuePlaying(true);
    playQueueAt(0);
  };

  const handleSkipQueueNext = () => {
    if (!isQueuePlaying) return;
    const next = queueIndex + 1;
    if (next >= voiceNotes.length) {
      stopAllPlayback();
    } else {
      playQueueAt(next);
    }
  };

  const handleTogglePlay = (voice: VoiceNote) => {
    if (playingId === voice.id) {
      stopAllPlayback();
      return;
    }
    queueActiveRef.current = false;
    setIsQueuePlaying(false);
    playSingleVoice(voice);
  };

  const handleStartRecording = async () => {
    setRecordError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setRecordError('Microphone recording is not supported in this browser. You can upload an audio file instead.');
      return;
    }
    try {
      stopAllPlayback();
      onVoicePlaybackStart();
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recordSecondsRef.current = 0;
      setRecordSeconds(0);

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        if (recordTimerRef.current !== null) {
          window.clearInterval(recordTimerRef.current);
          recordTimerRef.current = null;
        }
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const reader = new FileReader();
        reader.onloadend = () => {
          const dataUrl = typeof reader.result === 'string' ? reader.result : '';
          if (dataUrl) {
            const nowStr = new Date().toLocaleDateString(undefined, {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            });
            onAddVoiceNote({
              id: `voice-${Date.now()}`,
              title: draftTitle.trim() || 'A Voice Note For You',
              note: draftNote.trim() || 'Recorded straight from the heart.',
              recordedAt: nowStr,
              durationSec: Math.max(1, recordSecondsRef.current),
              audioDataUrl: dataUrl,
            });
          }
        };
        reader.readAsDataURL(blob);
        setIsRecording(false);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      recordTimerRef.current = window.setInterval(() => {
        recordSecondsRef.current += 1;
        setRecordSeconds(recordSecondsRef.current);
      }, 1000);
    } catch {
      setRecordError('Microphone access was declined. Allow mic permission or upload a pre-recorded voice file.');
    }
  };

  const handleStopRecording = () => {
    mediaRecorderRef.current?.stop();
  };

  const handleUploadAudio = (file: File | undefined) => {
    if (!file) return;
    setRecordError(null);
    const reader = new FileReader();
    reader.onloadend = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      const probe = new Audio(dataUrl);
      probe.onloadedmetadata = () => {
        const dur = Number.isFinite(probe.duration) ? Math.round(probe.duration) : 15;
        onAddVoiceNote({
          id: `voice-${Date.now()}`,
          title: file.name.replace(/\.[^/.]+$/, '') || draftTitle,
          note: draftNote.trim() || 'Uploaded keepsake voice message.',
          recordedAt: new Date().toLocaleDateString(undefined, {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          }),
          durationSec: Math.max(1, dur),
          audioDataUrl: dataUrl,
        });
      };
      probe.onerror = () => {
        onAddVoiceNote({
          id: `voice-${Date.now()}`,
          title: file.name.replace(/\.[^/.]+$/, '') || draftTitle,
          note: draftNote.trim() || 'Uploaded keepsake voice message.',
          recordedAt: 'Uploaded Audio',
          durationSec: 20,
          audioDataUrl: dataUrl,
        });
      };
    };
    reader.readAsDataURL(file);
  };

  const handleSaveLetter = () => {
    onUpdateLoveLetter(letterDraft.trim() || loveLetter);
    setEditingLetter(false);
  };

  return (
    <section
      id="voice-mail"
      className="mx-auto max-w-6xl px-4 sm:px-6 py-12 lg:py-16 border-t border-[rgba(190,24,93,0.1)]"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
        <div className="max-w-2xl">
          <p className="text-xs font-medium tracking-wide text-[#BE185D] mb-2">
            Voice Mail &amp; Keepsake Letter · {voiceNotes.length} {voiceNotes.length === 1 ? 'Message' : 'Messages'}
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#1F171A] text-balance">
            Listen Whenever You Miss Me
          </h2>
          <p className="mt-3 text-base text-[#6E5B62] leading-relaxed">
            Press play on any voice message, or play all notes back-to-back without lifting a finger. Background music pauses automatically while voices play.
          </p>
        </div>

        {voiceNotes.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleTogglePlayAll}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-xl transition-colors whitespace-nowrap cursor-pointer ${
                isQueuePlaying
                  ? 'bg-[#1F171A] text-white hover:bg-black'
                  : 'bg-[#BE185D] text-white hover:bg-[#9D174D]'
              }`}
            >
              {isQueuePlaying ? (
                <>
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>
                    Stop Queue ({queueIndex + 1}/{voiceNotes.length})
                  </span>
                </>
              ) : (
                <>
                  <ListMusic className="w-4 h-4" />
                  <span>Play All Voice Notes</span>
                </>
              )}
            </button>

            {isQueuePlaying && voiceNotes.length > 1 && (
              <button
                type="button"
                onClick={handleSkipQueueNext}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold rounded-xl border border-[rgba(190,24,93,0.24)] bg-white text-[#1F171A] hover:bg-[#FFF5F7] transition-colors whitespace-nowrap cursor-pointer"
              >
                <SkipForward className="w-3.5 h-3.5 text-[#BE185D]" />
                <span>Next Note</span>
              </button>
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Voice Mail Player + Recorder */}
        <div className="lg:col-span-7 space-y-4">
          {voiceNotes.map((voice) => {
            const isPlaying = playingId === voice.id;
            const duration = isPlaying && totalSec > 0 ? totalSec : voice.durationSec;
            const progressPct = isPlaying && duration > 0 ? Math.min(100, (elapsedSec / duration) * 100) : 0;

            return (
              <div
                key={voice.id}
                className={`border rounded-2xl p-5 sm:p-6 transition-colors ${
                  isPlaying
                    ? 'bg-[#FFF5F7]/50 border-[#BE185D]'
                    : 'bg-white border-[rgba(190,24,93,0.14)]'
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs text-[#6E5B62]">
                      <span>{voice.audioDataUrl ? 'Voice Recording' : 'Sample Chime'}</span>
                      <span aria-hidden="true">·</span>
                      <span>{voice.recordedAt}</span>
                    </div>
                    <h3 className="font-display text-2xl font-semibold text-[#1F171A] mt-1">
                      {voice.title}
                    </h3>
                  </div>

                  {!readOnlyMode && voiceNotes.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        if (isPlaying) stopAllPlayback();
                        onDeleteVoiceNote(voice.id);
                      }}
                      aria-label={`Delete ${voice.title}`}
                      className="w-9 h-9 rounded-lg flex items-center justify-center text-[#6E5B62] hover:text-[#BE185D] hover:bg-[#FFF5F7] transition-colors shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <p className="text-sm text-[#6E5B62] mt-2 leading-relaxed">{voice.note}</p>

                {/* Waveform + Play Controls */}
                <div className="mt-5 flex items-center gap-4 bg-[#FFF5F7] rounded-xl p-3.5 border border-[rgba(190,24,93,0.1)]">
                  <button
                    type="button"
                    onClick={() => handleTogglePlay(voice)}
                    aria-label={isPlaying ? `Pause ${voice.title}` : `Play ${voice.title}`}
                    className="w-11 h-11 rounded-full bg-[#BE185D] text-white flex items-center justify-center shrink-0 hover:bg-[#9D174D] transition-colors cursor-pointer"
                  >
                    {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
                  </button>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-end gap-1 h-8" aria-hidden="true">
                      {WAVE_BARS.map((heightPct, idx) => {
                        const barThreshold = ((idx + 1) / WAVE_BARS.length) * 100;
                        const active = isPlaying && progressPct >= barThreshold - 4;
                        return (
                          <div
                            key={idx}
                            className={`flex-1 rounded-full transition-colors ${
                              active ? 'bg-[#BE185D]' : 'bg-[#F9A8D4]'
                            }`}
                            style={{ height: `${heightPct}%` }}
                          />
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 text-xs font-mono tabular-nums text-[#6E5B62] shrink-0">
                    <Volume2 className="w-3.5 h-3.5 text-[#BE185D]" />
                    <span>
                      {isPlaying ? formatDuration(elapsedSec) : '0:00'} / {formatDuration(duration)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}

          {/* Record or Upload Voice Note Studio */}
          {!readOnlyMode && (
            <div className="bg-[#FFF5F7] border border-[rgba(190,24,93,0.16)] rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="font-display text-xl font-semibold text-[#1F171A]">
                    Add Your Own Voice Mail
                  </h4>
                  <p className="text-xs text-[#6E5B62] mt-0.5">
                    Record right now with your microphone or upload an existing audio recording.
                  </p>
                </div>
                {isRecording && (
                  <span className="text-xs font-mono tabular-nums font-semibold text-[#BE185D]">
                    Recording · {formatDuration(recordSeconds)}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  placeholder="Voice note title"
                  aria-label="Voice note title"
                  className="px-3.5 py-2.5 text-sm rounded-xl border border-[rgba(190,24,93,0.18)] bg-white text-[#1F171A] focus:outline-none focus:ring-2 focus:ring-[#F472B6]"
                />
                <input
                  type="text"
                  value={draftNote}
                  onChange={(e) => setDraftNote(e.target.value)}
                  placeholder="Short dedication note"
                  aria-label="Short dedication note"
                  className="px-3.5 py-2.5 text-sm rounded-xl border border-[rgba(190,24,93,0.18)] bg-white text-[#1F171A] focus:outline-none focus:ring-2 focus:ring-[#F472B6]"
                />
              </div>

              {recordError && (
                <p className="text-xs font-medium text-[#BE185D]" role="alert">
                  {recordError}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-3">
                {!isRecording ? (
                  <button
                    type="button"
                    onClick={handleStartRecording}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-xl bg-[#BE185D] text-white hover:bg-[#9D174D] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Mic className="w-4 h-4" />
                    Record Voice Mail
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleStopRecording}
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-xl bg-[#1F171A] text-white hover:bg-black transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Square className="w-3.5 h-3.5 fill-current" />
                    Stop &amp; Save Recording
                  </button>
                )}

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="audio/*"
                  className="hidden"
                  onChange={(e) => {
                    handleUploadAudio(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-medium rounded-xl border border-[rgba(190,24,93,0.22)] bg-white text-[#1F171A] hover:bg-[#FCE7F3] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Upload className="w-4 h-4 text-[#BE185D]" />
                  Upload Audio File
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right: Romantic Love Letter Card */}
        <div className="lg:col-span-5 bg-[#FFF5F7] border border-[rgba(190,24,93,0.14)] rounded-2xl p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-3 mb-4">
              <span className="text-xs font-semibold tracking-wide text-[#BE185D]">
                Written Keepsake
              </span>
              {!readOnlyMode && (
                <button
                  type="button"
                  onClick={() => (editingLetter ? handleSaveLetter() : setEditingLetter(true))}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#BE185D] hover:underline cursor-pointer"
                >
                  {editingLetter ? (
                    <>
                      <Check className="w-3.5 h-3.5" /> Save Letter
                    </>
                  ) : (
                    <>
                      <Edit3 className="w-3.5 h-3.5" /> Edit Letter
                    </>
                  )}
                </button>
              )}
            </div>

            {editingLetter ? (
              <textarea
                rows={8}
                value={letterDraft}
                onChange={(e) => setLetterDraft(e.target.value)}
                aria-label="Edit love letter"
                className="w-full p-3.5 rounded-xl border border-[rgba(190,24,93,0.22)] bg-white font-display text-xl text-[#1F171A] leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#F472B6]"
              />
            ) : (
              <blockquote className="font-display text-xl sm:text-2xl text-[#1F171A] leading-relaxed whitespace-pre-wrap">
                {loveLetter}
              </blockquote>
            )}
          </div>

          <div className="mt-8 pt-4 border-t border-[rgba(190,24,93,0.12)] flex items-center justify-between text-xs text-[#6E5B62]">
            <span>Sealed with our Pink Swan</span>
            <span>Always Yours</span>
          </div>
        </div>
      </div>
    </section>
  );
}
