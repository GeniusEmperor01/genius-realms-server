import * as THREE from 'three';

(() => {
  const canvas = document.getElementById('hero-terrain-canvas');
  const hero = canvas?.closest('.hero-panel');
  if (!canvas || !hero) return;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mobile = window.matchMedia('(max-width: 700px)').matches;
  const timeline = document.createElement('div');
  timeline.className = 'scroll-timeline';
  timeline.setAttribute('aria-hidden', 'true');
  timeline.innerHTML = '<span class="scroll-timeline-fill"></span><span class="scroll-timeline-playhead"></span>';
  document.body.append(timeline);
  const fill = timeline.querySelector('.scroll-timeline-fill');
  const playhead = timeline.querySelector('.scroll-timeline-playhead');

  let renderer, scene, camera, terrain, material, geometry, raf = 0;
  let active = false, inView = true, gameOpen = false, disposed = false;
  let width = 0, height = 0, scroll = 0, pointerX = 0, pointerY = 0;
  const clock = new THREE.Clock();
  const uniforms = {
    uTime: {value: 0},
    uPointer: {value: new THREE.Vector2(0,0)},
    uScroll: {value: 0},
    uFade: {value: 1}
  };

  const vertexShader = `
    uniform float uTime;
    uniform vec2 uPointer;
    uniform float uScroll;
    varying float vDepth;
    varying vec2 vUv;
    void main() {
      vUv = uv;
      vec3 p = position;
      float drift = sin(p.x * 0.16 + uTime * 0.22) * 0.34
                  + cos(p.y * 0.13 - uTime * 0.17) * 0.28
                  + sin((p.x + p.y) * 0.09 + uTime * 0.12) * 0.22;
      float mouseLift = exp(-length(p.xy - uPointer * 28.0) * 0.075) * 0.7;
      p.z += drift + mouseLift + sin(uScroll * 2.8 + p.x * 0.06) * 0.12;
      vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
      vDepth = clamp((-mvPosition.z - 2.0) / 48.0, 0.0, 1.0);
      gl_Position = projectionMatrix * mvPosition;
    }`;
  const fragmentShader = `
    uniform float uTime;
    uniform float uFade;
    varying float vDepth;
    varying vec2 vUv;
    void main() {
      float edge = smoothstep(0.0, 0.18, vUv.y) * (1.0 - smoothstep(0.72, 1.0, vUv.y));
      float distanceFade = smoothstep(0.0, 0.95, vDepth);
      float pulse = 0.82 + 0.18 * sin(uTime * 0.45 + vUv.x * 5.0);
      float alpha = (0.13 + 0.32 * distanceFade) * edge * pulse * uFade;
      gl_FragColor = vec4(0.79, 0.62, 0.29, alpha);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;

  function createScene() {
    if (disposed || renderer) return;
    try {
      renderer = new THREE.WebGLRenderer({canvas, alpha:true, antialias:!mobile, powerPreference:'low-power'});
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setClearColor(0x000000, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(47, 1, 0.1, 180);
      camera.position.set(0, 11, 25);
      camera.lookAt(0, 0, -11);
      geometry = new THREE.PlaneGeometry(88, 88, mobile ? 48 : 88, mobile ? 48 : 88);
      material = new THREE.ShaderMaterial({
        uniforms, vertexShader, fragmentShader, transparent:true, wireframe:true,
        depthWrite:false, side:THREE.DoubleSide
      });
      terrain = new THREE.Mesh(geometry, material);
      terrain.rotation.x = -Math.PI / 2;
      terrain.position.set(0, -1.7, -15);
      scene.add(terrain);
      resize();
    } catch (error) {
      console.warn('Gold terrain could not initialize; keeping the static hero fallback.', error);
      disposeScene();
    }
  }

  function resize() {
    if (!renderer || disposed) return;
    const rect = hero.getBoundingClientRect();
    width = Math.max(1, rect.width);
    height = Math.max(1, rect.height);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  function draw() {
    raf = 0;
    if (!active || disposed || !renderer) return;
    uniforms.uTime.value = reduceMotion ? 0 : clock.getElapsedTime();
    uniforms.uPointer.value.set(pointerX, pointerY);
    uniforms.uScroll.value = scroll;
    camera.position.x += ((pointerX * (mobile ? 1.1 : 2.6)) - camera.position.x) * 0.025;
    camera.position.y += ((11 + pointerY * 0.8) - camera.position.y) * 0.025;
    camera.position.z = 25 - scroll * 3;
    camera.lookAt(0, 0, -11 - scroll * 8);
    renderer.render(scene, camera);
    if (!reduceMotion) raf = requestAnimationFrame(draw);
  }

  function start() {
    if (disposed || active || !inView || document.hidden || gameOpen) return;
    createScene();
    if (!renderer) return;
    active = true;
    if (!reduceMotion) raf = requestAnimationFrame(draw);
    else { renderer.render(scene, camera); active = true; }
  }

  function pause() {
    active = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  function disposeScene() {
    pause();
    if (terrain) scene?.remove(terrain);
    geometry?.dispose();
    material?.dispose();
    renderer?.renderLists?.dispose?.();
    renderer?.dispose();
    renderer?.forceContextLoss?.();
    renderer = scene = camera = terrain = geometry = material = null;
  }

  function setGameState() {
    const overlay = document.getElementById('mobile-game-overlay');
    const modal = document.getElementById('project-modal');
    const gameModal = modal?.classList.contains('game-open') && modal.classList.contains('open');
    gameOpen = Boolean((overlay && !overlay.hidden) || gameModal);
    if (gameOpen) {
      if (mobile) disposeScene();
      else pause();
    } else if (inView && !document.hidden) {
      if (!renderer) createScene();
      start();
    }
  }

  function updateScroll() {
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const progress = Math.min(1, Math.max(0, window.scrollY / max));
    fill.style.transform = 'scaleY(' + progress + ')';
    playhead.style.top = (progress * 100) + '%';
    const heroRect = hero.getBoundingClientRect();
    scroll = Math.min(1, Math.max(0, -heroRect.top / Math.max(1, heroRect.height)));
  }

  window.addEventListener('scroll', updateScroll, {passive:true});
  window.addEventListener('resize', resize, {passive:true});
  window.addEventListener('pointermove', event => {
    if (mobile || reduceMotion) return;
    pointerX = (event.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
    pointerY = (event.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
  }, {passive:true});
  window.addEventListener('genius:game-start', () => { gameOpen = true; if (mobile) disposeScene(); else pause(); });
  window.addEventListener('genius:game-end', () => { gameOpen = false; setGameState(); });
  document.addEventListener('visibilitychange', () => document.hidden ? pause() : setGameState());
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      inView = entries[0].isIntersecting;
      if (inView) setGameState();
      else pause();
    }, {threshold:0});
    observer.observe(hero);
  }
  const gameObserver = new MutationObserver(setGameState);
  ['mobile-game-overlay','project-modal'].forEach(id => {
    const node = document.getElementById(id);
    if (node) gameObserver.observe(node, {attributes:true, attributeFilter:['hidden','class']});
  });
  updateScroll();
  start();
})();
