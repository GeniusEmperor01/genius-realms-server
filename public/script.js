import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const DATA_PATH = new URL('./data/portfolio.json', window.location.href);
const fallbackData = {
  profile: {name:'Omojasola Solomon',email:'geniusomojasola@gmail.com',whatsapp:'2348119809701',youtube:'https://www.youtube.com/@geniusrealms',showreel:'https://youtu.be/N26Ws2EN-kw'},
  projects: [{id:'creative-showreel',title:'Creative Showreel',category:'video',description:'A selection of creative work across editing, motion and visual effects.',url:'https://youtu.be/N26Ws2EN-kw'}],
  models: [{id:'school-desk',title:'School Desk',description:'Interactive 3D model sample.',src:'3D%20Models/School%20Desk.glb'}]
};
let portfolio = fallbackData;
let currentFilter = 'all';
let modelRoot = null;
let scene, camera, renderer, controls, wireMaterial;
let currentView = 'solid';
let cameraHome = null;
let showreelFrame = null;
let showreelVideoId = 'N26Ws2EN-kw';
let showreelClock = null;
let reelDuration = 0;
let reelCurrentTime = 0;
let reelPlayerState = -1;
let reelMuted = false;

const $ = id => document.getElementById(id);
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

function renderProjects() {
  const grid = $('project-grid');
  grid.replaceChildren();
  const projects = Array.isArray(portfolio.projects) ? portfolio.projects : [];
  const shown = projects.filter(project => currentFilter === 'all' || project.category === currentFilter);
  $('count-all').textContent = String(projects.length).padStart(2,'0');
  $('project-empty').hidden = shown.length > 0;
  shown.forEach((project, index) => {
    const info = sourceInfo(project.url);
    const cover = safeUrl(project.thumbnail) || info.thumbnail;
    const card = document.createElement('article');
    card.className = 'project-card';
    card.tabIndex = 0;
    card.setAttribute('role','button');
    const image = document.createElement('div');
    image.className = 'project-image';
    const label = document.createElement('span');
    label.className = 'project-type';
    label.textContent = project.embedUrl ? 'PLAYABLE GAME' : projectLabel(project.category);
    image.append(label);
    if (cover) {
      const img = document.createElement('img');
      img.src = cover;
      img.alt = escapeText(project.title) + ' preview';
      img.loading = 'lazy';
      img.onerror = () => { img.remove(); image.append(makePlaceholder(project.title)); };
      image.append(img);
    } else image.append(makePlaceholder(project.title));
    const open = document.createElement('span');
    open.className = 'project-open';
    open.textContent = '↗';
    image.append(open);
    const meta = document.createElement('div');
    meta.className = 'project-meta';
    const text = document.createElement('div');
    const title = document.createElement('h3');
    title.textContent = escapeText(project.title);
    const description = document.createElement('p');
    description.textContent = escapeText(project.description || 'Selected creative work.');
    text.append(title,description);
    const number = document.createElement('span');
    number.className = 'project-number';
    number.textContent = String(index + 1).padStart(2,'0');
    meta.append(text,number);
    card.append(image,meta);
    card.addEventListener('click', () => openProject(project));
    card.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openProject(project); } });
    grid.append(card);
  });
}

function makePlaceholder(title) {
  const placeholder = document.createElement('div');
  placeholder.className = 'project-placeholder';
  const word = document.createElement('span');
  word.textContent = escapeText(title || 'Genius Realms');
  placeholder.append(word);
  return placeholder;
}

function openProject(project) {
  const info = sourceInfo(project.url);
  const playableUrl = safeUrl(project.embedUrl);
  $('modal-category').textContent = playableUrl ? 'PLAYABLE UNITY WEB GAME' : projectLabel(project.category);
  $('modal-title').textContent = escapeText(project.title);
  $('modal-description').textContent = escapeText(project.description || '');
  const media = $('modal-media');
  media.replaceChildren();
  if (playableUrl) {
    const frame = document.createElement('iframe');
    frame.src = playableUrl;
    frame.title = escapeText(project.title) + ' playable game';
    frame.allow = 'autoplay; fullscreen; gamepad; xr-spatial-tracking; clipboard-read; clipboard-write';
    frame.allowFullscreen = true;
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    media.append(frame);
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
    message.innerHTML = '<span class="viewer-empty-mark">↗</span><p>Open this project in a new tab</p>';
    media.append(message);
  }
  const source = $('modal-source');
  const url = safeUrl(project.url);
  source.href = url || '#';
  source.textContent = playableUrl ? 'OPEN GAME PAGE ↗' : 'OPEN ORIGINAL ↗';
  source.hidden = !url;
  if (info.kind === 'link' && url && !playableUrl) window.open(url,'_blank','noopener,noreferrer');
  $('project-modal').classList.add('open');
  $('project-modal').setAttribute('aria-hidden','false');
  document.body.style.overflow = 'hidden';
}

function closeProject() {
  $('project-modal').classList.remove('open');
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
  const frame = document.createElement('iframe');
  frame.title = 'Genius Realms creative showreel';
  frame.src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(showreelVideoId) + '?enablejsapi=1&controls=0&rel=0&modestbranding=1&playsinline=1&origin=' + encodeURIComponent(window.location.origin);
  frame.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
  frame.allowFullscreen = true;
  frame.referrerPolicy = 'strict-origin-when-cross-origin';
  frame.style.cssText = 'width:100%;height:100%;display:block;border:0;position:relative;z-index:2';
  host.replaceChildren(frame);
  showreelFrame = frame;
  frame.addEventListener('load', () => {
    sendReelCommand('addEventListener', ['onReady']);
    sendReelCommand('addEventListener', ['onStateChange']);
    sendReelCommand('addEventListener', ['onError']);
    sendReelCommand('addEventListener', ['onPlaybackQualityChange']);
    sendReelCommand('addEventListener', ['onPlaybackRateChange']);
    sendReelCommand('addEventListener', ['onApiChange']);
    sendReelCommand('setVolume', [Number($('reel-volume').value)]);
    sendReelCommand('getDuration');
    sendReelCommand('getCurrentTime');
  });
  window.addEventListener('message', handleReelMessage);
  if (showreelClock) clearInterval(showreelClock);
  showreelClock = setInterval(() => {
    if (!showreelFrame) return;
    sendReelCommand('getDuration');
    sendReelCommand('getCurrentTime');
    sendReelCommand('getPlayerState');
  }, 500);
}

function sendReelCommand(func, args = []) {
  if (!showreelFrame?.contentWindow) return;
  showreelFrame.contentWindow.postMessage(JSON.stringify({ event: 'command', func, args }), '*');
}

function handleReelMessage(event) {
  if (!showreelFrame || event.source !== showreelFrame.contentWindow) return;
  let data = event.data;
  if (typeof data === 'string') { try { data = JSON.parse(data); } catch { return; } }
  if (!data || typeof data !== 'object') return;
  if (data.event === 'onReady') {
    sendReelCommand('setVolume', [Number($('reel-volume').value)]);
    sendReelCommand('getDuration');
  }
  if (data.event === 'onStateChange') updateReelState(Number(data.info));
  if (data.event === 'onError') {
    console.error('Showreel player error:', data.info);
    $('reel-current-time').textContent = 'VIDEO ERROR';
  }
  if (data.event === 'infoDelivery' && data.info) {
    const info = data.info;
    if (Number.isFinite(info.duration) && info.duration > 0) reelDuration = info.duration;
    if (Number.isFinite(info.currentTime)) reelCurrentTime = info.currentTime;
    if (Number.isFinite(info.playerState)) updateReelState(info.playerState);
    if (typeof info.muted === 'boolean') reelMuted = info.muted;
    $('reel-current-time').textContent = formatPlayerTime(reelCurrentTime);
    $('reel-duration').textContent = formatPlayerTime(reelDuration);
    if (!$('reel-progress').matches(':active') && reelDuration) $('reel-progress').value = Math.round(reelCurrentTime / reelDuration * 1000);
    $('reel-mute').textContent = reelMuted ? '×' : '♫';
  }
}

function updateReelState(state) {
  reelPlayerState = state;
  const playing = state === 1;
  $('reel-play').innerHTML = playing ? '<span aria-hidden="true">Ⅱ</span>' : '<span aria-hidden="true">▶</span>';
  $('reel-play').setAttribute('aria-label', playing ? 'Pause video' : 'Play video');
}

function formatPlayerTime(seconds) {
  const value = Math.max(0, Math.floor(Number(seconds) || 0));
  return Math.floor(value / 60) + ':' + String(value % 60).padStart(2,'0');
}

function loadYouTubeApi() {
  if (window.YT && window.YT.Player) { setupShowreelPlayer(); return; }
  const previous = window.onYouTubeIframeAPIReady;
  window.onYouTubeIframeAPIReady = () => {
    if (typeof previous === 'function') previous();
    setupShowreelPlayer();
  };
  if (!document.querySelector('script[data-youtube-iframe-api]')) {
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    script.dataset.youtubeIframeApi = 'true';
    document.head.append(script);
  }
}

function setupShowreelControls() {
  $('reel-play').addEventListener('click', () => {
    if (!showreelFrame) return;
    if (reelPlayerState === 1) sendReelCommand('pauseVideo');
    else sendReelCommand('playVideo');
  });
  $('reel-progress').addEventListener('input', event => {
    const time = Number(event.target.value) / 1000 * reelDuration;
    $('reel-current-time').textContent = formatPlayerTime(time);
  });
  $('reel-progress').addEventListener('change', event => {
    if (reelDuration) sendReelCommand('seekTo', [Number(event.target.value) / 1000 * reelDuration, true]);
  });
  $('reel-volume').addEventListener('input', event => {
    const volume = Number(event.target.value);
    sendReelCommand('setVolume', [volume]);
    if (volume > 0) sendReelCommand('unMute');
    else sendReelCommand('mute');
    $('reel-mute').textContent = volume > 0 ? '♫' : '×';
  });
  $('reel-mute').addEventListener('click', () => {
    if (reelMuted) sendReelCommand('unMute');
    else sendReelCommand('mute');
    reelMuted = !reelMuted;
    $('reel-mute').textContent = reelMuted ? '×' : '♫';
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
    currentFilter = button.dataset.filter;
    document.querySelectorAll('.filter-button').forEach(item => item.classList.toggle('active',item === button));
    renderProjects();
  });
}

function setupViewer() {
  const canvas = $('model-canvas');
  const viewport = $('model-viewport');
  renderer = new THREE.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,2));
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
  scene.add(new THREE.HemisphereLight(0xd9c8a5,0x24201a,2.1));
  const key = new THREE.DirectionalLight(0xffe4b0,3.0);
  key.position.set(4,7,5);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xffffff,1.1);
  fill.position.set(-5,2,-4);
  scene.add(fill);
  const grid = new THREE.GridHelper(12,24,0x8b7040,0x3d3425);
  grid.position.y = -1.35;
  grid.material.transparent = true;
  grid.material.opacity = .23;
  scene.add(grid);
  wireMaterial = new THREE.MeshBasicMaterial({color:0xd4b16b,wireframe:true,transparent:true,opacity:.95});
  const resize = () => {
    const width = viewport.clientWidth;
    const height = viewport.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width,height,false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(viewport);
  resize();
  const animate = () => { requestAnimationFrame(animate); controls.update(); renderer.render(scene,camera); };
  animate();
  $('solid-button').addEventListener('click',() => setModelMode('solid'));
  $('wire-button').addEventListener('click',() => setModelMode('wireframe'));
  $('reset-view').addEventListener('click',resetCamera);
}

function disposeModel(root) {
  if (!root) return;
  root.traverse(object => {
    if (object.geometry) object.geometry.dispose();
    if (object.material) {
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      materials.forEach(material => { if (material !== wireMaterial) material.dispose(); });
    }
  });
  scene.remove(root);
}

function setModelMode(mode) {
  currentView = mode;
  if (modelRoot) {
    modelRoot.traverse(object => {
      if (!object.isMesh) return;
      if (!object.userData.originalMaterial) object.userData.originalMaterial = object.material;
      object.material = mode === 'wireframe' ? wireMaterial : object.userData.originalMaterial;
    });
  }
  $('solid-button').classList.toggle('active',mode === 'solid');
  $('wire-button').classList.toggle('active',mode === 'wireframe');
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
  if (!scene) return;
  const url = safeUrl(new URL(item.src,window.location.href).href);
  if (!url) { $('viewer-status').textContent = 'ERROR / INVALID MODEL URL'; return; }
  $('viewer-title').textContent = escapeText(item.title).toUpperCase();
  $('viewer-status').textContent = 'LOADING / ' + escapeText(item.title).toUpperCase();
  $('viewer-empty').style.display = 'none';
  const loader = new GLTFLoader();
  loader.load(url,gltf => {
    disposeModel(modelRoot);
    modelRoot = gltf.scene;
    scene.add(modelRoot);
    const bounds = new THREE.Box3().setFromObject(modelRoot);
    const size = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());
    const longest = Math.max(size.x,size.y,size.z) || 1;
    const scale = 2.5 / longest;
    modelRoot.scale.setScalar(scale);
    modelRoot.position.set(-center.x*scale,-center.y*scale,-center.z*scale);
    modelRoot.traverse(object => { if (object.isMesh) { object.castShadow = true; object.receiveShadow = true; object.userData.originalMaterial = object.material; } });
    const distance = Math.max(3.5,longest * scale * 2.7);
    camera.position.set(distance*.9,distance*.62,distance);
    controls.target.set(0,0,0);
    controls.update();
    cameraHome = {position:camera.position.clone(),target:controls.target.clone()};
    setModelMode(currentView);
    $('viewer-status').textContent = 'LOADED / ' + escapeText(item.title).toUpperCase();
  },progress => {
    if (progress.total) $('viewer-status').textContent = 'LOADING / ' + Math.round(progress.loaded/progress.total*100) + '%';
  },error => {
    console.error('Model load failed:',error);
    $('viewer-status').textContent = 'ERROR / COULD NOT LOAD MODEL';
    $('viewer-empty').style.display = 'flex';
  });
}

function setupModal() {
  $('modal-close').addEventListener('click',closeProject);
  $('project-modal').addEventListener('click',event => { if (event.target.matches('[data-close-modal]')) closeProject(); });
  window.addEventListener('keydown',event => { if (event.key === 'Escape') closeProject(); });
}

function setupContactForm() {
  const form = $('contact-form');
  if (!form) return;
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const values = new FormData(form);
    const recipient = 'geniusomojasola@gmail.com';
    const subject = 'Project inquiry: ' + values.get('service');
    const body = [
      'Hello Genius Realms,',
      '',
      'I would like to discuss a project.',
      '',
      'Name: ' + values.get('name'),
      'Email: ' + values.get('email'),
      'Service: ' + values.get('service'),
      'Budget: ' + values.get('budget'),
      '',
      'Project details:',
      values.get('message')
    ].join('\\n');
    $('contact-form-status').textContent = 'Opening your email app with the inquiry prepared…';
    window.location.href = 'mailto:' + recipient + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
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
  renderProjects();
  setupViewer();
  renderModelList();
  setupFilters();
  setupModal();
  setupMobileNav();
  setupMotion();
}

boot();