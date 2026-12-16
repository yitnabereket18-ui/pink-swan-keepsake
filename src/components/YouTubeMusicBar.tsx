import { useEffect, useImperativeHandle, useRef, useState, forwardRef } from 'react';
import { Music, Pause, Play, SkipBack, SkipForward, Volume2, VolumeX, ExternalLink } from 'lucide-react';
import { DEFAULT_YOUTUBE_TRACKS, YouTubeTrack } from '../data/keepsakeDefaults';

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
  onPlayStateChange?: (playing: boolean) => void;
}

export const YouTubeMusicBar = forwardRef<YouTubeMusicHandle, YouTubeMusicBarProps>(
  function YouTubeMusicBar({ tracks = DEFAULT_YOUTUBE_TRACKS, onPlayStateChange }, ref) {
    const playerRef = useRef<YTPlayerInstance | null>(null);
    const containerRef = useRef<HTMLDivElement | null>(null);
    const [ready, setReady] = useState(false);
    const [playing, setPlaying] = useState(false);
    const [trackIdx, setTrackIdx] = useState(0);
    const [muted, setMuted] = useState(false);
    const [volume, setVolume] = useState(72);
    const [resolvedTitles, setResolvedTitles] = useState<Record<string, string>>({});
    const [embedError, setEmbedError] = useState(false);
    const pendingPlayRef = useRef(false);

    const activeTrack = tracks[trackIdx] ?? tracks[0];

    useEffect(() => {
      onPlayStateChange?.(playing);
    }, [playing, onPlayStateChange]);

    useEffect(() => {
      let cancelled = false;

      const initPlayer = () => {
        if (cancelled || !containerRef.current || !window.YT?.Player || playerRef.current) return;
        playerRef.current = new window.YT.Player(containerRef.current, {
          height: '1',
          width: '1',
          videoId: tracks[0].videoId,
          playerVars: {
            autoplay: 0,
            controls: 0,
            playsinline: 1,
            rel: 0,
            modestbranding: 1,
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
              // 1 = PLAYING, 2 = PAUSED, 0 = ENDED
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
                // Advance automatically through the 3 romantic tracks
                setTrackIdx((prev) => {
                  const next = (prev + 1) % tracks.length;
                  playerRef.current?.loadVideoById(tracks[next].videoId);
                  return next;
                });
              }
            },
            onError: () => {
              if (cancelled) return;
              setEmbedError(true);
              setPlaying(false);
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

    const displayTitle = resolvedTitles[activeTrack.videoId] || activeTrack.fallbackTitle;

    return (
      <>
        {/* Offscreen 1x1 YouTube iframe host */}
        <div
          className="fixed bottom-0 right-0 w-px h-px opacity-[0.001] pointer-events-none overflow-hidden"
          aria-hidden="true"
        >
          <div ref={containerRef} />
        </div>

        {/* Sleek Bottom Sticky Music Controller */}
        <div className="fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-[rgba(190,24,93,0.14)]">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3">
            {/* Track Info */}
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                  playing ? 'bg-[#BE185D] text-white' : 'bg-[#FFF5F7] text-[#BE185D]'
                }`}
              >
                <Music className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-semibold text-[#1F171A] truncate max-w-[170px] sm:max-w-[260px]">
                  {displayTitle}
                </div>
                <div className="text-[11px] text-[#6E5B62] truncate">
                  {embedError
                    ? 'Open track on YouTube if embed blocked'
                    : playing
                      ? `Playing · Track ${trackIdx + 1} of ${tracks.length}`
                      : `Background Music · ${tracks.length} Songs`}
                </div>
              </div>
            </div>

            {/* Interactive Track Switcher (Desktop) */}
            <div className="hidden md:flex items-center gap-2">
              <label htmlFor="yt-track-select" className="sr-only">
                Select background song
              </label>
              <select
                id="yt-track-select"
                value={trackIdx}
                onChange={(e) => selectTrack(Number(e.target.value), true)}
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[rgba(190,24,93,0.16)] bg-[#FFF5F7] text-[#1F171A] focus:outline-none focus:ring-2 focus:ring-[#F472B6] cursor-pointer"
              >
                {tracks.map((track, idx) => (
                  <option key={track.id} value={idx}>
                    {resolvedTitles[track.videoId]
                      ? `${idx + 1}. ${resolvedTitles[track.videoId].slice(0, 34)}`
                      : `Song ${idx + 1} · ${track.fallbackTitle}`}
                  </option>
                ))}
              </select>
            </div>

            {/* Transport & Volume Controls */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={() => selectTrack(trackIdx - 1, true)}
                aria-label="Previous song"
                className="w-9 h-9 rounded-lg flex items-center justify-center text-[#6E5B62] hover:text-[#1F171A] hover:bg-[#FFF5F7] transition-colors cursor-pointer"
              >
                <SkipBack className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={handleToggle}
                aria-label={playing ? 'Pause background music' : 'Play background music'}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#BE185D] text-white text-xs font-semibold hover:bg-[#9D174D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{playing ? 'Pause' : 'Play Song'}</span>
              </button>

              <button
                type="button"
                onClick={() => selectTrack(trackIdx + 1, true)}
                aria-label="Next song"
                className="w-9 h-9 rounded-lg flex items-center justify-center text-[#6E5B62] hover:text-[#1F171A] hover:bg-[#FFF5F7] transition-colors cursor-pointer"
              >
                <SkipForward className="w-4 h-4" />
              </button>

              <div className="hidden sm:flex items-center gap-1.5 pl-2 ml-1 border-l border-[rgba(190,24,93,0.12)]">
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
                className="w-8 h-8 rounded-lg flex items-center justify-center text-[#6E5B62] hover:text-[#BE185D] hover:bg-[#FFF5F7] transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      </>
    );
  }
);
