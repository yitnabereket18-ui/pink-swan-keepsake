import { DEFAULT_YOUTUBE_TRACKS, MemoryPhoto, resolveAssetUrl, VoiceNote } from '../data/keepsakeDefaults';

async function imageSrcToDataUrl(src: string): Promise<string> {
  const resolved = resolveAssetUrl(src);
  if (resolved.startsWith('data:')) return resolved;
  try {
    const res = await fetch(resolved);
    if (!res.ok) return resolved;
    const blob = await res.blob();
    return await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : resolved);
      reader.onerror = () => resolve(resolved);
      reader.readAsDataURL(blob);
    });
  } catch {
    return resolved;
  }
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function exportStandaloneRomanticHtml(params: {
  coupleTitle: string;
  subtitle: string;
  loveLetter: string;
  memories: MemoryPhoto[];
  voiceNotes: VoiceNote[];
}): Promise<string> {
  const { coupleTitle, subtitle, loveLetter, memories, voiceNotes } = params;

  const inlinedMemories = await Promise.all(
    memories.map(async (m) => ({
      ...m,
      inlinedSrc: await imageSrcToDataUrl(m.src),
    }))
  );

  const realVoiceNotes = voiceNotes.filter((v) => v.audioDataUrl);
  const trackIdsJson = JSON.stringify(DEFAULT_YOUTUBE_TRACKS.map((t) => ({ id: t.videoId, title: t.fallbackTitle })));

  const memoriesHtml = inlinedMemories
    .map(
      (m) => `
      <figure class="card" onclick="openModal('${m.inlinedSrc}', '${escapeHtml(m.title)}', '${escapeHtml(m.caption)}', '${escapeHtml(m.dateLabel)}')">
        <img src="${m.inlinedSrc}" alt="${escapeHtml(m.title)}" loading="lazy" />
        <figcaption>
          <div class="meta">${escapeHtml(m.dateLabel)} · ${escapeHtml(m.category)}</div>
          <h3>${escapeHtml(m.title)}</h3>
          <p>${escapeHtml(m.caption)}</p>
        </figcaption>
      </figure>`
    )
    .join('\n');

  const voicesHtml =
    realVoiceNotes.length > 0
      ? realVoiceNotes
          .map(
            (v) => `
      <div class="voice-card">
        <div class="voice-head">
          <strong>${escapeHtml(v.title)}</strong>
          <span>${escapeHtml(v.recordedAt)}</span>
        </div>
        <p class="voice-note">${escapeHtml(v.note)}</p>
        <audio controls src="${v.audioDataUrl}" preload="metadata"></audio>
      </div>`
          )
          .join('\n')
      : `<div class="voice-card"><p class="voice-note">Open the Pink Swan Studio to record or attach your personal voice message before exporting if you want your audio embedded inside this file.</p></div>`;

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(coupleTitle)} — Pink Swan Keepsake</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,500&family=Plus+Jakarta+Sans:wght@400;500;600&display=swap" rel="stylesheet" />
  <style>
    :root { --bg: #FDFBF9; --card: #FFFFFF; --blush: #FFF5F7; --ink: #1F171A; --muted: #6E5B62; --rose: #BE185D; --pink: #F472B6; --line: rgba(190,24,93,0.14); }
    * { box-sizing: border-box; }
    body { margin: 0; background: var(--bg); color: var(--ink); font-family: "Plus Jakarta Sans", system-ui, sans-serif; line-height: 1.65; }
    .wrap { max-width: 1100px; margin: 0 auto; padding: 36px 20px 100px; }
    header { text-align: center; padding: 32px 0 40px; border-bottom: 1px solid var(--line); }
    .swan-mark { width: 58px; height: 58px; margin: 0 auto 12px; display: block; }
    h1, h2, h3 { font-family: "Cormorant Garamond", Georgia, serif; margin: 0; font-weight: 600; }
    h1 { font-size: clamp(2.3rem, 5vw, 3.8rem); letter-spacing: -0.02em; }
    .subtitle { max-width: 58ch; margin: 12px auto 24px; color: var(--muted); font-size: 1.05rem; }
    .btn { background: var(--rose); color: #fff; border: 0; border-radius: 10px; padding: 12px 22px; font-size: 0.95rem; font-weight: 600; cursor: pointer; font-family: inherit; }
    .btn:hover { opacity: 0.92; }
    .section { margin-top: 52px; }
    .section-title { font-size: 2rem; margin-bottom: 18px; }
    .letter { background: var(--blush); border: 1px solid var(--line); border-radius: 16px; padding: 28px; white-space: pre-wrap; font-family: "Cormorant Garamond", Georgia, serif; font-size: 1.35rem; line-height: 1.7; }
    .voice-grid { display: grid; gap: 16px; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); }
    .voice-card { background: var(--card); border: 1px solid var(--line); border-radius: 16px; padding: 20px; }
    .voice-head { display: flex; justify-content: space-between; gap: 12px; align-items: baseline; margin-bottom: 6px; }
    .voice-head span { font-size: 0.8rem; color: var(--muted); }
    .voice-note { margin: 0 0 14px; font-size: 0.92rem; color: var(--muted); }
    audio { width: 100%; }
    .gallery { column-count: 3; column-gap: 18px; }
    @media (max-width: 900px) { .gallery { column-count: 2; } }
    @media (max-width: 580px) { .gallery { column-count: 1; } }
    .card { break-inside: avoid; margin: 0 0 18px; background: var(--card); border: 1px solid var(--line); border-radius: 14px; overflow: hidden; cursor: pointer; transition: transform 0.2s ease; }
    .card:hover { transform: translateY(-2px); }
    .card img { width: 100%; display: block; object-fit: cover; }
    .card figcaption { padding: 14px 16px 16px; }
    .meta { font-size: 0.78rem; color: var(--muted); margin-bottom: 4px; }
    .card h3 { font-size: 1.3rem; margin-bottom: 4px; }
    .card p { margin: 0; font-size: 0.88rem; color: var(--muted); }
    .music-bar { position: fixed; left: 0; right: 0; bottom: 0; background: rgba(255,255,255,0.95); backdrop-filter: blur(10px); border-top: 1px solid var(--line); padding: 12px 20px; display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; z-index: 40; }
    .music-controls { display: flex; align-items: center; gap: 8px; }
    .music-btn { border: 1px solid var(--line); background: #fff; color: var(--ink); border-radius: 8px; padding: 6px 12px; cursor: pointer; font-weight: 600; font-size: 0.85rem; }
    .music-btn.active { background: var(--rose); color: #fff; border-color: var(--rose); }
    #yt-frame { position: fixed; width: 1px; height: 1px; opacity: 0.001; pointer-events: none; bottom: 0; right: 0; }
    .modal { position: fixed; inset: 0; background: rgba(15,10,12,0.88); display: none; align-items: center; justify-content: center; padding: 24px; z-index: 60; }
    .modal.open { display: flex; }
    .modal-inner { max-width: 820px; width: 100%; background: #fff; border-radius: 16px; overflow: hidden; }
    .modal-inner img { width: 100%; max-height: 70vh; object-fit: contain; background: #140f11; display: block; }
    .modal-cap { padding: 18px 22px; display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <svg class="swan-mark" viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <path d="M22 46C14 46 10 40 12 33C14 27 21 27 27 29C32 31 35 23 32 16C30 11 33 7 38 7C43 7 45 12 43 17C40 24 41 29 47 30C53 31 55 37 52 42C48 47 36 47 22 46Z" fill="#F472B6" stroke="#BE185D" stroke-width="2"/>
        <path d="M43 12L49 14L43 17Z" fill="#F59E0B"/>
      </svg>
      <h1>${escapeHtml(coupleTitle)}</h1>
      <p class="subtitle">${escapeHtml(subtitle)}</p>
      <button class="btn" onclick="togglePlay()">Play Our Background Songs</button>
    </header>

    <section class="section">
      <h2 class="section-title">A Letter For You</h2>
      <div class="letter">${escapeHtml(loveLetter)}</div>
    </section>

    <section class="section">
      <h2 class="section-title">Voice Notes</h2>
      <div class="voice-grid">${voicesHtml}</div>
    </section>

    <section class="section">
      <h2 class="section-title">Our Shared Memories</h2>
      <div class="gallery">${memoriesHtml}</div>
    </section>
  </div>

  <div class="music-bar">
    <div><strong id="track-name">Our Song I</strong> <span id="track-status" style="font-size:0.82rem;color:#6E5B62;">· Ready</span></div>
    <div class="music-controls">
      <button class="music-btn" onclick="prevTrack()">Prev</button>
      <button class="music-btn active" id="play-btn" onclick="togglePlay()">Play Music</button>
      <button class="music-btn" onclick="nextTrack()">Next</button>
    </div>
  </div>

  <div id="yt-frame"></div>

  <div id="modal" class="modal" onclick="if(event.target===this)closeModal()">
    <div class="modal-inner">
      <img id="modal-img" src="" alt="" />
      <div class="modal-cap">
        <div>
          <div id="modal-date" class="meta"></div>
          <h3 id="modal-title"></h3>
          <p id="modal-desc" style="margin:6px 0 0;color:#6E5B62;"></p>
        </div>
        <button class="music-btn" onclick="closeModal()">Close</button>
      </div>
    </div>
  </div>

  <script>
    const TRACKS = ${trackIdsJson};
    let currentIdx = 0;
    let player = null;
    let isPlaying = false;

    function openModal(src, title, desc, date) {
      document.getElementById('modal-img').src = src;
      document.getElementById('modal-title').textContent = title;
      document.getElementById('modal-desc').textContent = desc;
      document.getElementById('modal-date').textContent = date;
      document.getElementById('modal').classList.add('open');
    }
    function closeModal() { document.getElementById('modal').classList.remove('open'); }
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });

    const tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    document.head.appendChild(tag);

    window.onYouTubeIframeAPIReady = function() {
      player = new YT.Player('yt-frame', {
        height: '1', width: '1',
        videoId: TRACKS[0].id,
        playerVars: { autoplay: 0, controls: 0, playsinline: 1 },
        events: {
          onStateChange: (e) => {
            if (e.data === YT.PlayerState.ENDED) nextTrack();
            if (e.data === YT.PlayerState.PLAYING) {
              isPlaying = true;
              const info = player.getVideoData ? player.getVideoData() : null;
              document.getElementById('track-name').textContent = (info && info.title) ? info.title : TRACKS[currentIdx].title;
              document.getElementById('track-status').textContent = '· Playing';
              document.getElementById('play-btn').textContent = 'Pause';
            }
            if (e.data === YT.PlayerState.PAUSED) {
              isPlaying = false;
              document.getElementById('track-status').textContent = '· Paused';
              document.getElementById('play-btn').textContent = 'Play Music';
            }
          }
        }
      });
    };

    function togglePlay() {
      if (!player || !player.playVideo) return;
      if (isPlaying) player.pauseVideo(); else player.playVideo();
    }
    function nextTrack() {
      currentIdx = (currentIdx + 1) % TRACKS.length;
      if (player && player.loadVideoById) {
        player.loadVideoById(TRACKS[currentIdx].id);
        document.getElementById('track-name').textContent = TRACKS[currentIdx].title;
      }
    }
    function prevTrack() {
      currentIdx = (currentIdx - 1 + TRACKS.length) % TRACKS.length;
      if (player && player.loadVideoById) {
        player.loadVideoById(TRACKS[currentIdx].id);
        document.getElementById('track-name').textContent = TRACKS[currentIdx].title;
      }
    }
  </script>
</body>
</html>`;
}
