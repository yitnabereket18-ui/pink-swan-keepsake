import { useEffect, useImperativeHandle, useRef, useState, forwardRef } from 'react';
import {
  Music,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  ExternalLink,
  Tv,
  ListMusic,
  Plus,
  Trash2,
  Edit3,
  Check,
  RotateCcw,
  X,
} from 'lucide-react';
import {
  DEFAULT_YOUTUBE_TRACKS,
  extractYouTubeVideoId,
  YouTubeTrack,
} from '../data/keepsakeDefaults';

interface YTPlayerInstance {
  playVideo: () => void;
  pauseVideo: () => void;
  loadVideoById: (videoId: string) => void;
  cueVideoById: (videoId: string) => void;
  setVolume: (vol: number) => void;
  mute: () => void;
  unMute: () => void;
  getVideoData: () => { title?: string; video_id?: string };
  destroy: () => void;
}

declare global {
  interface Window {
    YT?: {
      Player: new (
        elementId: string | HTMLElement,
        options: {
          height: string | number;
          width: string | number;
          videoId: string;
          playerVars?: Record<string, number | string>;
          events?: {
            onReady?: () => void;
            onStateChange?: (event: { data: number }) => void;
            onError?: () => void;
          };
        }
      ) => YTPlayerInstance;
      PlayerState?: {
        ENDED: number;
        PLAYING: number;
        PAUSED: number;
        BUFFERING: number;
      };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

export interface YouTubeMusicHandle {
  play: () => void;
  pause: () => void;
  toggle: () => void;
}

interface YouTubeMusicBarProps {
  tracks?: YouTubeTrack[];
  songsCustomized?: boolean;
  onPlayStateChange?: (playing: boolean) => void;
  onAddSong?: (track: YouTubeTrack) => void;
  onRenameSong?: (id: string, nextTitle: string) => void;
  onDeleteSong?: (id: string) => void;
  onRestoreDefaultSongs?: () => void;
}

export const YouTubeMusicBar = forwardRef<YouTubeMusicHandle, YouTubeMusicBarProps>(
  function YouTubeMusicBar(
    {
      tracks = DEFAULT_YOUTUBE_TRACKS,
      songsCustomized = false,
      onPlayStateChange,
      onAddSong,
      onRenameSong,
      onDeleteSong,
      onRestoreDefaultSongs,
    },
    ref
  ) {
    const playerRef = useRef<YTPlayerInstance | null>(null);
    const containerRef = useRef<HTMLDivElement | null>(null);
    const tracksRef = useRef<YouTubeTrack[]>(tracks);
    const [ready, setReady] = useState(false);
    const [playing, setPlaying] = useState(false);
    const [trackIdx, setTrackIdx] = useState(0);
    const [muted, setMuted] = useState(false);
    const [volume, setVolume] = useState(72);
    const [resolvedTitles, setResolvedTitles] = useState<Record<string, string>>({});
    const [embedError, setEmbedError] = useState(false);
    const [showMiniVideo, setShowMiniVideo] = useState(false);
    const [showPlaylistDrawer, setShowPlaylistDrawer] = useState(false);
    const pendingPlayRef = useRef(false);

    // Song manager form state
    const [newSongUrl, setNewSongUrl] = useState('');
    const [newSongTitle, setNewSongTitle] = useState('');
    const [songFormError, setSongFormError] = useState<string | null>(null);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editTitleDraft, setEditTitleDraft] = useState('');

    useEffect(() => {
      tracksRef.current = tracks;
      if (trackIdx >= tracks.length && tracks.length > 0) {
        setTrackIdx(0);
      }
    }, [tracks, trackIdx]);

    const activeTrack = tracks[trackIdx] ?? tracks[0] ?? DEFAULT_YOUTUBE_TRACKS[0];

    useEffect(() => {
      onPlayStateChange?.(playing);
    }, [playing, onPlayStateChange]);

    useEffect(() => {
      let cancelled = false;

      const initPlayer = () => {
        if (cancelled || !containerRef.current || !window.YT?.Player || playerRef.current) return;
        const origin = typeof window !== 'undefined' ? window.location.origin : '';
        playerRef.current = new window.YT.Player(containerRef.current, {
          height: '126',
          width: '224',
          videoId: tracksRef.current[0]?.videoId || DEFAULT_YOUTUBE_TRACKS[0].videoId,
          playerVars: {
            autoplay: 0,
            controls: 1,
            playsinline: 1,
            enablejsapi: 1,
            rel: 0,
            modestbranding: 1,
            ...(origin ? { origin } : {}),
          },
          events: {
            onReady: () => {
              if (cancelled) return;
              setReady(true);
              playerRef.current?.setVolume(volume);
              if (pendingPlayRef.current) {
                pendingPlayRef.current = false;
                playerRef.current?.playVideo();
              }
            },
            onStateChange: (event) => {
              if (cancelled) return;
              if (event.data === 1) {
                setPlaying(true);
                setEmbedError(false);
                try {
                  const data = playerRef.current?.getVideoData?.();
                  if (data?.title && data?.video_id) {
                    setResolvedTitles((prev) => ({
                      ...prev,
                      [data.video_id!]: data.title!,
                    }));
                  }
                } catch {
                  // Ignore cross-origin metadata lookup issues
                }
              } else if (event.data === 2) {
                setPlaying(false);
              } else if (event.data === 0) {
                const list = tracksRef.current;
                if (list.length > 0) {
                  setTrackIdx((prev) => {
                    const next = (prev + 1) % list.length;
                    playerRef.current?.loadVideoById(list[next].videoId);
                    return next;
                  });
                }
              }
            },
            onError: () => {
              if (cancelled) return;
              setEmbedError(true);
              setPlaying(false);
              setShowMiniVideo(false);
            },
          },
        });
      };

      if (window.YT?.Player) {
        initPlayer();
      } else {
        const prevCallback = window.onYouTubeIframeAPIReady;
        window.onYouTubeIframeAPIReady = () => {
          prevCallback?.();
          initPlayer();
        };
        if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
          const script = document.createElement('script');
          script.src = 'https://www.youtube.com/iframe_api';
          script.async = true;
          document.head.appendChild(script);
        }
      }

      return () => {
        cancelled = true;
        playerRef.current?.destroy();
        playerRef.current = null;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const selectTrack = (nextIdx: number, autoPlay = true) => {
      if (tracks.length === 0) return;
      const safeIdx = ((nextIdx % tracks.length) + tracks.length) % tracks.length;
      setTrackIdx(safeIdx);
      setEmbedError(false);
      if (playerRef.current && ready) {
        if (autoPlay) {
          playerRef.current.loadVideoById(tracks[safeIdx].videoId);
          setPlaying(true);
        } else {
          playerRef.current.cueVideoById(tracks[safeIdx].videoId);
        }
      } else if (autoPlay) {
        pendingPlayRef.current = true;
      }
    };

    const handlePlay = () => {
      if (!playerRef.current || !ready) {
        pendingPlayRef.current = true;
        return;
      }
      setEmbedError(false);
      playerRef.current.playVideo();
    };

    const handlePause = () => {
      pendingPlayRef.current = false;
      playerRef.current?.pauseVideo();
      setPlaying(false);
    };

    const handleToggle = () => {
      if (playing) handlePause();
      else handlePlay();
    };

    useImperativeHandle(ref, () => ({
      play: handlePlay,
      pause: handlePause,
      toggle: handleToggle,
    }));

    const handleToggleMute = () => {
      if (!playerRef.current) return;
      if (muted) {
        playerRef.current.unMute();
        setMuted(false);
      } else {
        playerRef.current.mute();
        setMuted(true);
      }
    };

    const handleVolumeChange = (nextVol: number) => {
      setVolume(nextVol);
      if (playerRef.current && ready) {
        playerRef.current.setVolume(nextVol);
        if (nextVol > 0 && muted) {
          playerRef.current.unMute();
          setMuted(false);
        }
      }
    };

    const handleAddCustomSong = (e: React.FormEvent) => {
      e.preventDefault();
      setSongFormError(null);
      const ytId = extractYouTubeVideoId(newSongUrl);
      if (!ytId) {
        setSongFormError('Enter a valid YouTube link or 11-character video ID.');
        return;
      }
      const nextTrack: YouTubeTrack = {
        id: `track-${Date.now()}`,
        videoId: ytId,
        url: newSongUrl.trim().startsWith('http')
          ? newSongUrl.trim().slice(0, 300)
          : `https://youtu.be/${ytId}`,
        fallbackTitle: (newSongTitle.trim() || `Our Song ${tracks.length + 1}`).slice(0, 120),
        subtitle: `Custom Track · Added by Admin`,
      };
      onAddSong?.(nextTrack);
      setNewSongUrl('');
      setNewSongTitle('');
    };

    const displayTitle = resolvedTitles[activeTrack.videoId] || activeTrack.fallbackTitle;

    return (
      <>
        {/* Playable >=224x126 YouTube iframe container so mobile & desktop browsers allow playback */}
        <div
          className={
            showMiniVideo
              ? 'fixed bottom-20 right-4 z-40 w-[224px] h-[126px] rounded-xl overflow-hidden shadow-lg border border-[rgba(190,24,93,0.24)] bg-black'
              : 'fixed bottom-16 right-4 z-0 w-[224px] h-[126px] opacity-[0.001] pointer-events-none overflow-hidden'
          }
          aria-hidden={!showMiniVideo}
        >
          <div ref={containerRef} className="w-full h-full" />
        </div>

        {/* Slide-Up Playlist & Custom Song Manager */}
        {showPlaylistDrawer && (
          <div className="fixed bottom-16 inset-x-0 z-40 px-3 sm:px-6 pointer-events-none">
            <div className="mx-auto max-w-2xl bg-white border border-[rgba(190,24,93,0.2)] rounded-2xl shadow-xl p-5 pointer-events-auto max-h-[65vh] flex flex-col gap-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-2xl font-semibold text-[#1F171A]">
                    Our Background Playlist ({tracks.length})
                  </h3>
                  <p className="text-xs text-[#6E5B62]">
                    Add YouTube songs, rename titles, or tap any track to play.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPlaylistDrawer(false)}
                  aria-label="Close playlist manager"
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-[#6E5B62] hover:text-[#1F171A] hover:bg-[#FFF5F7] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {onAddSong && (
                <form
                  onSubmit={handleAddCustomSong}
                  className="rounded-xl bg-[#FFF5F7] border border-[rgba(190,24,93,0.14)] p-3.5 space-y-2.5"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={newSongTitle}
                      onChange={(e) => setNewSongTitle(e.target.value)}
                      maxLength={120}
                      placeholder="Song title (e.g. Our Wedding Song)"
                      aria-label="New song title"
                      className="px-3 py-2 text-xs rounded-lg border border-[rgba(190,24,93,0.18)] bg-white text-[#1F171A] focus:outline-none focus:ring-2 focus:ring-[#F472B6]"
                    />
                    <input
                      type="text"
                      value={newSongUrl}
                      onChange={(e) => setNewSongUrl(e.target.value)}
                      placeholder="Paste YouTube URL (youtu.be/...)"
                      aria-label="New song YouTube URL"
                      className="px-3 py-2 text-xs rounded-lg border border-[rgba(190,24,93,0.18)] bg-white text-[#1F171A] focus:outline-none focus:ring-2 focus:ring-[#F472B6]"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    {songFormError ? (
                      <span className="text-xs font-medium text-[#BE185D]">{songFormError}</span>
                    ) : (
                      <span className="text-[11px] text-[#6E5B62]">
                        Synced across both admins when signed in
                      </span>
                    )}
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#BE185D] text-white hover:bg-[#9D174D] cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Song
                    </button>
                  </div>
                </form>
              )}

              <div className="overflow-y-auto divide-y divide-[rgba(190,24,93,0.1)] pr-1">
                {tracks.map((track, idx) => {
                  const isCurrent = idx === trackIdx;
                  const isEditing = editingId === track.id;
                  return (
                    <div
                      key={track.id}
                      className={`py-2.5 px-2 flex items-center justify-between gap-2 rounded-lg ${
                        isCurrent ? 'bg-[#FFF5F7]' : ''
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => selectTrack(idx, true)}
                          aria-label={`Play ${track.fallbackTitle}`}
                          className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 cursor-pointer ${
                            isCurrent
                              ? 'bg-[#BE185D] text-white'
                              : 'bg-[#FFF5F7] text-[#BE185D] hover:bg-[#FCE7F3]'
                          }`}
                        >
                          <Play className="w-3 h-3 ml-0.5" />
                        </button>

                        {isEditing ? (
                          <div className="flex items-center gap-1.5 flex-1 min-w-0">
                            <input
                              type="text"
                              value={editTitleDraft}
                              onChange={(e) => setEditTitleDraft(e.target.value)}
                              maxLength={120}
                              className="flex-1 min-w-0 px-2.5 py-1 text-xs rounded-lg border border-[rgba(190,24,93,0.24)] text-[#1F171A]"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                if (editTitleDraft.trim()) {
                                  onRenameSong?.(track.id, editTitleDraft.trim());
                                }
                                setEditingId(null);
                              }}
                              aria-label="Save song title"
                              className="w-7 h-7 rounded-lg bg-[#BE185D] text-white flex items-center justify-center shrink-0 cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => selectTrack(idx, true)}
                            className="min-w-0 text-left flex-1 cursor-pointer"
                          >
                            <div className="text-xs font-semibold text-[#1F171A] truncate">
                              {idx + 1}. {track.fallbackTitle}
                            </div>
                            <div className="text-[11px] text-[#6E5B62] truncate">
                              {resolvedTitles[track.videoId] || track.subtitle}
                            </div>
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {onRenameSong && !isEditing && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(track.id);
                              setEditTitleDraft(track.fallbackTitle);
                            }}
                            aria-label={`Rename ${track.fallbackTitle}`}
                            className="w-7 h-7 rounded-lg flex items-center justify-center text-[#6E5B62] hover:text-[#BE185D] hover:bg-white cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {onDeleteSong && tracks.length > 1 && (
                          <button
                            type="button"
                            onClick={() => onDeleteSong(track.id)}
                            aria-label={`Remove ${track.fallbackTitle}`}
                            className="w-7 h-7 rounded-lg flex items-center justify-center text-[#6E5B62] hover:text-[#BE185D] hover:bg-white cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {songsCustomized && onRestoreDefaultSongs && (
                <div className="pt-2 border-t border-[rgba(190,24,93,0.1)] flex justify-end">
                  <button
                    type="button"
                    onClick={onRestoreDefaultSongs}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#BE185D] hover:underline cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Restore Original 9 Songs
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Sleek Bottom Sticky Music Controller */}
        <div className="fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-[rgba(190,24,93,0.14)]">
          <div className="mx-auto max-w-6xl px-3 sm:px-6 py-2 flex items-center justify-between gap-2 sm:gap-3">
            {/* Track Info & Mobile-Friendly Selector */}
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <div
                className={`w-8 h-8 sm:w-9 sm:h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                  playing ? 'bg-[#BE185D] text-white' : 'bg-[#FFF5F7] text-[#BE185D]'
                }`}
              >
                <Music className="w-4 h-4" />
              </div>

              <div className="min-w-0 flex-1 flex items-center gap-2">
                <div className="hidden sm:block min-w-0">
                  <div className="text-xs sm:text-sm font-semibold text-[#1F171A] truncate max-w-[185px]">
                    {displayTitle}
                  </div>
                  <div className="text-[11px] text-[#6E5B62] truncate">
                    {embedError
                      ? 'Tap Open link to play on YouTube'
                      : playing
                        ? `Playing · Track ${trackIdx + 1} of ${tracks.length}`
                        : `Background Music · ${tracks.length} Songs`}
                  </div>
                </div>

                <label htmlFor="yt-track-select" className="sr-only">
                  Select background song
                </label>
                <select
                  id="yt-track-select"
                  value={trackIdx}
                  onChange={(e) => selectTrack(Number(e.target.value), true)}
                  className="w-full sm:w-auto max-w-[150px] sm:max-w-[200px] px-2.5 py-1.5 text-xs font-medium rounded-lg border border-[rgba(190,24,93,0.16)] bg-[#FFF5F7] text-[#1F171A] focus:outline-none focus:ring-2 focus:ring-[#F472B6] cursor-pointer truncate"
                >
                  {tracks.map((track, idx) => (
                    <option key={track.id} value={idx}>
                      {`${idx + 1}. ${(resolvedTitles[track.videoId] || track.fallbackTitle).slice(0, 28)}`}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Transport & Manager Controls */}
            <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => selectTrack(trackIdx - 1, true)}
                aria-label="Previous song"
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg flex items-center justify-center text-[#6E5B62] hover:text-[#1F171A] hover:bg-[#FFF5F7] transition-colors cursor-pointer"
              >
                <SkipBack className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={handleToggle}
                aria-label={playing ? 'Pause background music' : 'Play background music'}
                className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-lg bg-[#BE185D] text-white text-xs font-semibold hover:bg-[#9D174D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{playing ? 'Pause' : 'Play'}</span>
              </button>

              <button
                type="button"
                onClick={() => selectTrack(trackIdx + 1, true)}
                aria-label="Next song"
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg flex items-center justify-center text-[#6E5B62] hover:text-[#1F171A] hover:bg-[#FFF5F7] transition-colors cursor-pointer"
              >
                <SkipForward className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setShowPlaylistDrawer((v) => !v)}
                aria-pressed={showPlaylistDrawer}
                title="Customize playlist"
                aria-label="Customize playlist"
                className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                  showPlaylistDrawer
                    ? 'bg-[#FFF5F7] text-[#BE185D] border border-[#F472B6]'
                    : 'text-[#6E5B62] hover:text-[#BE185D] hover:bg-[#FFF5F7]'
                }`}
              >
                <ListMusic className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setShowMiniVideo((v) => !v)}
                aria-pressed={showMiniVideo}
                title={showMiniVideo ? 'Hide mini player' : 'Show mini YouTube player'}
                aria-label={showMiniVideo ? 'Hide mini player' : 'Show mini YouTube player'}
                className={`hidden sm:flex w-8 h-8 rounded-lg items-center justify-center transition-colors cursor-pointer ${
                  showMiniVideo
                    ? 'bg-[#FFF5F7] text-[#BE185D] border border-[#F472B6]'
                    : 'text-[#6E5B62] hover:text-[#BE185D] hover:bg-[#FFF5F7]'
                }`}
              >
                <Tv className="w-3.5 h-3.5" />
              </button>

              <div className="hidden md:flex items-center gap-1.5 pl-2 ml-1 border-l border-[rgba(190,24,93,0.12)]">
                <button
                  type="button"
                  onClick={handleToggleMute}
                  aria-label={muted ? 'Unmute music' : 'Mute music'}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-[#6E5B62] hover:text-[#1F171A] cursor-pointer"
                >
                  {muted || volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={muted ? 0 : volume}
                  onChange={(e) => handleVolumeChange(Number(e.target.value))}
                  aria-label="Music volume"
                  className="w-16 accent-[#BE185D] cursor-pointer"
                />
              </div>

              <a
                href={activeTrack.url}
                target="_blank"
                rel="noopener noreferrer"
                title="Open current song on YouTube"
                aria-label="Open current song on YouTube"
                className="inline-flex items-center gap-1 px-1.5 sm:px-2 h-8 rounded-lg text-xs font-medium text-[#6E5B62] hover:text-[#BE185D] hover:bg-[#FFF5F7] transition-colors whitespace-nowrap"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                {embedError && <span className="text-[#BE185D]">Open</span>}
              </a>
            </div>
          </div>
        </div>
      </>
    );
  }
);
