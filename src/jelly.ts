import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { Mesh, WebGLRenderer } from 'three';

// A single WebGL scene draws every mascot. It follows the DOM slots, so all
// sections share one renderer and one set of materials instead of many canvases.
export function createJellyWorld(reduceMotion: boolean) {
  if (reduceMotion) return;
  const layer = document.querySelector<HTMLElement>('.jelly-layer');
  if (!layer) return;

  let renderer: WebGLRenderer;
  try {
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    layer.append(canvas);
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: window.devicePixelRatio <= 1.5, powerPreference: 'high-performance' });
  } catch (error) {
    console.warn('The 3D jelly scene could not start in this browser.', error);
    return;
  }

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 2200);
  camera.position.z = 1100;
  const hemisphere = new THREE.HemisphereLight(0xfff5ff, 0x483267, 2.4);
  scene.add(hemisphere);
  const key = new THREE.DirectionalLight(0xffffff, 3.8);
  key.position.set(-window.innerWidth * 0.35, window.innerHeight * 0.48, 480);
  scene.add(key);
  const pink = new THREE.PointLight(0xffc8e8, 160, 950, 2);
  pink.position.set(window.innerWidth * 0.32, window.innerHeight * 0.26, 300);
  scene.add(pink);
  const lavender = new THREE.PointLight(0xc6a3ff, 110, 900, 2);
  lavender.position.set(-window.innerWidth * 0.34, -window.innerHeight * 0.27, 240);
  scene.add(lavender);

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.045).texture;

  const blobGeometry = new THREE.SphereGeometry(1, 40, 32);
  const eyeGeometry = new THREE.SphereGeometry(1, 18, 14);
  const glintGeometry = new THREE.SphereGeometry(1, 12, 10);
  const eyeMaterial = new THREE.MeshPhysicalMaterial({ color: 0x24162f, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08 });
  const glintMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const mouthMaterial = new THREE.MeshPhysicalMaterial({ color: 0x44264c, roughness: 0.3 });
  const slots = [...document.querySelectorAll<HTMLElement>('[data-jelly]')];
  const characters = slots.map((element, index) => {
    const group = new THREE.Group();
    const color = new THREE.Color(element.dataset.color || '#a56bf0');
    const uniforms = {
      uTime: { value: Math.random() * 8 },
      uSquash: { value: 0 },
      uHover: { value: 0 },
    };
    const bodyMaterial = new THREE.MeshPhysicalMaterial({
      color,
      roughness: 0.16,
      metalness: 0.01,
      clearcoat: 1,
      clearcoatRoughness: 0.075,
      transmission: 0.1,
      thickness: 0.8,
      ior: 1.28,
      transparent: true,
      opacity: 0.95,
      side: THREE.FrontSide,
    });
    bodyMaterial.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = uniforms.uTime;
      shader.uniforms.uSquash = uniforms.uSquash;
      shader.uniforms.uHover = uniforms.uHover;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;\nuniform float uSquash;\nuniform float uHover;')
        .replace('#include <begin_vertex>', `
          #include <begin_vertex>
          float waveA = sin(position.y * 3.4 + uTime * 1.25) * cos(position.x * 3.0 - uTime * 0.82);
          float waveB = sin(position.x * 4.1 + position.y * 2.5 + uTime * 0.68);
          transformed += normal * (0.021 * waveA + 0.013 * waveB + 0.024 * uHover * waveA);
          float press = clamp(uSquash, 0.0, 1.0);
          transformed.y *= 1.0 - 0.22 * press;
          transformed.x *= 1.0 + 0.15 * press;
        `);
    };
    bodyMaterial.customProgramCacheKey = () => 'jaiverse-jelly-v1';
    const body = new THREE.Mesh(blobGeometry, bodyMaterial);
    body.castShadow = true;
    group.add(body);

    const pupils: Mesh[] = [];
    [-1, 1].forEach((direction) => {
      const eye = new THREE.Mesh(eyeGeometry, eyeMaterial);
      eye.scale.set(0.12, 0.155, 0.07);
      eye.position.set(direction * 0.255, 0.09, 0.93);
      group.add(eye);
      const glint = new THREE.Mesh(glintGeometry, glintMaterial);
      glint.scale.set(0.035, 0.043, 0.026);
      glint.position.set(direction * 0.255 - 0.028, 0.145, 0.997);
      group.add(glint);
      const lowGlint = new THREE.Mesh(glintGeometry, glintMaterial);
      lowGlint.scale.set(0.013, 0.015, 0.012);
      lowGlint.position.set(direction * 0.255 + 0.033, 0.045, 1.002);
      group.add(lowGlint);
      pupils.push(eye, glint, lowGlint);
    });
    const smileCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.105, -0.145, 0.971),
      new THREE.Vector3(0, -0.19, 0.995),
      new THREE.Vector3(0.105, -0.145, 0.971),
    ]);
    const smile = new THREE.Mesh(new THREE.TubeGeometry(smileCurve, 12, 0.013, 5, false), mouthMaterial);
    group.add(smile);
    scene.add(group);

    return {
      element,
      group,
      uniforms,
      pupils,
      index,
      phase: Math.random() * Math.PI * 2,
      radius: 40,
      hover: 0,
      hoverTarget: 0,
      squash: 0,
      squashTarget: 0,
      visible: false,
    };
  });

  let width = 0;
  let height = 0;
  let lastFrame = 0;
  let raf = 0;
  let pointerX = -1000;
  let pointerY = -1000;
  const isMobile = () => window.innerWidth < 760;

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    const aspect = width / height;
    camera.left = -width / 2;
    camera.right = width / 2;
    camera.top = height / 2;
    camera.bottom = -height / 2;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile() ? 1.15 : 1.55));
    renderer.setSize(width, height, false);
    key.position.set(-width * 0.35, height * 0.48, 480);
    pink.position.set(width * 0.32, height * 0.26, 300);
    lavender.position.set(-width * 0.34, -height * 0.27, 240);
    void aspect;
  }

  function updateSlots(time: number) {
    characters.forEach((character) => {
      const rect = character.element.getBoundingClientRect();
      const shown = rect.width > 0 && rect.height > 0 && rect.bottom > -80 && rect.top < height + 80 && rect.right > -80 && rect.left < width + 80;
      character.visible = shown;
      character.group.visible = shown;
      if (!shown) return;
      const mobileScale = isMobile() ? 0.92 : 1;
      const targetRadius = Math.max(17, Math.min(rect.width, rect.height) * 0.4 * mobileScale);
      character.radius += (targetRadius - character.radius) * 0.18;
      const float = reduceMotion ? 0 : Math.sin(time * 1.05 + character.phase) * (character.element.dataset.size === 'hero' ? 7 : 4);
      character.group.position.set(rect.left + rect.width / 2 - width / 2, height / 2 - rect.top - rect.height / 2 + float, character.element.dataset.size === 'hero' ? 12 : 0);
      const press = character.squash;
      character.group.scale.set(character.radius * (1 + press * 0.035), character.radius * (1 - press * 0.055), character.radius * (1 - press * 0.02));
      character.group.rotation.z = Math.sin(time * 0.55 + character.phase) * 0.045;

      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const distance = Math.hypot(pointerX - centerX, pointerY - centerY);
      character.hoverTarget = distance < Math.max(rect.width, rect.height) * 0.7 ? 1 : 0;
      character.hover += (character.hoverTarget - character.hover) * 0.11;
      character.squash += (character.squashTarget - character.squash) * 0.2;
      character.squashTarget *= 0.9;
      character.uniforms.uTime.value = time + character.phase;
      character.uniforms.uHover.value = character.hover;
      character.uniforms.uSquash.value = character.squash;

      const lookX = Math.max(-0.04, Math.min(0.04, ((pointerX - centerX) / Math.max(1, rect.width)) * 0.09));
      const lookY = Math.max(-0.035, Math.min(0.035, ((centerY - pointerY) / Math.max(1, rect.height)) * 0.08));
      for (let i = 0; i < character.pupils.length; i += 3) {
        const side = i === 0 ? -1 : 1;
        character.pupils[i].position.x = side * 0.255 + lookX;
        character.pupils[i + 1].position.x = side * 0.255 - 0.028 + lookX;
        character.pupils[i + 2].position.x = side * 0.255 + 0.033 + lookX;
        character.pupils[i].position.y = 0.09 + lookY;
        character.pupils[i + 1].position.y = 0.145 + lookY;
        character.pupils[i + 2].position.y = 0.045 + lookY;
      }
    });
  }

  function animate(now: number) {
    raf = window.requestAnimationFrame(animate);
    if (document.hidden) return;
    const frameInterval = isMobile() ? 1000 / 30 : 1000 / 60;
    if (now - lastFrame < frameInterval) return;
    lastFrame = now;
    const time = now / 1000;
    updateSlots(time);
    if (characters.some((character) => character.visible)) renderer.render(scene, camera);
  }

  function onPointerMove(event: PointerEvent) {
    pointerX = event.clientX;
    pointerY = event.clientY;
  }
  function onPointerLeave() { pointerX = -1000; pointerY = -1000; }
  function onPress(event: PointerEvent) {
    const target = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-jelly]') : null;
    if (!target) return;
    const character = characters.find((item) => item.element === target);
    if (character) character.squashTarget = 1;
  }

  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerdown', onPress, { passive: true });
  document.documentElement.addEventListener('pointerleave', onPointerLeave, { passive: true });
  resize();
  raf = window.requestAnimationFrame(animate);

  window.addEventListener('pagehide', () => {
    window.cancelAnimationFrame(raf);
    renderer.dispose();
    pmrem.dispose();
    scene.environment?.dispose();
  }, { once: true });
}

