// Load the 3D dependencies only when initializing the model viewer. A CDN failure
// must never prevent the rest of the portfolio from rendering.
let THREE, GLTFLoader, OrbitControls;

const DATA_PATH = new URL('./data/portfolio.json', window.location.href);
const fallbackData = {
  profile: {name:'Omojasola Solomon',email:'geniusomojasola@gmail.com',whatsapp:'2348119809701',youtube:'https://www.youtube.com/@geniusrealms',showreel:'https://youtu.be/N2yVij9h-Y8'},
  projects: [{id:'creative-showreel',title:'Creative Showreel',category:'video',description:'A selection of creative work across editing, motion and visual effects.',url:'https://youtu.be/N2yVij9h-Y8'}],
  models: [{id:'school-desk',title:'School Desk',description:'Interactive 3D model sample.',src:'models/School%20Desk.glb'}]
};
let portfolio = fallbackData;
let currentFilter = 'all';
let modelRoot = null;
let scene, camera, renderer, controls, wireMaterial;
let currentView = 'solid';
let modelTransitionFrame = 0;
let modelWipeState = null;
let modelWipeDivider = null;
let modelStableMode = null;
let modelLoadToken = 0;
let selectedModel = null;
let cameraHome = null;
let showreelFrame = null;
let showreelVideoId = 'N2yVij9h-Y8';
let showreelClock = null;
let reelDuration = 0;
let reelCurrentTime = 0;
let reelPlayerState = -1;
let reelMuted = false;

const $ = id => document.getElementById(id);
const iconSvg = name => {
 const paths = {up:'M7 17 17 7M7 7h10v10',play:'m8 5 11 7-11 7z',pause:'M8 5v14M16 5v14',volume:'M11 5 6 9H3v6h3l5 4zM15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13',mute:'M11 5 6 9H3v6h3l5 4zM16 9l5 6m0-6-5 6',expand:'M8 3H5a2 2 0 0 0-2 2v3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3',refresh:'M20 11a8 8 0 0 0-14.9-3M4 4v4h4M4 13a8 8 0 0 0 14.9 3M20 20v-4h-4'};
 return '<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="'+(paths[name]||paths.up)+'"/></svg>';
};

const escapeText = value => String(value == null ? '' : value);

function youtubeId(url) {
  const value = String(url || '');
  const patterns = [/[?&]v=([\w-]{11})/, /youtu\.be\/([\w-]{11})/, /youtube\.com\/shorts\/([\w-]{11})/, /youtube\.com\/embed\/([\w-]{11})/];
  for (const pattern of patterns) { const match = value.match(pattern); if (match) return match[1]; }
  return null;
}

function sourceInfo(url) {
  const value = String(url || '').trim();
  const videoId = youtubeId(value);
  if (videoId) return {kind:'youtube', embed:'https://www.youtube-nocookie.com/embed/' + videoId, thumbnail:'https://img.youtube.com/vi/' + videoId + '/hqdefault.jpg'};
  const drive = value.match(/drive\.google\.com\/(?:file\/d\/|open\?id=)([A-Za-z0-9_-]+)/);
  if (drive) return {kind:'drive', embed:'https://drive.google.com/file/d/' + drive[1] + '/preview', thumbnail:null};
  if (/\.(mp4|webm|ogg)(\?|$)/i.test(value)) return {kind:'video', embed:value, thumbnail:null};
  return {kind:'link', embed:value, thumbnail:null};
}

function safeUrl(url) {
  try { const parsed = new URL(url, window.location.href); return ['http:','https:'].includes(parsed.protocol) ? parsed.href : ''; }
  catch { return ''; }
}

function projectLabel(category) {
  return ({gamedev:'GAME DEVELOPMENT','3d':'3D ART',animation:'ANIMATION',video:'VIDEO / VFX'})[category] || 'PROJECT';
}

function getVisibleProjects() {
  return (Array.isArray(portfolio.projects) ? portfolio.projects : []).filter(project =>
    currentFilter === 'all' || project.category === currentFilter
  );
}

function renderProjects() {
  const grid = $('project-grid');
  grid.replaceChildren();
  const projects = Array.isArray(portfolio.projects) ? portfolio.projects : [];
  const shown = getVisibleProjects();
  activeProjectIndex = 0;
  $('count-all').textContent = String(projects.length).padStart(2,'0');
  $('project-empty').hidden = shown.length > 0;

  shown.forEach((project, index) => {
    const info = sourceInfo(project.url);
    const cover = safeUrl(project.thumbnail) || info.thumbnail;
    const card = document.createElement('article');
    card.className = 'project-card';
    card.tabIndex = -1;
    card.setAttribute('role','group');

    const image = document.createElement('div');
    image.className = 'project-image';
    const label = document.createElement('span');
    label.className = 'project-type';
    label.textContent = project.video ? 'BLENDER / 3D' : project.embedUrl ? 'PLAYABLE GAME' : projectLabel(project.category);
    image.append(label);

    if (project.embedUrl) {
      image.classList.add('project-game-preview');
      image.dataset.gameUrl = safeUrl(project.embedUrl);
      image.append(makePlaceholder('HOVERCRAFT RACING'));
      const mobileLaunch = document.createElement('button');
      mobileLaunch.type = 'button';
      mobileLaunch.className = 'project-mobile-launch';
      mobileLaunch.innerHTML = iconSvg('play') + ' PLAY GAME';
      mobileLaunch.setAttribute('aria-label', 'Play Hovercraft Racing');
      mobileLaunch.addEventListener('click', event => {
        event.preventDefault();
        event.stopPropagation();
        launchMobileGame(project);
      });
      image.append(mobileLaunch);
    } else if (project.video) {
      const video = document.createElement('video');
      video.className = 'project-video';
      video.src = project.video;
      video.muted = true;
      video.defaultMuted = true;
      video.playsInline = true;
      video.preload = 'metadata';
      video.disablePictureInPicture = true;
      video.setAttribute('aria-label', escapeText(project.title));
      image.append(video);
    } else if (cover) {
      const img = document.createElement('img');
      img.src = cover;
      img.alt = escapeText(project.title) + ' preview';
      img.loading = 'lazy';
      img.onerror = () => { img.remove(); image.append(makePlaceholder(project.title)); };
      image.append(img);
    } else image.append(makePlaceholder(project.title));

    const open = project.embedUrl ? document.createElement('button') : document.createElement('span');
    open.className = project.embedUrl ? 'project-open project-game-expand' : 'project-open';
    if (project.embedUrl) { open.type = 'button'; open.innerHTML = iconSvg('expand') + ' EXPAND'; open.setAttribute('aria-label', 'Expand Hovercraft Racing'); }
    else open.innerHTML = project.video ? '' : iconSvg('up');
    image.append(open);


    const meta = document.createElement('div');
    meta.className = 'project-meta';
    const copy = document.createElement('div');
    const title = document.createElement('h3');
    title.textContent = escapeText(project.title);
    const description = document.createElement('p');
    description.textContent = escapeText(project.description || 'Selected creative work.');
    copy.append(title,description);
    const number = document.createElement('span');
    number.className = 'project-number';
    number.textContent = String(index + 1).padStart(2,'0');
    meta.append(copy,number);
    card.append(image,meta);
    grid.append(card);
  });
  updateProjectCarousel();
}

function makePlaceholder(title) {
  const placeholder = document.createElement('div');
  placeholder.className = 'project-placeholder';
  const word = document.createElement('span');
  word.textContent = escapeText(title || 'Genius Realms');
  placeholder.append(word);
  return placeholder;
}

let gameDisplayFpsRaf = 0;
let gameDisplayFpsActive = false;

function stopGameDisplayFps() {
  gameDisplayFpsActive = false;
  if (gameDisplayFpsRaf) cancelAnimationFrame(gameDisplayFpsRaf);
  gameDisplayFpsRaf = 0;
}

function startGameDisplayFps(output) {
  stopGameDisplayFps();
  gameDisplayFpsActive = true;
  let frames = 0;
  let lastUpdate = performance.now();

  const sample = now => {
    if (!gameDisplayFpsActive || !output?.isConnected) return;
    frames++;
    const elapsed = now - lastUpdate;
    if (elapsed >= 500) {
      output.textContent = 'DISPLAY ' + Math.round(frames * 1000 / elapsed) + ' FPS';
      frames = 0;
      lastUpdate = now;
    }
    gameDisplayFpsRaf = requestAnimationFrame(sample);
  };
  gameDisplayFpsRaf = requestAnimationFrame(sample);
}

let mobileGameSession = null;
let mobileGameHistoryPushed = false;
let mobileGameFullscreenEntered = false;
// Keep fullscreen and orientation APIs out of the mobile launch path while isolating
// the iframe lifecycle issue reported on phones.
// Set true only if the isolated overlay/iframe test still crashes on the target phone.
const MOBILE_GAME_OPEN_STANDALONE_PAGE = false;
let suspendedPageMedia = null;
let suspendedViewerModel = null;
let viewerStopRender = null;
let viewerResizeObserver = null;
let viewerVisibilityObserver = null;
let viewerVisibilityHandler = null;
let viewerWindowResizeHandler = null;
let viewerIsSuspended = false;

function suspendPortfolioForGame() {
  window.dispatchEvent(new CustomEvent('genius:game-start'));
  // Pause and unload every HTML video before starting Unity. Calling load()
  // after removing sources releases the media pipeline and decoder buffers.
  suspendedPageMedia = Array.from(document.querySelectorAll('video')).map(video => {
    const state = {
      video,
      wasPlaying: !video.paused && !video.ended,
      currentTime: Number.isFinite(video.currentTime) ? video.currentTime : 0,
      src: video.getAttribute('src'),
      sources: Array.from(video.querySelectorAll('source')).map(source => ({
        element: source,
        src: source.getAttribute('src'),
        type: source.getAttribute('type')
      }))
    };
    try { video.pause(); } catch {}
    video.removeAttribute('src');
    state.sources.forEach(source => source.element.removeAttribute('src'));
    try { video.load(); } catch {}
    return state;
  });

  // Stop the YouTube player too; it is an iframe-backed media session.
  try {
    showreelFrame?.pauseVideo?.();
    showreelFrame?.destroy?.();
  } catch {}
  showreelFrame = null;
  if (showreelClock) clearInterval(showreelClock);
  showreelClock = null;

  // Release WebGL resources while Unity is active to avoid competing GPU
  // contexts and retained model textures on memory-constrained phones.
  if (renderer || scene || modelRoot) {
    suspendedViewerModel = selectedModel;
    viewerIsSuspended = true;
    modelLoadToken++;
    if (viewerStopRender) viewerStopRender();
    if (viewerResizeObserver) viewerResizeObserver.disconnect();
    if (viewerVisibilityObserver) viewerVisibilityObserver.disconnect();
    if (viewerWindowResizeHandler) window.removeEventListener('resize',viewerWindowResizeHandler);
    if (viewerVisibilityHandler) document.removeEventListener('visibilitychange',viewerVisibilityHandler);
    if (modelTransitionFrame) cancelAnimationFrame(modelTransitionFrame);
    modelTransitionFrame = 0;
    disposeModel(modelRoot);
    modelRoot = null;
    try { controls?.dispose?.(); } catch {}
    try { renderer?.renderLists?.dispose?.(); } catch {}
    try { renderer?.dispose?.(); } catch {}
    try { renderer?.forceContextLoss?.(); } catch {}
    renderer = null;
    controls = null;
    scene = null;
    camera = null;
    cameraHome = null;
    // A fresh canvas guarantees the released WebGL context is not reused.
    const oldCanvas = $('model-canvas');
    if (oldCanvas?.parentNode) {
      const freshCanvas = oldCanvas.cloneNode(false);
      oldCanvas.replaceWith(freshCanvas);
    }
  }
}

async function restorePortfolioAfterGame() {
  const media = suspendedPageMedia || [];
  suspendedPageMedia = null;
  media.forEach(state => {
    const video = state.video;
    if (!video?.isConnected) return;
    if (state.src !== null) video.setAttribute('src',state.src);
    state.sources.forEach(source => {
      if (source.src !== null) source.element.setAttribute('src',source.src);
      if (source.type !== null) source.element.setAttribute('type',source.type);
    });
    try { video.load(); } catch {}
    const restorePlayback = () => {
      if (!video.isConnected) return;
      if (state.currentTime > 0) {
        try { video.currentTime = state.currentTime; } catch {}
      }
      if (state.wasPlaying) {
        const play = video.play();
        if (play?.catch) play.catch(() => {});
      }
    };
    if (video.readyState >= 1) restorePlayback();
    else video.addEventListener('loadedmetadata',restorePlayback,{once:true});
  });

  if (document.querySelector('.showreel-section')) setupShowreelPlayer();

  window.dispatchEvent(new CustomEvent('genius:game-end'));

  if (suspendedViewerModel) {
    const model = suspendedViewerModel;
    suspendedViewerModel = null;
    viewerIsSuspended = false;
    await setupViewer();
    if (scene && model) {
      document.querySelectorAll('.model-item').forEach(button => {
        button.classList.toggle('active',button.querySelector('strong')?.textContent === model.title);
      });
      loadModel(model);
    }
  } else {
    viewerIsSuspended = false;
  }
}

function setMobileGameOrientationHint() {
  const overlay = $('mobile-game-overlay');
  if (!overlay || !mobileGameSession) return;
  overlay.classList.toggle('is-portrait', window.matchMedia('(orientation: portrait)').matches);
}

function mountMobileGameFrame() {
  const session = mobileGameSession;
  if (!session || !session.active) return;
  const host = $('mobile-game-frame-host');
  host.replaceChildren();
  const frame = document.createElement('iframe');
  frame.className = 'mobile-game-frame';
  frame.title = 'Hovercraft Racing mobile game';
  frame.allow = 'autoplay; fullscreen; gamepad; xr-spatial-tracking';
  frame.allowFullscreen = true;
  frame.referrerPolicy = 'strict-origin-when-cross-origin';
  frame.setAttribute('loading', 'eager');
  frame.addEventListener('error', () => showMobileGameError('The game could not be downloaded. Check your connection and try again.'));
  session.frame = frame;
  host.append(frame);
  frame.src = session.url;
  $('mobile-game-progress').style.width = '0%';
  $('mobile-game-progress-text').textContent = 'DOWNLOADING GAME · 0%';
  $('mobile-game-status').textContent = 'LOADING';
  $('mobile-game-error').hidden = true;
  $('mobile-game-loading').hidden = false;
}

function showMobileGameError(message) {
  if (!mobileGameSession?.active) return;
  $('mobile-game-status').textContent = 'LOAD FAILED';
  $('mobile-game-progress-text').textContent = message || 'The game could not be loaded.';
  $('mobile-game-error').hidden = false;
}

function launchMobileGame(project) {
  if (mobileGameSession?.active) return;
  const url = safeUrl(project.embedUrl);
  if (!url) return;

  const overlay = $('mobile-game-overlay');
  suspendPortfolioForGame();
  const scrollY = window.scrollY;
  mobileGameSession = {active:true,url,frame:null,scrollY,quitResolver:null};
  mobileGameFullscreenEntered = false;

  // Freeze the document at its current scroll position while the game owns touch input.
  mobileGameSession.bodyStyle = document.body.style.cssText;
  mobileGameSession.htmlStyle = document.documentElement.style.cssText;
  document.body.style.position = 'fixed';
  document.body.style.top = '-' + scrollY + 'px';
  document.body.style.left = '0';
  document.body.style.right = '0';
  document.body.style.width = '100%';
  document.body.style.overflow = 'hidden';
  document.documentElement.style.overflow = 'hidden';

  overlay.hidden = false;
  overlay.classList.add('is-open');
  overlay.setAttribute('aria-hidden','false');
  $('mobile-game-status').textContent = 'PREPARING';
  $('mobile-game-loading').hidden = false;
  $('mobile-game-error').hidden = true;
  $('mobile-game-progress').style.width = '0%';
  $('mobile-game-progress-text').textContent = 'STARTING GAME…';
  setMobileGameOrientationHint();

  // These calls are made directly from the player's tap. iOS may reject both;
  // the fixed overlay remains the fullscreen fallback.
  try {
    if (overlay.requestFullscreen) {
      overlay.requestFullscreen().then(() => {
        mobileGameFullscreenEntered = true;
        return screen.orientation?.lock?.('landscape');
      }).catch(() => {});
    } else {
      const orientationLock = screen.orientation?.lock?.('landscape');
      orientationLock?.catch(() => {});
    }
  } catch {}
  try {
    history.pushState({...history.state,mobileGameOverlay:true},'',location.href);
    mobileGameHistoryPushed = true;
  } catch { mobileGameHistoryPushed = false; }

  mountMobileGameFrame();
}

async function closeMobileGame(options = {}) {
  const session = mobileGameSession;
  if (!session?.active) return;
  session.active = false;
  $('mobile-game-status').textContent = 'CLOSING';
  const frame = session.frame;

  // Ask Unity to quit and close its audio contexts before destroying the iframe.
  const quitAcknowledged = new Promise(resolve => { session.quitResolver = resolve; });
  if (frame?.contentWindow) {
    try { frame.contentWindow.postMessage({source:'genius-realms-parent',type:'quit'},location.origin); } catch {}
    await Promise.race([quitAcknowledged,new Promise(resolve => setTimeout(resolve,1100))]);
  }
  if (frame) frame.src = 'about:blank';
  $('mobile-game-frame-host').replaceChildren();

  if (document.fullscreenElement === $('mobile-game-overlay') && document.exitFullscreen) {
    try { await document.exitFullscreen(); } catch {}
  }
  mobileGameFullscreenEntered = false;
  try { screen.orientation?.unlock?.(); } catch {}

  const overlay = $('mobile-game-overlay');
  overlay.classList.remove('is-open','is-portrait');
  overlay.setAttribute('aria-hidden','true');
  overlay.hidden = true;
  document.body.style.cssText = session.bodyStyle;
  document.documentElement.style.cssText = session.htmlStyle;
  window.scrollTo(0,session.scrollY);
  mobileGameSession = null;
  await restorePortfolioAfterGame();

  if (!options.fromPop && mobileGameHistoryPushed && history.state?.mobileGameOverlay) {
    mobileGameHistoryPushed = false;
    history.back();
  } else {
    mobileGameHistoryPushed = false;
  }
}

window.addEventListener('message', event => {
  const session = mobileGameSession;
  if (!session || !session.frame || event.source !== session.frame.contentWindow || event.origin !== location.origin) return;
  const data = event.data;
  if (!data || data.source !== 'genius-realms-hovercraft') return;
  if (data.type === 'quit-complete') {
    session.quitResolver?.();
    return;
  }
  if (!session.active) return;

  if (data.type === 'progress') {
    const progress = Math.max(0,Math.min(1,Number(data.progress) || 0));
    $('mobile-game-progress').style.width = (progress * 100) + '%';
    $('mobile-game-progress-text').textContent = 'DOWNLOADING GAME · ' + Math.round(progress * 100) + '%';
  } else if (data.type === 'ready') {
    $('mobile-game-progress').style.width = '100%';
    $('mobile-game-progress-text').textContent = 'GAME READY';
    $('mobile-game-status').textContent = 'READY';
    $('mobile-game-loading').hidden = true;
  } else if (data.type === 'error') {
    showMobileGameError(data.message || 'The game failed to start.');
  }
});

window.addEventListener('popstate',() => {
  if (mobileGameSession?.active) closeMobileGame({fromPop:true});
});
window.addEventListener('orientationchange',setMobileGameOrientationHint);
window.addEventListener('resize',setMobileGameOrientationHint);
document.addEventListener('fullscreenchange',() => {
  if (mobileGameSession?.active && mobileGameFullscreenEntered && !document.fullscreenElement) {
    closeMobileGame({fromFullscreen:true});
  }
});
document.addEventListener('keydown',event => {
  if (event.key === 'Escape' && mobileGameSession?.active) closeMobileGame();
});
document.addEventListener('gesturestart',event => {
  if (mobileGameSession?.active) event.preventDefault();
},{passive:false});
document.addEventListener('touchmove',event => {
  if (mobileGameSession?.active && !event.target.closest('#mobile-game-frame-host')) event.preventDefault();
},{passive:false});
document.addEventListener('wheel',event => {
  if (mobileGameSession?.active) event.preventDefault();
},{passive:false});

function openProject(project) {
  const info = sourceInfo(project.url);
  const playableUrl = safeUrl(project.embedUrl);
  $('modal-category').textContent = playableUrl ? 'PLAYABLE UNITY WEB GAME' : projectLabel(project.category);
  $('modal-title').textContent = escapeText(project.title);
  $('modal-description').textContent = escapeText(project.description || '');
  const media = $('modal-media');
  stopGameDisplayFps();
  media.replaceChildren();

  if (playableUrl) {
    const player = document.createElement('section');
    player.className = 'game-player';
    player.setAttribute('aria-label', 'Hovercraft Racing game player');

    const toolbar = document.createElement('div');
    toolbar.className = 'game-player-toolbar';

    const identity = document.createElement('div');
    identity.className = 'game-player-identity';
    identity.innerHTML = '<span class="game-player-live"></span><span>LIVE GAME SESSION</span>';

    const metrics = document.createElement('div');
    metrics.className = 'game-player-metrics';

    const fps = document.createElement('span');
    fps.className = 'game-player-fps';
    fps.textContent = 'DISPLAY -- FPS';
    fps.title = 'Browser display frame rate, not Unity internal FPS';
    fps.setAttribute('aria-label', 'Browser display frame rate');

    const target = document.createElement('span');
    target.className = 'game-player-target';
    target.textContent = '16:9 VIEWPORT';

    metrics.append(fps, target);

    const stage = document.createElement('div');
    stage.className = 'game-player-stage';

    const frame = document.createElement('iframe');
    frame.src = playableUrl;
    frame.title = escapeText(project.title) + ' playable game';
    frame.allow = 'autoplay; fullscreen; gamepad; xr-spatial-tracking; clipboard-read; clipboard-write';
    frame.allowFullscreen = true;
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    stage.append(frame);

    const controls = document.createElement('div');
    controls.className = 'game-player-controls';

    const hint = document.createElement('span');
    hint.className = 'game-player-hint';
    hint.textContent = 'BEST EXPERIENCE AT 1920 × 1080';

    const actions = document.createElement('div');
    actions.className = 'game-player-actions';

    const refresh = document.createElement('button');
    refresh.type = 'button';
    refresh.className = 'game-player-button';
    refresh.innerHTML = iconSvg('refresh') + ' RESTART';
    refresh.addEventListener('click', () => {
      const currentSrc = frame.src;
      frame.src = 'about:blank';
      requestAnimationFrame(() => { frame.src = currentSrc; });
    });

    const fullscreen = document.createElement('button');
    fullscreen.type = 'button';
    fullscreen.className = 'game-player-button game-player-fullscreen';
    fullscreen.innerHTML = iconSvg('expand') + ' FULLSCREEN';
    fullscreen.addEventListener('click', async () => {
      try {
        if (!document.fullscreenElement) await stage.requestFullscreen();
        else await document.exitFullscreen();
      } catch (error) {
        console.warn('Fullscreen request was not available:', error);
      }
    });

    actions.append(refresh, fullscreen);
    controls.append(hint, actions);
    toolbar.append(identity, metrics);
    player.append(toolbar, stage, controls);
    media.append(player);
    startGameDisplayFps(fps);
  } else if (info.kind === 'youtube' || info.kind === 'drive') {
    const frame = document.createElement('iframe');
    frame.src = info.embed;
    frame.title = escapeText(project.title);
    frame.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
    frame.allowFullscreen = true;
    media.append(frame);
  } else if (info.kind === 'video') {
    const video = document.createElement('video');
    video.src = info.embed;
    video.controls = true;
    video.autoplay = true;
    media.append(video);
  } else {
    const message = document.createElement('div');
    message.className = 'viewer-empty';
    message.innerHTML = '<span class="viewer-empty-mark">'+iconSvg('up')+'</span><p>Open this project in a new tab</p>';
    media.append(message);
  }
  const source = $('modal-source');
  const url = safeUrl(project.url);
  source.href = url || '#';
  source.innerHTML = (playableUrl ? 'OPEN GAME PAGE ' : 'OPEN ORIGINAL ') + iconSvg('up');
  source.hidden = !url;
  if (info.kind === 'link' && url && !playableUrl) window.open(url,'_blank','noopener,noreferrer');
  $('project-modal').classList.toggle('game-open', Boolean(playableUrl));
  $('project-modal').classList.add('open');
  $('project-modal').setAttribute('aria-hidden','false');
  document.body.style.overflow = 'hidden';
}

function closeProject() {
  stopGameDisplayFps();
  $('project-modal').classList.remove('open','game-open');
  $('project-modal').setAttribute('aria-hidden','true');
  $('modal-media').replaceChildren();
  document.body.style.overflow = '';
}

function applyProfile() {
  const profile = portfolio.profile || {};
  const email = String(profile.email || 'geniusomojasola@gmail.com').trim();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) $('contact-email').href = 'mailto:' + email;
  if (profile.youtube) $('contact-youtube').href = safeUrl(profile.youtube) || '#';
  if (profile.whatsapp) $('contact-whatsapp').href = 'https://wa.me/' + String(profile.whatsapp).replace(/\D/g,'');
  const reel = safeUrl(profile.showreel || fallbackData.profile.showreel);
  if (reel) {
    const info = sourceInfo(reel);
    if (info.kind === 'youtube') showreelVideoId = youtubeId(reel) || showreelVideoId;
    const reelLink = $('hero-reel-link');
    if (reelLink) reelLink.href = reel;
  }
}

function setupShowreelPlayer() {
  const host = $('hero-reel-player');
  if (!host || showreelFrame) return;

  // Defer the YouTube iframe/API until the showreel is close to the viewport.
  const section = host.closest('.showreel-section') || host;
  const observer = new IntersectionObserver(entries => {
    if (!entries[0].isIntersecting) return;
    observer.disconnect();
    loadYouTubeApi();
  }, {rootMargin:'300px 0px'});
  observer.observe(section);
}

function loadYouTubeApi() {
  if (window.YT?.Player) { createShowreelPlayer(); return; }
  const previous = window.onYouTubeIframeAPIReady;
  window.onYouTubeIframeAPIReady = () => {
    if (typeof previous === 'function') previous();
    createShowreelPlayer();
  };
  if (document.querySelector('script[data-youtube-iframe-api]')) return;
  const script = document.createElement('script');
  script.src = 'https://www.youtube.com/iframe_api';
  script.async = true;
  script.dataset.youtubeIframeApi = 'true';
  script.onerror = () => showReelFallback('YouTube could not be loaded. Check your connection or open the showreel directly.');
  document.head.append(script);
}

function showReelFallback(message) {
  const wrap = document.querySelector('.reel-player-wrap');
  if (!wrap) return;

  const fallback = document.createElement('div');
  fallback.className = 'reel-fallback';

  const note = document.createElement('p');
  note.textContent = message;

  const link = document.createElement('a');
  link.href = safeUrl($('hero-reel-link')?.href) || 'https://youtu.be/' + showreelVideoId;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.innerHTML = 'WATCH ON YOUTUBE ' + iconSvg('up');

  fallback.append(note, link);
  wrap.replaceChildren(fallback);

  $('reel-current-time').textContent = 'UNAVAILABLE';
  $('reel-duration').textContent = '--:--';
  ['reel-play', 'reel-progress', 'reel-mute', 'reel-volume'].forEach(id => {
    const control = $(id);
    if (control) control.disabled = true;
  });
}

function createShowreelPlayer() {
  const host = $('hero-reel-player');
  if (!host || showreelFrame || !window.YT?.Player) return;
  showreelFrame = new YT.Player(host, {
    videoId: showreelVideoId,
    playerVars: {
      controls: 0,
      rel: 0,
      playsinline: 1,
      enablejsapi: 1,
      ...(window.location.origin && window.location.origin !== 'null' ? { origin: window.location.origin } : {})
    },
    events: {
      onReady: event => {
        const iframe = event.target.getIframe();
        iframe.title = 'MT VFX and Video Editing Showreel';
        iframe.referrerPolicy = 'strict-origin-when-cross-origin';
        event.target.setVolume(Number($('reel-volume').value));
        reelDuration = event.target.getDuration() || 0;
        $('reel-duration').textContent = formatPlayerTime(reelDuration);
      },
      onStateChange: event => updateReelState(event.data),
      onError: event => {
        console.error('Showreel player error:', event.data);
        const messages = {
          2: 'The YouTube video link appears to be invalid.',
          5: 'This video could not be played in the embedded player.',
          100: 'This video is unavailable or private.',
          101: 'The video owner has disabled playback on other websites.',
          150: 'The video owner has disabled playback on other websites.',
          153: 'YouTube could not verify this page for embedded playback.'
        };
        showReelFallback(messages[event.data] || 'The showreel could not be played here.');
      }
    }
  });
  if (showreelClock) clearInterval(showreelClock);
  showreelClock = setInterval(() => {
    if (!showreelFrame || typeof showreelFrame.getCurrentTime !== 'function') return;
    reelDuration = showreelFrame.getDuration() || reelDuration;
    reelCurrentTime = showreelFrame.getCurrentTime() || 0;
    $('reel-current-time').textContent = formatPlayerTime(reelCurrentTime);
    $('reel-duration').textContent = formatPlayerTime(reelDuration);
    if (!$('reel-progress').matches(':active') && reelDuration) {
      $('reel-progress').value = Math.round(reelCurrentTime / reelDuration * 1000);
    }
  }, 500);
}

function updateReelState(state) {
  reelPlayerState = state;
  const playing = state === YT.PlayerState.PLAYING;
  $('reel-play').innerHTML = iconSvg(playing ? 'pause' : 'play');
  $('reel-play').setAttribute('aria-label', playing ? 'Pause video' : 'Play video');
}

function formatPlayerTime(seconds) {
  const value = Math.max(0, Math.floor(Number(seconds) || 0));
  return Math.floor(value / 60) + ':' + String(value % 60).padStart(2,'0');
}

function setupShowreelControls() {
  $('reel-play').addEventListener('click', () => {
    if (!showreelFrame) return;
    if (reelPlayerState === YT.PlayerState.PLAYING) showreelFrame.pauseVideo();
    else showreelFrame.playVideo();
  });
  $('reel-progress').addEventListener('input', event => {
    const time = Number(event.target.value) / 1000 * reelDuration;
    $('reel-current-time').textContent = formatPlayerTime(time);
  });
  $('reel-progress').addEventListener('change', event => {
    if (showreelFrame && reelDuration) showreelFrame.seekTo(Number(event.target.value) / 1000 * reelDuration, true);
  });
  $('reel-volume').addEventListener('input', event => {
    if (!showreelFrame) return;
    const volume = Number(event.target.value);
    showreelFrame.setVolume(volume);
    if (volume > 0) showreelFrame.unMute();
    else showreelFrame.mute();
    reelMuted = volume === 0;
    $('reel-mute').innerHTML = iconSvg(reelMuted ? 'mute' : 'volume');
  });
  $('reel-mute').addEventListener('click', () => {
    if (!showreelFrame) return;
    if (reelMuted) {
      showreelFrame.unMute();
      showreelFrame.setVolume(Number($('reel-volume').value) || 85);
    } else showreelFrame.mute();
    reelMuted = !reelMuted;
    $('reel-mute').innerHTML = iconSvg(reelMuted ? 'mute' : 'volume');
  });
  $('reel-fullscreen').addEventListener('click', () => {
    const wrap = $('hero-reel-card');
    if (document.fullscreenElement) document.exitFullscreen?.();
    else wrap.requestFullscreen?.();
  });
  setupShowreelPlayer();
}

function setupFilters() {
  $('project-filters').addEventListener('click', event => {
    const button = event.target.closest('[data-filter]');
    if (!button) return;
    if (button.dataset.href) {
      window.location.href = button.dataset.href;
      return;
    }
    currentFilter = button.dataset.filter;
    document.querySelectorAll('.filter-button').forEach(item => item.classList.toggle('active',item === button));
    renderProjects();
  });
}

async function setupViewer() {
  const retryButton = $('viewer-retry');
  if (retryButton && !retryButton.dataset.bound) {
    retryButton.dataset.bound = 'true';
    retryButton.addEventListener('click', () => {
      if (scene && selectedModel) {
        loadModel(selectedModel);
        return;
      }
      const url = new URL(window.location.href);
      url.searchParams.set('viewerRetry', String(Date.now()));
      window.location.replace(url.href);
    });
  }
  try {
    const [threeModule, gltfModule, orbitModule] = await Promise.all([
      import('three'),
      import('three/addons/loaders/GLTFLoader.js'),
      import('three/addons/controls/OrbitControls.js')
    ]);
    THREE = threeModule;
    GLTFLoader = gltfModule.GLTFLoader;
    OrbitControls = orbitModule.OrbitControls;

    const canvas = $('model-canvas');
    const viewport = $('model-viewport');
    if (!canvas || !viewport) throw new Error('Viewer elements are missing.');
    modelWipeDivider = viewport.querySelector('.viewer-wipe-divider');
    if (!modelWipeDivider) {
      modelWipeDivider = document.createElement('div');
      modelWipeDivider.className = 'viewer-wipe-divider';
      modelWipeDivider.setAttribute('aria-hidden','true');
      modelWipeDivider.hidden = true;
      viewport.append(modelWipeDivider);
    }
    renderer = new THREE.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,1.5));
    canvas.addEventListener('webglcontextlost',event => {
      event.preventDefault();
      $('viewer-status').textContent = '3D PREVIEW PAUSED';
      $('viewer-empty').style.display = 'flex';
      $('viewer-empty').querySelector('p').textContent = 'The graphics context was interrupted. Retry the 3D preview.';
      $('viewer-error-actions').hidden = false;
      if ($('viewer-retry')) $('viewer-retry').innerHTML = iconSvg('refresh') + ' RETRY 3D VIEWER';
    },false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(38,1,.01,1000);
    camera.position.set(3,2.1,3.6);
    controls = new OrbitControls(camera,canvas);
    controls.enableDamping = true;
    controls.dampingFactor = .065;
    controls.minDistance = .35;
    controls.maxDistance = 30;
    controls.target.set(0,0,0);
    scene.add(new THREE.HemisphereLight(0xf4e8d2,0x51483b,2.7));
    const key = new THREE.DirectionalLight(0xffedc8,3.8);
    key.position.set(4,7,5);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xffffff,1.65);
    fill.position.set(-5,2,-4);
    scene.add(fill);
    const grid = new THREE.GridHelper(12,24,0x8b7040,0x3d3425);
    grid.position.y = -1.35;
    grid.material.transparent = true;
    grid.material.opacity = .23;
    scene.add(grid);

    const resize = () => {
      const width = viewport.clientWidth;
      const height = viewport.clientHeight;
      if (!width || !height) return;
      renderer.setSize(width,height,false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderViewerFrame();
    };
    if ('ResizeObserver' in window) {
      viewerResizeObserver = new ResizeObserver(resize);
      viewerResizeObserver.observe(viewport);
    } else {
      viewerWindowResizeHandler = resize;
      window.addEventListener('resize',viewerWindowResizeHandler,{passive:true});
    }
    resize();

    let viewerFrame = 0;
    let viewerVisible = true;
    const renderViewer = () => {
      if (viewerIsSuspended || !renderer || !scene || !camera || !controls) {
        viewerFrame = 0;
        return;
      }
      if (!viewerVisible || document.hidden) { viewerFrame = 0; return; }
      controls.update();
      renderViewerFrame();
      viewerFrame = requestAnimationFrame(renderViewer);
    };
    viewerStopRender = () => {
      viewerVisible = false;
      if (viewerFrame) cancelAnimationFrame(viewerFrame);
      viewerFrame = 0;
    };
    viewerResizeObserver = null;
    if ('IntersectionObserver' in window) {
      viewerVisibilityObserver = new IntersectionObserver(entries => {
        viewerVisible = entries[0].isIntersecting;
        if (viewerVisible && !viewerFrame && !document.hidden) renderViewer();
        else if (!viewerVisible && viewerFrame) {
          cancelAnimationFrame(viewerFrame);
          viewerFrame = 0;
        }
      }, {threshold:0.01});
      viewerVisibilityObserver.observe(viewport);
    }
    viewerVisibilityHandler = () => {
      if (document.hidden && viewerFrame) { cancelAnimationFrame(viewerFrame); viewerFrame = 0; }
      else if (!document.hidden && viewerVisible && !viewerFrame && !viewerIsSuspended) renderViewer();
    };
    document.addEventListener('visibilitychange',viewerVisibilityHandler);
    if (!('IntersectionObserver' in window) || viewport.getBoundingClientRect().top < window.innerHeight) renderViewer();

    if (!$('solid-button').dataset.bound) {
      $('solid-button').dataset.bound = 'true';
      $('solid-button').addEventListener('click',() => setModelMode('solid'));
    }
    if (!$('wire-button').dataset.bound) {
      $('wire-button').dataset.bound = 'true';
      $('wire-button').addEventListener('click',() => setModelMode('wireframe'));
    }
    if (!$('reset-view').dataset.bound) {
      $('reset-view').dataset.bound = 'true';
      $('reset-view').addEventListener('click',resetCamera);
    }
    $('viewer-error-actions').hidden = true;
    $('viewer-empty').style.display = 'flex';
    $('viewer-empty').querySelector('p').textContent = 'Select a model to inspect it';
    $('viewer-status').textContent = 'VIEWER READY / SELECT A MODEL';
  } catch (error) {
    console.error('3D viewer initialization failed:',error);
    const status = $('viewer-status');
    const empty = $('viewer-empty');
    if (status) status.textContent = '3D VIEWER UNAVAILABLE';
    if (empty) {
      empty.style.display = 'flex';
      const message = empty.querySelector('p');
      if (message) message.textContent = /webgl|context|renderer/i.test(error?.message || '')
        ? '3D preview is not supported by this browser or device.'
        : 'The 3D preview could not start. Check your connection and try again.';
    }
    if ($('viewer-error-actions')) $('viewer-error-actions').hidden = false;
  }
}
function disposeModel(root) {
  if (!root) return;
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();
  root.traverse(object => {
    if (object.geometry) geometries.add(object.geometry);
    if (object.material) {
      const list = Array.isArray(object.material) ? object.material : [object.material];
      list.forEach(material => {
        if (!material || material === wireMaterial) return;
        materials.add(material);
        for (const value of Object.values(material)) {
          if (value && value.isTexture) textures.add(value);
        }
        if (material.uniforms) {
          for (const uniform of Object.values(material.uniforms)) {
            const value = uniform?.value;
            if (value?.isTexture) textures.add(value);
          }
        }
      });
    }
  });
  scene?.remove(root);
  geometries.forEach(geometry => geometry.dispose());
  materials.forEach(material => material.dispose());
  textures.forEach(texture => texture.dispose());
}
function applyModelMode(mode, meshes) {
  meshes.forEach(object => {
    const baseMaterials = Array.isArray(object.material) ? object.material : [object.material];
    const wireMaterials = Array.isArray(object.userData.wireOverlay.material)
      ? object.userData.wireOverlay.material
      : [object.userData.wireOverlay.material];
    baseMaterials.forEach((material,index) => {
      material.visible = mode === 'solid' && object.userData.solidBase[index].visible;
    });
    wireMaterials.forEach(material => {
      material.visible = mode === 'wireframe';
      material.opacity = 1;
    });
  });
}

function renderViewerFrame() {
  if (!renderer || !scene || !camera) return;
  const size = renderer.getSize(new THREE.Vector2());
  const width = Math.max(1,Math.floor(size.x));
  const height = Math.max(1,Math.floor(size.y));
  renderer.setViewport(0,0,width,height);

  if (!modelWipeState || !modelRoot) {
    renderer.setScissorTest(false);
    renderer.setScissor(0,0,width,height);
    renderer.render(scene,camera);
    return;
  }

  const progress = Math.max(0,Math.min(1,modelWipeState.progress));
  const split = Math.max(0,Math.min(width,Math.round(width*progress)));
  const rect = $('model-viewport')?.getBoundingClientRect();
  if (modelWipeDivider && rect) {
    modelWipeDivider.hidden = false;
    modelWipeDivider.style.left = (rect.width*progress) + 'px';
  }

  renderer.setScissorTest(true);
  if (split > 0) {
    applyModelMode(modelWipeState.toMode,modelWipeState.meshes);
    renderer.setScissor(0,0,split,height);
    renderer.render(scene,camera);
  }
  if (split < width) {
    applyModelMode(modelWipeState.fromMode,modelWipeState.meshes);
    renderer.setScissor(split,0,width-split,height);
    renderer.clearDepth();
    renderer.render(scene,camera);
  }

  // Restore full-canvas rendering after every split frame.
  renderer.setScissorTest(false);
  renderer.setScissor(0,0,width,height);
  renderer.setViewport(0,0,width,height);
}

function finishModelWipe(mode, meshes = modelWipeState?.meshes || []) {
  if (modelTransitionFrame) cancelAnimationFrame(modelTransitionFrame);
  modelTransitionFrame = 0;
  applyModelMode(mode,meshes);
  modelStableMode = mode;
  modelWipeState = null;
  if (modelWipeDivider) modelWipeDivider.hidden = true;
  if (renderer) {
    const size = renderer.getSize(new THREE.Vector2());
    renderer.setScissorTest(false);
    renderer.setViewport(0,0,size.x,size.y);
    renderer.setScissor(0,0,size.x,size.y);
    renderer.render(scene,camera);
  }
}

function setModelMode(mode, initialLoad = false) {
  if (mode !== 'solid' && mode !== 'wireframe') return;
  currentView = mode;
  $('solid-button').classList.toggle('active',mode === 'solid');
  $('wire-button').classList.toggle('active',mode === 'wireframe');
  if (!modelRoot) return;

  const meshes = [];
  modelRoot.traverse(object => {
    if (object.isMesh && object.userData.wireOverlay && !object.userData.isWireOverlay) meshes.push(object);
  });
  if (!meshes.length) return;

  // Settle an interrupted wipe before starting another so quick clicks cannot
  // leave stale frames or a half-applied material state behind.
  if (modelTransitionFrame || modelWipeState) {
    const previousTarget = modelWipeState?.toMode || modelStableMode || mode;
    finishModelWipe(previousTarget,meshes);
  }
  if (!initialLoad && modelStableMode === mode) {
    applyModelMode(mode,meshes);
    renderViewerFrame();
    return;
  }

  const fromMode = initialLoad
    ? (mode === 'solid' ? 'wireframe' : 'solid')
    : (modelStableMode || (mode === 'solid' ? 'wireframe' : 'solid'));
  applyModelMode(fromMode,meshes);
  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (reduceMotion || fromMode === mode) {
    finishModelWipe(mode,meshes);
    return;
  }

  const duration = 900;
  const start = performance.now();
  modelWipeState = {fromMode,toMode:mode,progress:0,meshes};
  if (modelWipeDivider) modelWipeDivider.hidden = false;

  const animate = now => {
    if (!modelWipeState) return;
    const linear = Math.max(0,Math.min(1,(now-start)/duration));
    const eased = linear < 0.5
      ? 4*linear*linear*linear
      : 1-Math.pow(-2*linear+2,3)/2;
    modelWipeState.progress = eased;
    renderViewerFrame();
    if (linear < 1) modelTransitionFrame = requestAnimationFrame(animate);
    else finishModelWipe(mode,meshes);
  };
  modelTransitionFrame = requestAnimationFrame(animate);
}

function resetCamera() {
  if (!cameraHome) return;
  camera.position.copy(cameraHome.position);
  controls.target.copy(cameraHome.target);
  controls.update();
}

function renderModelList() {
  const list = $('model-list');
  list.replaceChildren();
  const models = Array.isArray(portfolio.models) ? portfolio.models : [];
  $('model-count').textContent = String(models.length).padStart(2,'0');
  if (!models.length) {
    const empty = document.createElement('p');
    empty.className = 'model-empty';
    empty.textContent = 'No models added yet. New GLB models can be added through the content editor.';
    list.append(empty);
    return;
  }
  models.forEach((model,index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'model-item';
    const number = document.createElement('span');
    number.className = 'model-index';
    number.textContent = String(index + 1).padStart(2,'0');
    const text = document.createElement('span');
    const title = document.createElement('strong');
    title.textContent = escapeText(model.title);
    const desc = document.createElement('small');
    desc.textContent = escapeText(model.description || 'GLB MODEL');
    text.append(title,desc);
    button.append(number,text);
    button.addEventListener('click',() => {
      document.querySelectorAll('.model-item').forEach(item => item.classList.toggle('active',item === button));
      loadModel(model);
    });
    list.append(button);
  });
  if (models.length) list.querySelector('.model-item').click();
}

function loadModel(item) {
  const token = ++modelLoadToken;
  selectedModel = item;
  if (!scene || !GLTFLoader || !THREE) {
    $('viewer-status').textContent = '3D VIEWER UNAVAILABLE';
    $('viewer-empty').style.display = 'flex';
    $('viewer-empty').querySelector('p').textContent = 'The 3D viewer is unavailable. Try reloading it.';
    $('viewer-error-actions').hidden = false;
    return;
  }
  const base = new URL('./',document.baseURI);
  const url = safeUrl(new URL(item.src,base).href);
  if (!url) { $('viewer-status').textContent = 'MODEL PATH INVALID'; return; }
  $('viewer-title').textContent = escapeText(item.title).toUpperCase();
  $('viewer-status').textContent = 'LOADING / ' + escapeText(item.title).toUpperCase();
  $('viewer-empty').style.display = 'none';
  $('viewer-progress').hidden = false;
  $('viewer-progress-fill').style.width = '0%';
  $('viewer-progress-fill').classList.remove('is-indeterminate');
  $('viewer-error-actions').hidden = true;

  // Cancel any active wipe before replacing the model.
  if (modelTransitionFrame) cancelAnimationFrame(modelTransitionFrame);
  modelTransitionFrame = 0;
  modelWipeState = null;
  modelStableMode = null;
  if (modelWipeDivider) modelWipeDivider.hidden = true;
  if (renderer) renderer.setScissorTest(false);

  // Remove the previous model immediately; a late response from it is discarded below.
  disposeModel(modelRoot);
  modelRoot = null;
  cameraHome = null;
  const loader = new GLTFLoader();
  loader.load(url,gltf => {
    if (token !== modelLoadToken) { disposeModel(gltf.scene); return; }
    modelRoot = gltf.scene;
    scene.add(modelRoot);
    const bounds = new THREE.Box3().setFromObject(modelRoot);
    const size = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());
    const sphere = bounds.getBoundingSphere(new THREE.Sphere());
    const radius = Math.max(sphere.radius,0.001);
    const scale = 2.5 / (Math.max(size.x,size.y,size.z) || 1);
    modelRoot.scale.setScalar(scale);
    modelRoot.position.set(-center.x*scale,-center.y*scale,-center.z*scale);

    // Snapshot the original meshes before adding overlays. Traversing while
    // mutating the scene graph would visit each newly-added overlay and create
    // another overlay recursively until the call stack overflows.
    const originalMeshes = [];
    modelRoot.traverse(object => {
      if (object.isMesh && !object.userData.isWireOverlay) originalMeshes.push(object);
    });
    originalMeshes.forEach(object => {
      object.castShadow = true;
      object.receiveShadow = true;
      const original = Array.isArray(object.material) ? object.material : [object.material];
      object.userData.solidBase = original.map(material => ({
        opacity:material.opacity,transparent:material.transparent,depthWrite:material.depthWrite,visible:material.visible
      }));
      const wire = original.map(() => new THREE.MeshBasicMaterial({
        color:0xd4b16b,wireframe:true,transparent:true,opacity:0,depthWrite:false,
        polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
      }));
      const overlay = new THREE.Mesh(object.geometry,Array.isArray(object.material) ? wire : wire[0]);
      overlay.name = 'Wireframe Transition Overlay';
      overlay.userData.isWireOverlay = true;
      overlay.renderOrder = 2;
      object.add(overlay);
      object.userData.wireOverlay = overlay;
      object.userData.modeStart = 0;
    });

    const fitDistance = radius*scale / Math.sin(THREE.MathUtils.degToRad(camera.fov*0.5));
    const distance = Math.max(3.1,fitDistance*1.25);
    camera.position.set(distance*.9,distance*.62,distance);
    controls.target.set(0,0,0);
    controls.minDistance = Math.max(0.2,radius*scale*.35);
    controls.maxDistance = Math.max(20,radius*scale*12);
    controls.update();
    cameraHome = {position:camera.position.clone(),target:controls.target.clone()};
    setModelMode(currentView,true);
    $('viewer-progress').hidden = true;
    $('viewer-status').textContent = 'LOADED / ' + escapeText(item.title).toUpperCase();
    $('viewer-empty').style.display = 'none';
  },progress => {
    if (token !== modelLoadToken) return;
    if (progress.total > 0) {
      const percent = Math.min(100,Math.round(progress.loaded/progress.total*100));
      $('viewer-progress-fill').classList.remove('is-indeterminate');
      $('viewer-progress-fill').style.width = percent + '%';
      $('viewer-status').textContent = 'LOADING / ' + percent + '%';
    } else {
      $('viewer-progress-fill').classList.add('is-indeterminate');
      const mb = (progress.loaded/1048576).toFixed(1);
      $('viewer-status').textContent = 'LOADING / ' + mb + ' MB RECEIVED';
    }
  },error => {
    if (token !== modelLoadToken) return;
    console.error('Model load failed:',error);
    $('viewer-progress').hidden = true;
    $('viewer-status').textContent = 'MODEL COULD NOT LOAD';
    $('viewer-empty').style.display = 'flex';
    $('viewer-empty').querySelector('p').textContent = 'This model could not be loaded. Check your connection and try again.';
    $('viewer-error-actions').hidden = false;
    if ($('viewer-retry')) $('viewer-retry').innerHTML = iconSvg('refresh') + ' RETRY MODEL';
  });
}
function setupModal() {
  $('mobile-game-exit').addEventListener('click',() => closeMobileGame());
  $('mobile-game-retry').addEventListener('click',mountMobileGameFrame);
  $('modal-close').addEventListener('click',closeProject);
  $('project-modal').addEventListener('click',event => { if (event.target.matches('[data-close-modal]')) closeProject(); });
  window.addEventListener('keydown',event => { if (event.key === 'Escape') closeProject(); });
}

function setupContactCopy() {
  const button = $('contact-copy-email');
  const emailLink = $('contact-email');
  if (!button || !emailLink) return;
  let resetTimer = 0;
  button.addEventListener('click', async () => {
    try {
      const email = (emailLink.getAttribute('href') || '').replace(/^mailto:/i, '');
      if (!email) throw new Error('No email address is configured.');
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(email);
      } else {
        const temporary = document.createElement('textarea');
        temporary.value = email;
        temporary.setAttribute('readonly', '');
        temporary.style.position = 'fixed';
        temporary.style.opacity = '0';
        document.body.append(temporary);
        temporary.select();
        const copied = document.execCommand('copy');
        temporary.remove();
        if (!copied) throw new Error('Clipboard copy was not available.');
      }
      button.textContent = 'Copied';
      button.classList.add('is-copied');
      window.clearTimeout(resetTimer);
      resetTimer = window.setTimeout(() => {
        button.textContent = 'Copy';
        button.classList.remove('is-copied');
      }, 1800);
    } catch (error) {
      console.warn('Could not copy contact email:', error);
      button.textContent = 'Select email';
      window.clearTimeout(resetTimer);
      resetTimer = window.setTimeout(() => { button.textContent = 'Copy'; }, 1800);
    }
  });
}

function setupContactForm() {
  const form = $('contact-form');
  if (!form) return;
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const submit = form.querySelector('button[type="submit"]');
    const status = $('contact-form-status');
    const values = new FormData(form);
    const payload = {
      name: values.get('name'),
      email: values.get('email'),
      _replyto: values.get('email'),
      service: values.get('service'),
      budget: values.get('budget') || 'Not specified',
      message: values.get('message'),
      _subject: 'New Genius Realms project inquiry: ' + values.get('service'),
      _template: 'table',
      _honey: values.get('_honey') || ''
    };
    submit.disabled = true;
    submit.innerHTML = 'Sending…';
    status.textContent = 'Sending your inquiry securely…';
    try {
      const response = await fetch('https://formsubmit.co/ajax/geniusomojasola@gmail.com', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(payload)
      });
      const result = await response.json();
      if (!response.ok || result.success !== 'true' && result.success !== true) {
        throw new Error(result.message || 'The form service could not accept the message.');
      }
      form.reset();
      status.textContent = 'Message sent. Thanks for reaching out. I will get back to you soon.';
    } catch (error) {
      console.error('Contact form submission failed:', error);
      status.textContent = 'Could not send right now. Please email geniusomojasola@gmail.com or use WhatsApp below.';
    } finally {
      submit.disabled = false;
      submit.innerHTML = 'Send inquiry ' + iconSvg('up');
    }
  });
}

function setupMobileNav() {
  const toggle = $('menu-toggle');
  const nav = $('main-nav');
  toggle.addEventListener('click',() => {
    const open = nav.classList.toggle('open');
    toggle.setAttribute('aria-expanded',String(open));
  });
  nav.querySelectorAll('a').forEach(link => link.addEventListener('click',() => { nav.classList.remove('open'); toggle.setAttribute('aria-expanded','false'); }));
}


function setupScrollHeadsetVideo() {
  const video = $('hero-headset-video');
  const hero = video?.closest('.hero-panel');
  if (!video || !hero) return;

  // Keep the hero footage muted and inline so browsers allow autoplay.
  video.muted = true;
  video.defaultMuted = true;
  video.loop = true;
  video.autoplay = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.setAttribute('muted', '');
  video.setAttribute('autoplay', '');
  video.setAttribute('playsinline', '');
  video.setAttribute('webkit-playsinline', '');

  let inView = true;
  const attemptPlayback = () => {
    if (!inView || document.hidden) {
      video.pause();
      return;
    }
    const playback = video.play();
    if (playback?.catch) {
      playback.catch(error => {
        // Retry once media is ready; expose genuine media failures in the console.
        if (error?.name !== 'AbortError' && error?.name !== 'NotAllowedError') {
          console.warn('Hero background video could not start:', error);
        }
      });
    }
  };

  video.addEventListener('loadeddata', attemptPlayback);
  video.addEventListener('canplay', attemptPlayback);
  video.addEventListener('error', () => {
    console.error('Hero background video failed to load:', video.currentSrc || video.querySelector('source')?.src, video.error);
  });

  if ('IntersectionObserver' in window) {
    const visibility = new IntersectionObserver(entries => {
      inView = entries[0].isIntersecting;
      if (inView) attemptPlayback();
      else video.pause();
    }, {threshold: 0});
    visibility.observe(hero);
  } else {
    inView = true;
  }

  // Start immediately, then retry when the browser has decoded the first frame.
  attemptPlayback();
  if (video.readyState < 2) video.load();

  document.addEventListener('visibilitychange', () => {
    inView = hero.getBoundingClientRect().bottom > 0 &&
      hero.getBoundingClientRect().top < window.innerHeight;
    if (document.hidden) video.pause();
    else attemptPlayback();
  });
}

function setupHeroEffects() {
  const hero = document.querySelector('.hero-panel');
  const canvas = $('hero-particles');
  const visual = hero?.querySelector('.hero-visual');
  if (!hero || !canvas || !visual) return;

  const context = canvas.getContext('2d', {alpha:true});
  if (!context) return;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover:hover) and (pointer:fine)').matches;
  const particles = [];
  let width = 1, height = 1, dpr = 1, raf = 0, visible = false, pointerX = 0, pointerY = 0;
  let lastTime = 0;

  function resize() {
    const rect = hero.getBoundingClientRect();
    width = Math.max(1, rect.width);
    height = Math.max(1, rect.height);
    dpr = Math.min(window.devicePixelRatio || 1, 1.35);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    context.setTransform(dpr,0,0,dpr,0,0);
    const count = Math.max(12, Math.min(34, Math.round(width / (window.innerWidth < 700 ? 22 : 34))));
    particles.length = 0;
    for (let i=0;i<count;i++) particles.push({
      x:Math.random()*width,y:Math.random()*height,
      radius:.45+Math.random()*1.25,alpha:.12+Math.random()*.42,
      speed:.08+Math.random()*.2,drift:(Math.random()-.5)*.12,phase:Math.random()*Math.PI*2
    });
    draw(0);
  }

  function draw(time) {
    if (!context) return;
    context.clearRect(0,0,width,height);
    particles.forEach(p => {
      if (!reduceMotion && time) {
        p.y -= p.speed * Math.min(2,(time-lastTime)/16.67 || 1);
        p.x += p.drift;
        if (p.y < -4) { p.y = height+4; p.x = Math.random()*width; }
        if (p.x < -4) p.x = width+4;
        if (p.x > width+4) p.x = -4;
      }
      const pulse = reduceMotion ? 1 : .72 + .28*Math.sin(time*.001 + p.phase);
      context.beginPath();
      context.fillStyle = 'rgba(240,213,145,'+(p.alpha*pulse)+')';
      context.shadowBlur = p.radius > 1.1 ? 9 : 4;
      context.shadowColor = 'rgba(201,162,75,.5)';
      context.arc(p.x,p.y,p.radius,0,Math.PI*2);
      context.fill();
    });
    context.shadowBlur = 0;
    lastTime = time || lastTime;
  }

  function animate(time) {
    raf = 0;
    if (!visible || document.hidden || reduceMotion) return;
    draw(time);
    raf = requestAnimationFrame(animate);
  }
  function start() {
    if (visible && !document.hidden && !reduceMotion && !raf) raf = requestAnimationFrame(animate);
    else if (visible && reduceMotion) draw(0);
  }
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; }
  function onPointer(event) {
    if (!finePointer || reduceMotion) return;
    const rect = hero.getBoundingClientRect();
    pointerX = event.clientX - (rect.left + rect.width/2);
    pointerY = event.clientY - (rect.top + rect.height/2);
    hero.style.setProperty('--hero-pointer-x', pointerX.toFixed(1)+'px');
    hero.style.setProperty('--hero-pointer-y', pointerY.toFixed(1)+'px');
    hero.style.setProperty('--headset-x',(pointerX * -0.012).toFixed(2)+'px');
    hero.style.setProperty('--headset-y',(pointerY * -0.012).toFixed(2)+'px');
    hero.style.setProperty('--glow-x',(pointerX * 0.055).toFixed(2)+'px');
    hero.style.setProperty('--glow-y',(pointerY * 0.055).toFixed(2)+'px');
    document.documentElement.style.setProperty('--pointer-x',event.clientX+'px');
    document.documentElement.style.setProperty('--pointer-y',event.clientY+'px');
  }
  function resetPointer() {
    pointerX = pointerY = 0;
    hero.style.setProperty('--hero-pointer-x','0px');
    hero.style.setProperty('--hero-pointer-y','0px');
    hero.style.setProperty('--headset-x','0px');
    hero.style.setProperty('--headset-y','0px');
    hero.style.setProperty('--glow-x','0px');
    hero.style.setProperty('--glow-y','0px');
  }
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      visible = entries[0].isIntersecting;
      if (visible) start(); else stop();
    }, {threshold:0});
    observer.observe(hero);
  } else visible = true;
  hero.addEventListener('pointermove',onPointer,{passive:true});
  hero.addEventListener('pointerleave',resetPointer,{passive:true});
  window.addEventListener('resize',resize,{passive:true});
  document.addEventListener('visibilitychange',() => document.hidden ? stop() : start());
  resize();
  start();
}

function setupMotion() {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const targets = document.querySelectorAll('.reveal-section, .project-card, .model-workspace, .contact-inner');
  if (!reduceMotion && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, {threshold:0.12,rootMargin:'0px 0px -35px 0px'});
    targets.forEach((target,index) => {
      if (target.classList.contains('project-card')) target.style.setProperty('--reveal-delay', (index % 4) * 85 + 'ms');
      observer.observe(target);
    });
  } else targets.forEach(target => target.classList.add('is-visible'));
  if (!reduceMotion && window.matchMedia('(pointer:fine)').matches) {
    let queued = false;
    window.addEventListener('pointermove', event => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        document.documentElement.style.setProperty('--pointer-x', event.clientX + 'px');
        document.documentElement.style.setProperty('--pointer-y', event.clientY + 'px');
        queued = false;
      });
    }, {passive:true});
  }
}

async function boot() {
  try {
    const response = await fetch(DATA_PATH.href + '?v=' + Date.now(),{cache:'no-store'});
    if (!response.ok) throw new Error('Portfolio data unavailable');
    const remote = await response.json();
    portfolio = Object.assign({},fallbackData,remote);
  } catch (error) {
    console.warn('Using fallback portfolio data:',error);
  }
  applyProfile();
  setupShowreelControls();
  setupContactForm();
  setupContactCopy();
  renderProjects();

const mobilePortfolioQuery = window.matchMedia('(max-width: 700px)');
if (mobilePortfolioQuery.addEventListener) mobilePortfolioQuery.addEventListener('change', renderProjects);
else mobilePortfolioQuery.addListener(renderProjects);
  await setupViewer();
  renderModelList();
  setupFilters();
  setupModal();
  setupMobileNav();
  setupMotion();
  setupScrollHeadsetVideo();
  setupHeroEffects();
}

boot()
let activeProjectIndex = 0;

function updateProjectCarousel() {
  const track = $('project-grid');
  const previous = $('project-prev');
  const next = $('project-next');
  if (!track || !previous || !next) return;
  const cards = Array.from(track.querySelectorAll('.project-card'));
  previous.hidden = cards.length < 2;
  next.hidden = cards.length < 2;
  if (!cards.length) return;

  activeProjectIndex = ((activeProjectIndex % cards.length) + cards.length) % cards.length;

  const paint = () => {
    const total = cards.length;
    const width = track.clientWidth;
    cards.forEach((card, index) => {
      let offset = index - activeProjectIndex;
      if (offset > total / 2) offset -= total;
      if (offset < -total / 2) offset += total;
      const distance = Math.abs(offset);
      const direction = Math.sign(offset);
      const visible = distance <= 1;
      const x = offset === 0 ? 0 : direction * width * .34;
      const y = distance === 0 ? 0 : 18;
      const scale = distance === 0 ? 1 : .84;

      card.classList.toggle('is-active', offset === 0);
      card.style.transform = `translate3d(calc(-50% + ${x}px), ${y}px, 0) scale(${scale})`;
      card.style.zIndex = String(10 - distance);
      card.style.opacity = visible ? (distance === 0 ? '1' : '.82') : '0';
      card.style.filter = distance ? 'brightness(.55)' : 'none';
      card.style.pointerEvents = visible ? 'auto' : 'none';
      card.setAttribute('aria-hidden', offset === 0 ? 'false' : 'true');
      card.tabIndex = offset === 0 ? 0 : -1;
      const meta = card.querySelector('.project-meta');
      if (meta) meta.style.visibility = offset === 0 ? 'visible' : 'hidden';
      const gameUrl = card.querySelector('.project-image')?.dataset.gameUrl;
      const gameImage = card.querySelector('.project-image');
      const mobileGame = window.matchMedia('(max-width: 700px)').matches;
      let gameFrame = card.querySelector('.project-game-frame');
      if (gameUrl && mobileGame && gameFrame) gameFrame.remove();
      if (gameUrl && !mobileGame && offset === 0 && !gameFrame) {
        gameFrame = document.createElement('iframe');
        gameFrame.className = 'project-game-frame';
        gameFrame.src = gameUrl;
        gameFrame.title = 'Hovercraft Racing live preview';
        gameFrame.loading = 'lazy';
        gameFrame.tabIndex = 0;
        gameFrame.setAttribute('allow', 'autoplay; fullscreen; gamepad; xr-spatial-tracking');
        gameImage.append(gameFrame);
      } else if (gameUrl && (mobileGame || offset !== 0) && gameFrame) {
        gameFrame.remove();
      }
      const video = card.querySelector('video');
      if (video) {
        if (offset === 0) {
          if (video.ended) video.currentTime = 0;
          const playAttempt = video.play();
          if (playAttempt && typeof playAttempt.catch === 'function') playAttempt.catch(() => {});
        } else {
          video.pause();
          if (!video.paused) video.currentTime = 0;
        }
      }
    });
  };

  const move = direction => {
    activeProjectIndex = (activeProjectIndex + direction + cards.length) % cards.length;
    paint();
  };
  previous.onclick = () => move(-1);
  next.onclick = () => move(1);

  // Pointer-based swipe handling works across iOS Safari and Android Chrome.
  // Vertical page scrolling remains native; only deliberate horizontal drags move slides.
  let pointerStartX = 0;
  let pointerStartY = 0;
  let pointerId = null;
  let horizontalSwipe = false;
  let suppressCarouselClick = false;
  track.style.touchAction = 'pan-y';
  track.addEventListener('pointerdown',event => {
    if (event.pointerType !== 'touch' && event.pointerType !== 'pen') return;
    if (event.isPrimary === false) return;
    pointerId = event.pointerId;
    pointerStartX = event.clientX;
    pointerStartY = event.clientY;
    horizontalSwipe = false;
  },{passive:true});
  track.addEventListener('pointermove',event => {
    if (pointerId !== event.pointerId) return;
    const dx = event.clientX - pointerStartX;
    const dy = event.clientY - pointerStartY;
    if (!horizontalSwipe && Math.abs(dx) > 9 && Math.abs(dx) > Math.abs(dy) * 1.2) horizontalSwipe = true;
    if (horizontalSwipe && event.cancelable) event.preventDefault();
  },{passive:false});
  const finishSwipe = event => {
    if (pointerId !== event.pointerId) return;
    const dx = event.clientX - pointerStartX;
    const dy = event.clientY - pointerStartY;
    if (horizontalSwipe && Math.abs(dx) > 38 && Math.abs(dx) > Math.abs(dy) * 1.15) {
      suppressCarouselClick = true;
      move(dx < 0 ? 1 : -1);
      window.setTimeout(() => { suppressCarouselClick = false; },450);
    }
    pointerId = null;
    horizontalSwipe = false;
  };
  track.addEventListener('pointerup',finishSwipe,{passive:true});
  track.addEventListener('pointercancel',event => {
    if (pointerId === event.pointerId) { pointerId = null; horizontalSwipe = false; }
  },{passive:true});

  cards.forEach((card,index) => {
    const video = card.querySelector('video');
    if (video) video.addEventListener('ended', () => {
      if (index === activeProjectIndex) move(1);
    });
    const gameExpand = card.querySelector('.project-game-expand');
    if (gameExpand) gameExpand.addEventListener('click', event => {
      event.stopPropagation();
      const visibleProjects = getVisibleProjects();
      if (visibleProjects[index]) openProject(visibleProjects[index]);
    });
    card.onclick = event => {
      if (suppressCarouselClick || event.target.closest('.project-game-frame, .project-game-expand, .project-mobile-launch')) return;
      if (index !== activeProjectIndex) { activeProjectIndex = index; paint(); return; }
      const visibleProjects = getVisibleProjects();
      const selected = visibleProjects[index];
      if (selected && !selected.video) {
        if (selected.embedUrl && window.matchMedia('(max-width: 700px)').matches) return;
        openProject(selected);
      }
    };
  });

  paint();
  if (track._carouselResizeObserver) track._carouselResizeObserver.disconnect();
  track._carouselResizeObserver = new ResizeObserver(paint);
  track._carouselResizeObserver.observe(track);
}
;