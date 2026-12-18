import { useRef, useState } from 'react';
import { Film, Link2, Plus, Trash2, Upload, Video, ExternalLink } from 'lucide-react';
import {
  extractYouTubeVideoId,
  VideoMemory,
  VideoSourceType,
} from '../data/keepsakeDefaults';

interface VideoKeepsakeSectionProps {
  videos: VideoMemory[];
  onAddVideo: (video: VideoMemory) => void;
  onDeleteVideo: (id: string) => void;
  onVideoPlaybackStart: () => void;
}

export function VideoKeepsakeSection({
  videos,
  onAddVideo,
  onDeleteVideo,
  onVideoPlaybackStart,
}: VideoKeepsakeSectionProps) {
  const [activeVideoId, setActiveVideoId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);

  const [sourceMode, setSourceMode] = useState<VideoSourceType>('youtube');
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeVideo =
    videos.find((v) => v.id === activeVideoId) ?? videos[0] ?? null;

  const handleAddFromLink = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const trimmedUrl = urlInput.trim();
    if (!trimmedUrl) {
      setFormError('Please paste a YouTube or video link.');
      return;
    }

    const todayLabel = new Date().toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });

    if (sourceMode === 'youtube') {
      const ytId = extractYouTubeVideoId(trimmedUrl);
      if (!ytId) {
        setFormError('Could not recognize a valid YouTube link or 11-character video ID.');
        return;
      }
      const created: VideoMemory = {
        id: `vid-${Date.now()}`,
        title: (title.trim() || 'Our Special Video').slice(0, 120),
        caption: (caption.trim() || 'A moving memory sealed inside our Pink Swan keepsake.').slice(0, 400),
        videoType: 'youtube',
        videoUrl: trimmedUrl.slice(0, 500),
        youtubeId: ytId,
        dateLabel: todayLabel,
      };
      onAddVideo(created);
      setActiveVideoId(created.id);
    } else {
      const created: VideoMemory = {
        id: `vid-${Date.now()}`,
        title: (title.trim() || 'Our Special Video').slice(0, 120),
        caption: (caption.trim() || 'A moving memory sealed inside our Pink Swan keepsake.').slice(0, 400),
        videoType: 'url',
        videoUrl: trimmedUrl.slice(0, 500),
        youtubeId: '',
        dateLabel: todayLabel,
      };
      onAddVideo(created);
      setActiveVideoId(created.id);
    }

    setTitle('');
    setCaption('');
    setUrlInput('');
    setShowAddForm(false);
  };

  const handleUploadFile = (file: File | undefined) => {
    if (!file) return;
    setFormError(null);
    if (file.size > 15 * 1024 * 1024) {
      setFormError('Video file is larger than 15MB. For large videos, upload to YouTube (Unlisted) and paste the link.');
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      const todayLabel = new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
      const created: VideoMemory = {
        id: `vid-${Date.now()}`,
        title: (title.trim() || file.name.replace(/\.[^/.]+$/, '') || 'Uploaded Video').slice(0, 120),
        caption: (
          caption.trim() ||
          (dataUrl.length > 840000
            ? 'Saved locally on this device (exceeds 840KB cloud clip size—use a YouTube link for instant phone-to-phone sync).'
            : 'Uploaded inside our Pink Swan keepsake.')
        ).slice(0, 400),
        videoType: 'upload',
        videoUrl: dataUrl,
        youtubeId: '',
        dateLabel: todayLabel,
      };
      onAddVideo(created);
      setActiveVideoId(created.id);
      setTitle('');
      setCaption('');
      setShowAddForm(false);
    };
    reader.readAsDataURL(file);
  };

  return (
    <section
      id="video-memories"
      className="mx-auto max-w-6xl px-4 sm:px-6 py-12 lg:py-16 border-t border-[rgba(190,24,93,0.1)]"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
        <div className="max-w-2xl">
          <p className="text-xs font-medium tracking-wide text-[#BE185D] mb-2">
            Video Keepsake · {videos.length} {videos.length === 1 ? 'Clip' : 'Clips'}
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#1F171A] text-balance">
            Our Special Video Moments
          </h2>
          <p className="mt-3 text-base text-[#6E5B62] leading-relaxed">
            Watch the special video dedicated to our story, or add YouTube clips and short recordings so both phones can replay them anytime.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((prev) => !prev)}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-xl bg-[#BE185D] text-white hover:bg-[#9D174D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          {showAddForm ? 'Close Video Form' : 'Add Video Memory'}
        </button>
      </div>

      {showAddForm && (
        <div className="mb-8 bg-white border border-[rgba(190,24,93,0.16)] rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSourceMode('youtube');
                setFormError(null);
              }}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                sourceMode === 'youtube'
                  ? 'border-[#BE185D] bg-[#FFF5F7] text-[#BE185D]'
                  : 'border-[rgba(190,24,93,0.14)] text-[#6E5B62]'
              }`}
            >
              YouTube Link / Shorts
            </button>
            <button
              type="button"
              onClick={() => {
                setSourceMode('url');
                setFormError(null);
              }}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                sourceMode === 'url'
                  ? 'border-[#BE185D] bg-[#FFF5F7] text-[#BE185D]'
                  : 'border-[rgba(190,24,93,0.14)] text-[#6E5B62]'
              }`}
            >
              Direct Video URL
            </button>
            <button
              type="button"
              onClick={() => {
                setSourceMode('upload');
                setFormError(null);
              }}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                sourceMode === 'upload'
                  ? 'border-[#BE185D] bg-[#FFF5F7] text-[#BE185D]'
                  : 'border-[rgba(190,24,93,0.14)] text-[#6E5B62]'
              }`}
            >
              Upload Short Clip
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Video title (e.g. Our Anniversary Reel)"
              aria-label="Video title"
              className="px-3.5 py-2.5 text-sm rounded-xl border border-[rgba(190,24,93,0.18)] bg-[#FDFBF9] text-[#1F171A] focus:outline-none focus:ring-2 focus:ring-[#F472B6]"
            />
            <input
              type="text"
              maxLength={400}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Sweet note or dedication"
              aria-label="Video dedication caption"
              className="px-3.5 py-2.5 text-sm rounded-xl border border-[rgba(190,24,93,0.18)] bg-[#FDFBF9] text-[#1F171A] focus:outline-none focus:ring-2 focus:ring-[#F472B6]"
            />
          </div>

          {sourceMode === 'upload' ? (
            <div className="flex flex-wrap items-center gap-3">
              <input
                ref={fileInputRef}
                type="file"
                accept="video/*"
                className="hidden"
                onChange={(e) => {
                  handleUploadFile(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl bg-[#BE185D] text-white hover:bg-[#9D174D] cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                Choose Video File
              </button>
              <span className="text-xs text-[#6E5B62]">
                For long HD videos synced across both phones, Unlisted YouTube links work best.
              </span>
            </div>
          ) : (
            <form onSubmit={handleAddFromLink} className="flex flex-col sm:flex-row gap-3">
              <div className="flex-1 relative">
                <Link2 className="w-4 h-4 text-[#BE185D] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder={
                    sourceMode === 'youtube'
                      ? 'Paste YouTube URL (e.g. https://youtu.be/...)'
                      : 'Paste direct .mp4 or video URL'
                  }
                  aria-label="Video URL"
                  className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl border border-[rgba(190,24,93,0.18)] bg-[#FDFBF9] text-[#1F171A] focus:outline-none focus:ring-2 focus:ring-[#F472B6]"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 text-xs font-semibold rounded-xl bg-[#BE185D] text-white hover:bg-[#9D174D] whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Save Video
              </button>
            </form>
          )}

          {formError && (
            <p className="text-xs font-medium text-[#BE185D]" role="alert">
              {formError}
            </p>
          )}
        </div>
      )}

      {!activeVideo ? (
        <div className="bg-[#FFF5F7]/65 border border-dashed border-[rgba(190,24,93,0.28)] rounded-2xl p-8 sm:p-12 text-center space-y-3">
          <div className="w-12 h-12 mx-auto rounded-full bg-white border border-[rgba(190,24,93,0.16)] flex items-center justify-center text-[#BE185D]">
            <Film className="w-5 h-5" />
          </div>
          <h3 className="font-display text-2xl font-semibold text-[#1F171A]">
            Ready for Your Special Video
          </h3>
          <p className="text-sm text-[#6E5B62] max-w-md mx-auto leading-relaxed">
            Tap “Add Video Memory” above to embed a private YouTube link or attach a clip—once saved, both Yitna and Bruktawit can watch it right here.
          </p>
          <button
            type="button"
            onClick={() => setShowAddForm(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl bg-[#BE185D] text-white hover:bg-[#9D174D] cursor-pointer"
          >
            <Video className="w-3.5 h-3.5" />
            Add First Video
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Featured Video Player */}
          <div className="lg:col-span-8 bg-white border border-[rgba(190,24,93,0.14)] rounded-2xl overflow-hidden">
            <div className="aspect-video w-full bg-[#140D10]">
              {activeVideo.videoType === 'youtube' && activeVideo.youtubeId ? (
                <iframe
                  key={activeVideo.id}
                  src={`https://www.youtube.com/embed/${activeVideo.youtubeId}?playsinline=1&rel=0`}
                  title={activeVideo.title}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="w-full h-full border-0"
                />
              ) : (
                <video
                  key={activeVideo.id}
                  src={activeVideo.videoUrl}
                  controls
                  playsInline
                  onPlay={onVideoPlaybackStart}
                  className="w-full h-full object-contain"
                />
              )}
            </div>

            <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="text-xs text-[#6E5B62]">
                  {activeVideo.dateLabel} ·{' '}
                  {activeVideo.videoType === 'youtube' ? 'YouTube Video' : 'Video Clip'}
                </div>
                <h3 className="font-display text-2xl font-semibold text-[#1F171A] mt-1">
                  {activeVideo.title}
                </h3>
                <p className="text-sm text-[#6E5B62] mt-1 leading-relaxed">
                  {activeVideo.caption}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {activeVideo.videoType === 'youtube' && (
                  <a
                    href={activeVideo.videoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[rgba(190,24,93,0.2)] text-[#1F171A] hover:bg-[#FFF5F7]"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-[#BE185D]" />
                    Open
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onDeleteVideo(activeVideo.id);
                    if (activeVideoId === activeVideo.id) setActiveVideoId(null);
                  }}
                  aria-label={`Delete ${activeVideo.title}`}
                  className="w-9 h-9 rounded-lg flex items-center justify-center text-[#6E5B62] hover:text-[#BE185D] hover:bg-[#FFF5F7] transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Playlist / Saved Clips */}
          <div className="lg:col-span-4 bg-white border border-[rgba(190,24,93,0.14)] rounded-2xl p-5 space-y-3">
            <div className="text-xs font-semibold text-[#BE185D]">
              Saved Video Clips ({videos.length})
            </div>
            <div className="divide-y divide-[rgba(190,24,93,0.1)] max-h-[360px] overflow-y-auto">
              {videos.map((v) => {
                const isSelected = v.id === activeVideo.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setActiveVideoId(v.id)}
                    className={`w-full py-3 px-2.5 text-left rounded-xl transition-colors cursor-pointer flex items-start justify-between gap-2 ${
                      isSelected ? 'bg-[#FFF5F7]' : 'hover:bg-[#FDFBF9]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#1F171A] truncate">
                        {v.title}
                      </div>
                      <div className="text-xs text-[#6E5B62] truncate mt-0.5">
                        {v.dateLabel}
                      </div>
                    </div>
                    {isSelected && (
                      <span className="text-[11px] font-semibold text-[#BE185D] shrink-0">
                        Playing
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
