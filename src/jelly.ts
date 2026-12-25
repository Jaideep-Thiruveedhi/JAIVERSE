import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { WebGLRenderer } from 'three';

type GuideStop = {
  id: string;
  key?: string;
  text: string;
  link: string;
  linkText: string;
};

const stops: Record<string, GuideStop> = {
  home: { id: 'home', text: 'Hey! Welcome to JΛIVERSE. I\'m BUBB — scroll on and I\'ll walk you through what Jaideep is building, learning and exploring.', link: '#about', linkText: 'Meet Jaideep ↘' },
  about: { id: 'about', text: "This is Jaideep — a student developer who turns good questions into things people can try. He studies at Scaler School of Technology alongside the IIT Madras BS in Data Science, learning by building.", link: '#explore', linkText: "See what he's exploring ↘" },
  explore: { id: 'explore', text: "Curious by nature: product building, AI, engineering, entrepreneurship and creative thinking. Swipe through the cards — each is a direction, not a label.", link: '#many-hats', linkText: 'See how they connect ↘' },
  'many-hats': { id: 'many-hats', text: 'One builder, many hats. AI, product, engineering and venture orbit the same curiosity — press the button to bring them together.', link: '#projects', linkText: 'Visit the workshop ↘' },
  projects: { id: 'projects', text: "Welcome to the workshop — seven projects, one at a time. Keep scrolling and I'll introduce each project as it arrives.", link: '#journey', linkText: 'Follow the journey ↘' },
  journey: { id: 'journey', text: 'Every next step starts with this one. Study, build, learn, repeat — here are a few honest mile markers so far.', link: '#faq', linkText: 'A little more context ↘' },
  faq: { id: 'faq', text: 'Curious about something? A few fair questions about Jaideep and what he builds — ask away.', link: '#contact', linkText: 'Say hello ↘' },
  contact: { id: 'contact', text: 'Have an idea bubbling up? A question, a wild idea, a good conversation — this is where the next thing starts.', link: 'https://www.linkedin.com/in/jaideep-thiruveedhi-31a0232b1/', linkText: 'Connect on LinkedIn ↗' },
};

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

// ---------------------------------------------------------------------------
// BUBB geometry: one central ellipsoid body blended with six lobe fields
// using a polynomial smooth-min, sampled on a grid and triangulated with
// the same marching-cubes extraction the previous character used.
// ---------------------------------------------------------------------------

type EllipsoidField = { center: number[]; radii: number[] };

const CORE: EllipsoidField = { center: [0.025, 0.0, 1.075], radii: [0.88, 0.64, 0.97] };

const LOBE_FIELDS: Array<{ center: number[]; radii: number[]; blend: number }> = [
  { center: [-0.72, 0.045, 1.45], radii: [0.4, 0.42, 0.38], blend: 0.22 },
  { center: [0.76, 0.025, 1.42], radii: [0.42, 0.43, 0.4], blend: 0.22 },
  { center: [-0.85, -0.025, 1.05], radii: [0.32, 0.4, 0.34], blend: 0.2 },
  { center: [0.86, 0.05, 1.02], radii: [0.32, 0.39, 0.33], blend: 0.2 },
  { center: [-0.62, -0.16, 0.52], radii: [0.36, 0.4, 0.38], blend: 0.2 },
  { center: [0.63, 0.035, 0.6], radii: [0.34, 0.38, 0.34], blend: 0.2 },
];

function sdfEllipsoid(x: number, y: number, z: number, center: number[], radii: number[]) {
  const [cx, cy, cz] = center;
  const [rx, ry, rz] = radii;
  const dx = x - cx;
  const dy = y - cy;
  const dz = z - cz;
  const qx = dx / rx;
  const qy = dy / ry;
  const qz = dz / rz;
  const k0 = Math.hypot(qx, qy, qz);
  const k1 = Math.hypot(dx / (rx * rx), dy / (ry * ry), dz / (rz * rz));
  return k1 > 1e-6 ? (k0 * (k0 - 1)) / k1 : -Math.min(rx, ry, rz);
}

function smoothMin(a: number, b: number, radius: number) {
  const h = Math.max(0, Math.min(1, 0.5 + 0.5 * (b - a) / radius));
  return b * (1 - h) + a * h - radius * h * (1 - h);
}

function bubbFieldValue(x: number, y: number, z: number) {
  let d = sdfEllipsoid(x, y, z, CORE.center, CORE.radii);
  for (const lobe of LOBE_FIELDS) {
    d = smoothMin(d, sdfEllipsoid(x, y, z, lobe.center, lobe.radii), lobe.blend);
  }
  return d;
}

function surfaceFrontY(x: number, z: number) {
  let outside = -1.25;
  let inside = 0.25;
  for (let i = 0; i < 26; i += 1) {
    const mid = (outside + inside) * 0.5;
    if (bubbFieldValue(x, mid, z) > 0) outside = mid;
    else inside = mid;
  }
  return (outside + inside) * 0.5;
}

export function createBubbGeometry() {
  const step = 0.024;
  const xs: number[] = [];
  for (let x = -1.34; x < 1.37; x += step) xs.push(x);
  const ys: number[] = [];
  for (let y = -0.92; y < 0.93; y += step) ys.push(y);
  const zs: number[] = [];
  for (let z = -0.12; z < 2.2; z += step) zs.push(z);
  const nx = xs.length;
  const ny = ys.length;
  const nz = zs.length;
  const minX = xs[0];
  const minY = ys[0];
  const minZ = zs[0];
  const strideY = nx;
  const strideZ = nx * ny;
  const values = new Float32Array(nx * ny * nz);
  const indexAt = (x: number, y: number, z: number) => z * strideZ + y * strideY + x;

  for (let z = 0; z < nz; z += 1) {
    for (let y = 0; y < ny; y += 1) {
      for (let x = 0; x < nx; x += 1) {
        values[indexAt(x, y, z)] = bubbFieldValue(minX + x * step, minY + y * step, minZ + z * step);
      }
    }
  }

  const stepX = step;
  const stepY = step;
  const stepZ = step;
  const normalX = new Float32Array(values.length);
  const normalY = new Float32Array(values.length);
  const normalZ = new Float32Array(values.length);
  for (let z = 0; z < nz; z += 1) {
    const zm = Math.max(0, z - 1);
    const zp = Math.min(nz - 1, z + 1);
    for (let y = 0; y < ny; y += 1) {
      const ym = Math.max(0, y - 1);
      const yp = Math.min(ny - 1, y + 1);
      for (let x = 0; x < nx; x += 1) {
        const xm = Math.max(0, x - 1);
        const xp = Math.min(nx - 1, x + 1);
        const at = indexAt(x, y, z);
        normalX[at] = (values[indexAt(xp, y, z)] - values[indexAt(xm, y, z)]) / ((xp - xm) * stepX || stepX);
        normalY[at] = (values[indexAt(x, yp, z)] - values[indexAt(x, ym, z)]) / ((yp - ym) * stepY || stepY);
        normalZ[at] = (values[indexAt(x, y, zp)] - values[indexAt(x, y, zm)]) / ((zp - zm) * stepZ || stepZ);
      }
    }
  }

  // Marching-cubes surface extraction (same algorithm as the previous character).
  const cornerOffsets: Array<[number, number, number]> = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]];
  const tetrahedra = [[0, 5, 1, 6], [0, 1, 2, 6], [0, 2, 3, 6], [0, 3, 7, 6], [0, 7, 4, 6], [0, 4, 5, 6]];
  type SurfaceVertex = { point: THREE.Vector3; normal: THREE.Vector3 };
  const vertices: number[] = [];
  const normals: number[] = [];

  const emitTriangle = (a: SurfaceVertex, b: SurfaceVertex, c: SurfaceVertex) => {
    const face = new THREE.Vector3().crossVectors(
      new THREE.Vector3().subVectors(b.point, a.point),
      new THREE.Vector3().subVectors(c.point, a.point),
    );
    const outward = new THREE.Vector3().add(a.normal).add(b.normal).add(c.normal);
    if (face.dot(outward) < 0) [b, c] = [c, b];
    [a, b, c].forEach(({ point, normal }) => {
      vertices.push(point.x, point.y, point.z);
      normals.push(normal.x, normal.y, normal.z);
    });
  };

  for (let z = 0; z < nz - 1; z += 1) {
    for (let y = 0; y < ny - 1; y += 1) {
      for (let x = 0; x < nx - 1; x += 1) {
        const cube = cornerOffsets.map(([ox, oy, oz]) => {
          const gx = x + ox;
          const gy = y + oy;
          const gz = z + oz;
          const index = indexAt(gx, gy, gz);
          return {
            index,
            value: values[index],
            point: new THREE.Vector3(minX + gx * stepX, minY + gy * stepY, minZ + gz * stepZ),
            normal: new THREE.Vector3(normalX[index], normalY[index], normalZ[index]).normalize(),
          };
        });
        if (cube.every((corner) => corner.value >= 0) || cube.every((corner) => corner.value < 0)) continue;

        for (const tetra of tetrahedra) {
          const inside = tetra.filter((corner) => cube[corner].value < 0).map((corner) => cube[corner]);
          const outside = tetra.filter((corner) => cube[corner].value >= 0).map((corner) => cube[corner]);
          if (!inside.length || !outside.length) continue;
          const polygon: SurfaceVertex[] = [];
          inside.forEach((a) => outside.forEach((b) => {
            const amount = clamp(a.value / (a.value - b.value), 0, 1);
            polygon.push({
              point: a.point.clone().lerp(b.point, amount),
              normal: a.normal.clone().lerp(b.normal, amount).normalize(),
            });
          }));
          const center = polygon.reduce((sum, vertex) => sum.add(vertex.point), new THREE.Vector3()).multiplyScalar(1 / polygon.length);
          const outward = polygon.reduce((sum, vertex) => sum.add(vertex.normal), new THREE.Vector3()).normalize();
          const tangent = polygon[0].point.clone().sub(center);
          tangent.addScaledVector(outward, -tangent.dot(outward)).normalize();
          const bitangent = new THREE.Vector3().crossVectors(outward, tangent).normalize();
          polygon.sort((a, b) => {
            const av = a.point.clone().sub(center);
            const bv = b.point.clone().sub(center);
            return Math.atan2(av.dot(bitangent), av.dot(tangent)) - Math.atan2(bv.dot(bitangent), bv.dot(tangent));
          });
          for (let i = 1; i < polygon.length - 1; i += 1) emitTriangle(polygon[0], polygon[i], polygon[i + 1]);
        }
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.computeBoundingSphere();

  // The design grid uses (x, y, z) with z vertical and y depth, while the
  // renderer expects (x, y, z) with y vertical. Map design (x, y, z) to
  // world (x, z, -y): a proper rotation (not a reflection, which would flip
  // triangle winding). The design front (-y) becomes world +z, toward the
  // camera, so the character stands upright facing the visitor.
  const posAttr = geometry.getAttribute('position') as THREE.BufferAttribute;
  const posArr = posAttr.array as Float32Array;
  for (let i = 0; i < posArr.length; i += 3) {
    const x = posArr[i];
    const y = posArr[i + 1];
    const z = posArr[i + 2];
    posArr[i] = x;
    posArr[i + 1] = z;
    posArr[i + 2] = -y;
  }
  const normAttr = geometry.getAttribute('normal') as THREE.BufferAttribute;
  const normArr = normAttr.array as Float32Array;
  for (let i = 0; i < normArr.length; i += 3) {
    const x = normArr[i];
    const y = normArr[i + 1];
    const z = normArr[i + 2];
    normArr[i] = x;
    normArr[i + 1] = z;
    normArr[i + 2] = -y;
  }

  // Vertex colors: lavender-violet gradient (by design x) with a subtle
  // pink tint on the lower part of the body (design z < 0.36).
  const count = posArr.length / 3;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    const x = posArr[i * 3];
    const zDesign = posArr[i * 3 + 1];
    let r = 0x74;
    let g = 0x46;
    let b = 0xc4;
    const t = clamp((x - minX) / (1.37 - minX), 0, 1);
    if (t > 0.33) {
      const f = (t - 0.33) / 0.35;
      r = Math.round(r + (0x8c - r) * f);
      g = Math.round(g + (0x5b - g) * f);
      b = Math.round(b + (0xd5 - b) * f);
    }
    if (t > 0.68) {
      const f = (t - 0.68) / 0.32;
      r = Math.round(r + (0xaa - r) * f);
      g = Math.round(g + (0x79 - g) * f);
      b = Math.round(b + (0xe8 - b) * f);
    }
    if (zDesign < 0.36) {
      const t2 = clamp((0.36 - zDesign) / 0.36, 0, 1) * clamp(1 - Math.min(1, Math.abs(x) / 1.2), 0, 1);
      r = Math.round(r + (0xcf - r) * t2);
      g = Math.round(g + (0x83 - g) * t2);
      b = Math.round(b + (0xd2 - b) * t2);
    }
    // Vertex colors are linear-space values; convert sRGB bytes properly.
    colors[i * 3] = Math.pow(r / 255, 2.2);
    colors[i * 3 + 1] = Math.pow(g / 255, 2.2);
    colors[i * 3 + 2] = Math.pow(b / 255, 2.2);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));

  // Recenter the body on the group origin (design vertical center ~1.075)
  // so hit-target centering, bubble spawning and pixel verification align.
  for (let i = 0; i < posArr.length; i += 3) {
    posArr[i + 1] -= 1.075;
  }
  posAttr.needsUpdate = true;
  geometry.computeBoundingSphere();

  // Per-vertex lobe-lag weights used for the subtle secondary lobe motion.
  // Note: `vertices` still holds design coordinates (x, y, z).
  const lagCount = vertices.length / 3;
  const leftLag = new Float32Array(lagCount);
  const rightLag = new Float32Array(lagCount);
  for (let i = 0; i < lagCount; i += 1) {
    const x = vertices[i * 3];
    const z = vertices[i * 3 + 2];
    leftLag[i] = Math.exp(-(((x + 0.68) / 0.47) ** 2 + ((z - 1.02) / 0.85) ** 2));
    rightLag[i] = Math.exp(-(((x - 0.67) / 0.49) ** 2 + ((z - 1.03) / 0.85) ** 2));
  }
  return { geometry, leftLag, rightLag };
}

// ---------------------------------------------------------------------------
// BUBB world: one persistent character that travels between page sections.
// ---------------------------------------------------------------------------

export function createJellyWorld(reduceMotion: boolean) {
  const layer = document.querySelector<HTMLElement>('.jelly-layer');
  const heroButton = document.querySelector<HTMLButtonElement>('[data-hero-jelly]');
  const heroSvg = heroButton?.querySelector<SVGSVGElement>('.hero-jelly-fallback');
  if (!layer || !heroButton || !heroSvg) return;

  // Reduced-motion preferences soften the character's movement without freezing it.
  const motionScale = reduceMotion ? 0.62 : 1;

  const cleanup = new AbortController();
  const { signal } = cleanup;
  const hitTarget = document.createElement('button');
  hitTarget.className = 'jelly-guide-hit';
  hitTarget.type = 'button';
  hitTarget.setAttribute('aria-label', 'BUBB, the JΛIVERSE jelly companion. Click or tap for a hint about this section.');
  hitTarget.setAttribute('aria-controls', 'jelly-guide-bubble');
  hitTarget.tabIndex = -1;
  const bubble = document.createElement('aside');
  bubble.id = 'jelly-guide-bubble';
  bubble.className = 'jelly-guide-bubble';
  bubble.setAttribute('aria-live', 'polite');
  bubble.setAttribute('aria-atomic', 'true');
  const message = document.createElement('p');
  message.className = 'jelly-guide-message';
  const nextLink = document.createElement('a');
  nextLink.className = 'jelly-guide-next';
  const dismissButton = document.createElement('button');
  dismissButton.type = 'button';
  dismissButton.className = 'jelly-guide-dismiss';
  dismissButton.setAttribute('aria-label', 'Dismiss narration');
  bubble.append(message, nextLink, dismissButton);
  layer.append(hitTarget, bubble);

  let bubbleTimer = 0;
  let scrollEndTimer = 0;
  let isScrolling = false;
  let expressionTimer = 0;
  let lastIdleBubbleAt = 0;
  // Keep the original automatic narration flow: introduce a section before
  // the visitor clicks BUBB, then avoid repeating the same stop on jitter.
  const shownStops = new Set<string>();
  let bubbleVisible = false;
  let bubbleManual = false;
  let currentStop: GuideStop = stops.home;
  let dismissedKey = '';
  const stopKey = (stop: GuideStop) => `${stop.id}|${stop.text}`;
  const hideBubble = () => {
    window.clearTimeout(bubbleTimer);
    bubble.classList.remove('visible');
    bubbleVisible = false;
    bubbleManual = false;
    bubble.hidden = true;
  };
  dismissButton.addEventListener('click', (event) => {
    event.stopPropagation();
    dismissedKey = stopKey(currentStop);
    hideBubble();
  });
  const setBubble = (stop: GuideStop, delay = 0, manual = false) => {
    currentStop = stop;
    if (dismissedKey === stopKey(stop)) return;
    window.clearTimeout(bubbleTimer);
    bubble.classList.remove('visible');
    bubbleVisible = false;
    bubbleManual = manual;
    bubble.hidden = true;
    const reveal = () => {
      if (isScrolling || dismissedKey === stopKey(stop)) {
        bubble.hidden = true;
        return;
      }
      // Preserve the full contextual message on every viewport, including
      // mobile. The earlier experience did not replace it with a shortened
      // version before the visitor interacted.
      message.textContent = stop.text;
      nextLink.href = stop.link;
      nextLink.textContent = stop.linkText;
      if (stop.link.startsWith('https://')) {
        nextLink.target = '_blank';
        nextLink.rel = 'noreferrer';
      } else {
        nextLink.removeAttribute('target');
        nextLink.removeAttribute('rel');
      }
      bubble.hidden = false;
      bubble.classList.add('visible');
      bubbleVisible = true;
    };
    if (isScrolling) {
      bubble.hidden = true;
      return;
    }
    if (delay > 0) bubbleTimer = window.setTimeout(reveal, delay);
    else reveal();
  };

  // Automatic narration is intentionally the same path as the original
  // section introductions; it does not wait for a click.
  const narrate = (stop: GuideStop, delay = 0) => {
    setBubble(stop, delay);
  };

  let canvas: HTMLCanvasElement | undefined;
  let renderer: WebGLRenderer | undefined;
  let pmrem: THREE.PMREMGenerator | undefined;
  let renderScale = 0;
  let slowFrames = 0;
  let fastFrames = 0;
  let fallbackWrap: HTMLSpanElement | undefined;
  let fallbackSvg: SVGSVGElement | undefined;
  let frame = 0;
  let lastFrame = 0;
  let lastStop = '';
  let lastProjectCard: HTMLElement | null = null;
  const shownProjects = new Set<HTMLElement>();
  let lastMilestone: HTMLElement | null = null;
  let lastRoleCard: HTMLElement | null = null;
  let lastExpression = '';
  let lastActivityAt = performance.now();
  let checkedHero = false;
  let pointerX = -1000;
  let pointerY = -1000;
  let targetScrollVelocity = 0;
  let scrollVelocity = 0;
  let lastScrollY = window.scrollY;
  let lastScrollAt = performance.now();
  let scrollDirection = 0;
  let lastTargetScrollVelocity = targetScrollVelocity;
  const viewport = new THREE.Vector2(
    document.documentElement.clientWidth || window.innerWidth,
    document.documentElement.clientHeight || window.innerHeight,
  );

  const { geometry, leftLag, rightLag } = createBubbGeometry();
  const basePositions = new Float32Array((geometry.attributes.position.array as Float32Array));

  const eyeGeometry = new THREE.SphereGeometry(1, 24, 16);
  const glintGeometry = new THREE.SphereGeometry(1, 10, 8);
  const eyeMaterial = new THREE.MeshPhysicalMaterial({ color: 0x1b102d, roughness: 0.17, clearcoat: 0.14 });
  const glintMaterial = new THREE.MeshBasicMaterial({ color: 0xfffaff });
  const mouthMaterial = new THREE.MeshPhysicalMaterial({ color: 0x321940, roughness: 0.28 });
  const eyeBaseY: number[] = [];

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 2200);
  camera.position.z = 1100;
  const hemisphere = new THREE.HemisphereLight(0xfff5ff, 0x483267, 2.4);
  scene.add(hemisphere);
  const keyLight = new THREE.DirectionalLight(0xffffff, 2.7);
  keyLight.position.set(-window.innerWidth * 0.35, window.innerHeight * 0.48, 480);
  scene.add(keyLight);
  const pinkLight = new THREE.PointLight(0xffc8e8, 150, 950, 2);
  pinkLight.position.set(window.innerWidth * 0.32, window.innerHeight * 0.26, 300);
  scene.add(pinkLight);
  const lilacLight = new THREE.PointLight(0xc6a3ff, 100, 900, 2);
  lilacLight.position.set(-window.innerWidth * 0.34, -window.innerHeight * 0.27, 240);
  scene.add(lilacLight);

  const group = new THREE.Group();
  const bodyMaterial = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    color: 0xffffff,
    roughness: 0.3,
    metalness: 0,
    clearcoat: 0.5,
    clearcoatRoughness: 0.32,
    transmission: 0.16,
    thickness: 1.4,
    ior: 1.36,
    sheen: 0.08,
    sheenColor: 0xd9c8ff,
    envMapIntensity: 0.8,
    emissive: 0x44206a,
    emissiveIntensity: 0.18,
  });
  const body = new THREE.Mesh(geometry, bodyMaterial);
  group.add(body);

  // Face: two large vertical oval eyes with soft highlights, a small smile,
  // and an optional open mouth for excited expressions.
  // Design coordinates are (x, y, z) with z vertical; the renderer expects
  // (x, y, z) with y vertical, so design (x, y, z) maps to world (x, z, y).
  const eyes: THREE.Mesh[] = [];
  const eyeHighlights: THREE.Mesh[] = [];
  [-0.285, 0.315].forEach((x) => {
    const z = x < 0 ? 1.105 : 1.165;
    const y = surfaceFrontY(x, z) - 0.042;
    eyeBaseY.push(y);
    const eye = new THREE.Mesh(eyeGeometry, eyeMaterial);
    eye.scale.set(0.15, 0.22, 0.064);
    eye.position.set(x, z - 1.075, -y);
    group.add(eye);
    eyes.push(eye);
    const highlight = new THREE.Mesh(glintGeometry, glintMaterial);
    highlight.scale.set(0.05, 0.065, 0.021);
    highlight.position.set(x - 0.034, z + 0.068 - 1.075, -(y - 0.063));
    group.add(highlight);
    eyeHighlights.push(highlight);
  });

  const mouthPoints: THREE.Vector3[] = [];
  for (let i = 0; i < 25; i += 1) {
    const t = i / 24;
    const x = -0.13 + 0.26 * t;
    const z = 0.885 - 0.065 * Math.sin(Math.PI * t);
    const y = surfaceFrontY(x, z) - 0.035;
    mouthPoints.push(new THREE.Vector3(x, z - 1.075, -y));
  }
  const smile = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(mouthPoints), 8, 0.014, 4, false), mouthMaterial);
  group.add(smile);
  const openMouth = new THREE.Mesh(eyeGeometry, mouthMaterial);
  openMouth.scale.set(0.055, 0.025, 0.073);
  openMouth.position.set(0, 0.885 - 1.075, -(surfaceFrontY(0, 0.885) - 0.12));
  openMouth.visible = false;
  group.add(openMouth);

  // Subtle pink cheeks hugging the front surface (checkpoint cheek centers).
  const blushGeometry = new THREE.SphereGeometry(1, 20, 14);
  const blushMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xe58ac0,
    roughness: 0.6,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
  });
  [-0.55, 0.59].forEach((x) => {
    const blush = new THREE.Mesh(blushGeometry, blushMaterial);
    blush.scale.set(0.17, 0.08, 0.035);
    blush.position.set(x, 0.93 - 1.075, -surfaceFrontY(x, 0.93) + 0.012);
    blush.rotation.y = -Math.sign(x) * 0.32;
    group.add(blush);
  });

  scene.add(group);

  // -------------------------------------------------------------------------
  // Bubbles (pool)
  // -------------------------------------------------------------------------

  type BubbleState = {
    mesh: THREE.Mesh;
    baseSize: number;
    phase: number;
    life: number;
    maxLife: number;
    vy: number;
    wobbleAmp: number;
  };
  const bubbleMaxCount = 0;
  const bubbleGeometryMesh = new THREE.SphereGeometry(0.5, 20, 14);
  const bubbleMaterial = new THREE.MeshPhysicalMaterial({
    color: 0x6d3fd4,
    emissive: 0x3d2380,
    emissiveIntensity: 0.55,
    envMapIntensity: 0.35,
    transparent: true,
    opacity: 0.9,
    roughness: 0.22,
    clearcoat: 0.8,
    clearcoatRoughness: 0.2,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const bubblePool: BubbleState[] = [];
  for (let i = 0; i < bubbleMaxCount; i += 1) {
    // Each bubble gets its own material clone so opacity fades individually.
    const mesh = new THREE.Mesh(bubbleGeometryMesh, bubbleMaterial.clone());
    mesh.visible = false;
    bubblePool.push({
      mesh,
      // World units are CSS pixels; geometry radius is 0.5, so scale 6-26
      // renders a 3-13px radius bubble.
      baseSize: 14 + Math.random() * Math.random() * 36,
      phase: Math.random() * Math.PI * 2,
      life: 0,
      maxLife: 1.6 + Math.random() * 1.4,
      vy: 14 + Math.random() * 18,
      wobbleAmp: 0.25 + Math.random() * 0.35,
    });
  }
  const activeBubbles: BubbleState[] = [];

  function spawnBubble() {
    const slot = bubblePool.find((b) => !b.mesh.visible);
    if (!slot) return;
    slot.mesh.visible = true;
    if (!slot.mesh.parent) scene.add(slot.mesh);
    // Spawn around BUBB's body in world coordinates (y up), some behind and
    // some in front of the body plane so they read as floating around it.
    // While travelling, tighten the spread and trail behind the velocity.
    const jr = Math.max(24, characterRadius);
    const speed = Math.hypot(velocity.x, velocity.y);
    const spread = speed > 1 ? 1.7 : 3.2;
    const trailX = clamp(-velocity.x * 0.12, -50, 50);
    slot.mesh.position.set(
      group.position.x + trailX + (Math.random() - 0.5) * spread * jr,
      group.position.y + (Math.random() - 0.5) * 2.3 * jr,
      group.position.z - 40 + Math.random() * 260,
    );
    slot.life = 0;
    activeBubbles.push(slot);
  }

  // -------------------------------------------------------------------------
  // Pointer / drag / section targeting (kept from the existing architecture)
  // -------------------------------------------------------------------------

  const dragOffsetTarget = new THREE.Vector2();
  type GuideDrag = {
    pointerId: number;
    pointerType: string;
    startX: number;
    startY: number;
    centerX: number;
    centerY: number;
    grabOffsetX: number;
    grabOffsetY: number;
    lastX: number;
    lastY: number;
    lastAt: number;
    velocityX: number;
    velocityY: number;
    dragged: boolean;
  };
  let drag: GuideDrag | null = null;
  let suppressClickUntil = 0;

  let squash = 0;
  let squashVelocity = 0;
  let jump = 0;
  let jumpVelocity = 0;
  let hover = 0;
  let blinkUntil = 0;
  let nextBlink = 3.2;
  let targetX = window.innerWidth * 0.5;
  let targetY = window.innerHeight * 0.5;
  let targetRadius = 88;
  let characterRadius = 88;
  const velocity = new THREE.Vector3();
  let positioned = false;

  function resize() {
    viewport.set(
      document.documentElement.clientWidth || window.innerWidth,
      document.documentElement.clientHeight || window.innerHeight,
    );
    camera.left = -viewport.x / 2;
    camera.right = viewport.x / 2;
    camera.top = viewport.y / 2;
    camera.bottom = -viewport.y / 2;
    camera.updateProjectionMatrix();
    const pixelLimit = Math.min(window.devicePixelRatio || 1, viewport.x < 760 ? 1.15 : 1.55);
    renderScale = Math.min(pixelLimit, renderScale || pixelLimit);
    renderer?.setPixelRatio(renderScale);
    renderer?.setSize(viewport.x, viewport.y, false);
    keyLight.position.set(-viewport.x * 0.35, viewport.y * 0.48, 480);
    pinkLight.position.set(viewport.x * 0.32, viewport.y * 0.26, 300);
    lilacLight.position.set(-viewport.x * 0.34, -viewport.y * 0.27, 240);
  }

  function visibleSection() {
    const sections = [...document.querySelectorAll<HTMLElement>('main section[id]')];
    const focus = viewport.y * 0.53;
    return sections.find((section) => {
      const rect = section.getBoundingClientRect();
      return rect.top <= focus && rect.bottom >= focus;
    }) ?? sections.reduce<HTMLElement | null>((nearest, section) => {
      if (!nearest) return section;
      const center = (section.getBoundingClientRect().top + section.getBoundingClientRect().bottom) / 2;
      const nearestCenter = (nearest.getBoundingClientRect().top + nearest.getBoundingClientRect().bottom) / 2;
      return Math.abs(center - focus) < Math.abs(nearestCenter - focus) ? section : nearest;
    }, null);
  }

  function closestToFocus(elements: HTMLElement[]) {
    const focus = viewport.y * 0.53;
    return elements.filter((element) => {
      const r = element.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    }).sort((a, b) => {
      const ar = a.getBoundingClientRect();
      const br = b.getBoundingClientRect();
      return Math.abs(ar.top + ar.height / 2 - focus) - Math.abs(br.top + br.height / 2 - focus);
    })[0] ?? null;
  }

  function safeGuidePoint(section: HTMLElement, x: number, y: number, radius: number) {
    const width = viewport.x;
    const height = viewport.y;
    const halfWidth = radius * 0.95;
    const halfHeight = radius * 1.35;
    const blockers = [...section.querySelectorAll<HTMLElement>('h1,h2,h3,p,a,button,summary,.section-kicker,.section-side-label,.overline,.timeline-card,.project-info,.learning-strip,.strip-label,.strip-tags,.strip-note,.contact-lede,.faq-caption,.hero-caption,.hero-side-note,.constellation-caption')]
      .map((element) => element.getBoundingClientRect())
      .filter((rect) => rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < height);
    const offsets = [
      [0, 0], [1.5, 0], [-1.5, 0], [0, 1.55], [0, -1.55],
      [1.2, 1.2], [-1.2, 1.2], [1.2, -1.2], [-1.2, -1.2],
      [2, 0.5], [-2, 0.5], [2, -0.5], [-2, -0.5],
      [0, -2.4], [0, -3.5], [0, 2.4], [1.5, -2.6], [-1.5, -2.6],
      [2.6, -1.6], [-2.6, -1.6], [2.6, 1.6], [-2.6, 1.6],
    ];
    const candidates = offsets.map(([dx, dy]) => ({
      x: clamp(x + dx * radius, halfWidth + 8, width - halfWidth - 8),
      y: clamp(y + dy * radius, halfHeight + 8, height - halfHeight - 8),
    }));
    let best = candidates[0];
    let bestScore = Number.POSITIVE_INFINITY;
    candidates.forEach((candidate) => {
      const box = { left: candidate.x - halfWidth, right: candidate.x + halfWidth, top: candidate.y - halfHeight, bottom: candidate.y + halfHeight };
      const overlap = blockers.reduce((score, rect) => score + Math.max(0, Math.min(box.right, rect.right) - Math.max(box.left, rect.left)) * Math.max(0, Math.min(box.bottom, rect.bottom) - Math.max(box.top, rect.top)), 0);
      const distance = Math.hypot(candidate.x - x, candidate.y - y) / Math.max(1, radius);
      const score = overlap / Math.max(1, halfWidth * halfHeight * 4) + distance * 0.035;
      if (score < bestScore) {
        best = candidate;
        bestScore = score;
      }
    });
    return best;
  }

  function sectionTarget(section: HTMLElement) {
    let element: HTMLElement | null = null;
    let custom: { x: number; y: number; radius: number } | null = null;
    switch (section.id) {
      case 'home': element = heroButton; break;
      case 'about': {
        const rect = section.getBoundingClientRect();
        const strip = section.querySelector<HTMLElement>('.learning-strip')?.getBoundingClientRect();
        const radius = viewport.x < 760 ? 28 : 39;
        custom = {
          x: viewport.x < 760 ? viewport.x - 35 : viewport.x * 0.52,
          y: clamp((strip?.top ?? rect.bottom) - radius - 10, radius + 24, viewport.y - radius - 16),
          radius,
        };
        break;
      }
      case 'explore': element = document.querySelector<HTMLElement>('.role-card.active .role-jelly') ?? document.querySelector<HTMLElement>('.role-jelly'); break;
      case 'many-hats': element = document.querySelector<HTMLElement>('.constellation-core'); break;
      case 'projects': {
        // Anchor beside the active project's visual (safe-point adjusted),
        // so BUBB stays on-screen presenting the card instead of hiding in it.
        const card = closestToFocus([...section.querySelectorAll<HTMLElement>('.project')]);
        const art = card?.querySelector<HTMLElement>('.project-visual');
        const rect = art?.getBoundingClientRect();
        if (rect && rect.width > 0 && rect.height > 0) {
          const radius = viewport.x < 760 ? 30 : 42;
          custom = { x: rect.left + rect.width * 0.84, y: rect.top + Math.min(rect.height * 0.5, radius + 110), radius };
        } else {
          element = card?.querySelector<HTMLElement>('.project-jelly') ?? null;
        }
        break;
      }
      case 'journey': {
        const marker = closestToFocus([...document.querySelectorAll<HTMLElement>('.timeline-marker')]);
        if (marker) {
          const rect = marker.getBoundingClientRect();
          const radius = viewport.x < 760 ? 27 : 37;
          custom = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, radius };
        }
        break;
      }
      case 'faq': element = document.querySelector<HTMLElement>('.faq-jelly'); break;
      case 'contact': {
        if (viewport.x < 760) {
          const rect = section.getBoundingClientRect();
          custom = { x: 42, y: clamp(rect.bottom - 240, 70, viewport.y - 60), radius: 26 };
        } else {
          element = document.querySelector<HTMLElement>('.contact-jelly-one');
        }
        break;
      }
      default: element = section.querySelector<HTMLElement>('[data-jelly]'); break;
    }
    if (custom) {
      const safe = safeGuidePoint(section, custom.x, custom.y, custom.radius);
      // Keep BUBB clear of the fixed navbar while presenting a project.
      if (section.id === 'projects') safe.y = Math.max(safe.y, 130);
      return { ...custom, ...safe, element: null as HTMLElement | null };
    }
    if (!element) {
      const rect = section.getBoundingClientRect();
      return {
        x: viewport.x - (viewport.x < 760 ? 35 : 56),
        y: clamp(rect.top + viewport.y * 0.48, 70, viewport.y - 70),
        radius: viewport.x < 760 ? 28 : 39,
        element: null as HTMLElement | null,
      };
    }
    const rect = element.getBoundingClientRect();
    const radius = clamp(
      Math.min(rect.width, rect.height) * 0.4 * (viewport.x < 760 ? 0.92 : 1),
      24,
      viewport.x < 760 ? section.id === 'home' ? 90 : 48 : 112,
    );
    const point = section.id === 'explore' || section.id === 'faq' || section.id === 'contact'
      ? safeGuidePoint(section, rect.left + rect.width / 2, rect.top + rect.height / 2, radius)
      : { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    return { ...point, radius, element };
  }

  function setExpression(name: string, excited = false) {
    const open = excited || name === 'excited' || name === 'surprised';
    openMouth.visible = open;
    smile.visible = !open;
    lastExpression = name;
    const eyeScale = (excited || name === 'excited' || name === 'surprised') ? 1.12 : name === 'sleepy' ? 0.55 : name === 'thinking' ? 0.96 : 1;
    eyes.forEach((eye) => eye.scale.set(0.15 * eyeScale, 0.22 * eyeScale, 0.064));
  }

  function positionBubble(x: number, y: number, radius: number) {
    if (!bubbleVisible) return;
    const compact = viewport.x < 760;
    const width = Math.min(compact ? 184 : 204, viewport.x - 20);
    const height = bubble.offsetHeight || 76;
    const aboveGap = compact ? 48 : 10;
    const sideGap = compact ? 8 : 13;
    bubble.style.width = `${width}px`;
    if (compact && bubbleManual && currentStop.id === 'home') {
      bubble.style.left = `${Math.max(10, (viewport.x - width) / 2)}px`;
      bubble.style.top = `${clamp(viewport.y - height - 56, 12, viewport.y - height - 12)}px`;
      return;
    }
    const options = [
      { left: x + radius + sideGap, top: y - height * 0.55 },
      { left: x - radius - width - sideGap, top: y - height * 0.55 },
      { left: x + radius + sideGap, top: y - height - 10 },
      { left: x - radius - width - sideGap, top: y - height - 10 },
      { left: x - width / 2, top: y + radius + 10 },
      { left: x - width / 2, top: y - radius - height - aboveGap },
    ].map((point) => ({
      left: clamp(point.left, 10, Math.max(10, viewport.x - width - 10)),
      top: clamp(point.top, 12, Math.max(12, viewport.y - height - 12)),
    }));
    const blockers = [
      ...document.querySelectorAll<HTMLElement>('main h1,main h2,main h3,main p,main a,main button,main summary,.section-kicker,.section-side-label,.overline,.timeline-card,.project,.learning-strip,.strip-label,.strip-tags,.strip-note,.contact-lede,.faq-caption,.hero-caption,.hero-side-note,.constellation-caption'),
      ...document.querySelectorAll<HTMLElement>('.topbar,.menu-toggle,.site-footer,.scroll-cue,.hero-bottom'),
    ];
    const scores = options.map((point) => {
      const box = { left: point.left, right: point.left + width, top: point.top, bottom: point.top + height };
      const blockerScore = blockers.reduce((score, blocker) => {
        if (blocker === hitTarget || blocker.contains(bubble)) return score;
        const r = blocker.getBoundingClientRect();
        if (r.width === 0 || r.height === 0 || r.bottom < 0 || r.top > viewport.y) return score;
        const area = Math.max(0, Math.min(box.right, r.right) - Math.max(box.left, r.left)) * Math.max(0, Math.min(box.bottom, r.bottom) - Math.max(box.top, r.top));
        const priority = blocker.matches('a,button,summary,[role="button"]') ? 8 : 1;
        return score + area * priority;
      }, 0);
      const characterBox = {
        left: x - radius * 1.15,
        right: x + radius * 1.15,
        top: y - radius * 1.3,
        bottom: y + radius * 1.3,
      };
      const characterOverlap = Math.max(0, Math.min(box.right, characterBox.right) - Math.max(box.left, characterBox.left))
        * Math.max(0, Math.min(box.bottom, characterBox.bottom) - Math.max(box.top, characterBox.top));
      return blockerScore + characterOverlap * 2;
    });
    const best = scores.indexOf(Math.min(...scores));
    // Keep automatic narration visible on small screens as well. The earlier
    // implementation always introduced BUBB's message before interaction;
    // choose the least-obstructive placement instead of suppressing it.
    bubble.style.left = `${options[best].left}px`;
    bubble.style.top = `${options[best].top}px`;
  }

  function projectStop(card: HTMLElement): GuideStop {
    const clean = (el: Element | null) => el?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
    const title = clean(card.querySelector('h3')) || 'This project';
    const customText = card.dataset.bubbMessage?.trim();
    const desc = clean(card.querySelector('.project-info p'));
    const note = clean(card.querySelector('.project-note'));
    const full = note ? `${title} — ${desc} ${note}` : `${title} — ${desc}`;
    const text = customText || (full.length > 270 ? `${full.slice(0, 267)}…` : full);
    const link = card.querySelector<HTMLAnchorElement>('.project-link');
    return {
      id: 'projects',
      key: `project:${title}`,
      text,
      link: link?.href ?? '#projects',
      linkText: link ? clean(link) : 'Keep exploring ↘',
    };
  }

  function milestoneStop(item: HTMLElement): GuideStop {
    const clean = (el: Element | null) => el?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
    const date = clean(item.querySelector('.timeline-date'));
    const title = clean(item.querySelector('h3')) || 'A milestone';
    const desc = clean(item.querySelector('.timeline-card p'));
    const full = `${date ? `${date} — ` : ''}${title} ${desc}`.trim();
    const text = full.length > 270 ? `${full.slice(0, 267)}…` : full;
    const link = item.querySelector<HTMLAnchorElement>('.timeline-link');
    return { id: 'journey', key: `milestone:${title}`, text, link: link?.href ?? '#faq', linkText: link ? clean(link) : 'Keep going ↘' };
  }

  function roleStop(card: HTMLElement): GuideStop {
    const clean = (el: Element | null) => el?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
    const title = card.dataset.role || clean(card.querySelector('h3')) || 'An interest';
    const desc = clean(card.querySelector('p'));
    const word = clean(card.querySelector('.role-word'));
    const full = `${title} — ${desc}${word ? ` ${word}.` : ''}`;
    const text = full.length > 270 ? `${full.slice(0, 267)}…` : full;
    return { id: 'explore', key: `role:${title}`, text, link: '#many-hats', linkText: 'See how they connect ↘' };
  }

  function setTargetForVisibleSection() {
    const section = visibleSection();
    if (!section) return null;
    const stop = stops[section.id] ?? stops.home;
    if (section.id !== lastStop) {
      currentStop = stop;
      const firstVisit = !shownStops.has(section.id);
      const returning = lastStop !== '';
      lastStop = section.id;
      setExpression(section.id === 'about' || section.id === 'explore' || section.id === 'faq' || section.id === 'many-hats' || section.id === 'projects' ? 'curious' : section.id === 'journey' ? 'thinking' : 'happy');
      if (returning) {
        squashVelocity += -8 * motionScale;
        jumpVelocity += 90 * motionScale;
      }
      hitTarget.setAttribute('aria-label', `BUBB in ${section.id === 'home' ? 'the introduction' : section.id.replace('-', ' ')}. Click or tap for a hint.`);
      if (firstVisit) {
        shownStops.add(section.id);
        setBubble(stop, reduceMotion ? 0 : 420);
      } else {
        hideBubble();
      }
    }
    // One project at a time: narrate each card the first time it becomes active.
    // Selection uses the same mid-viewport band as the active-card highlight.
    if (section.id === 'projects') {
      const focusY = viewport.y * 0.43;
      const projectCards = [...section.querySelectorAll<HTMLElement>('.project')];
      // Stuck cards share the same rect; the last one containing the focus
      // line is the topmost (painted last), so prefer it over center distance.
      let card: HTMLElement | null = null;
      for (const candidate of projectCards) {
        const r = candidate.getBoundingClientRect();
        if (r.top <= focusY && r.bottom >= focusY) card = candidate;
      }
      if (!card) {
        card = projectCards.sort((a, b) => {
          const ra = a.getBoundingClientRect();
          const rb = b.getBoundingClientRect();
          return Math.abs(ra.top + ra.height / 2 - focusY) - Math.abs(rb.top + rb.height / 2 - focusY);
        })[0] ?? null;
      }
      if (card && card !== lastProjectCard) {
        const stop = projectStop(card);
        currentStop = stop;
        const firstProject = !shownProjects.has(card);
        lastProjectCard = card;
        if (firstProject) {
          shownProjects.add(card);
          setExpression('curious');
          squashVelocity += -6 * motionScale;
          setBubble(stop, reduceMotion ? 0 : 350);
        }
      }
    } else if (lastProjectCard) {
      lastProjectCard = null;
    }
    // Journey: introduce each milestone as it reaches the focus band.
    if (section.id === 'journey') {
      const focusY = viewport.y * 0.43;
      const item = [...section.querySelectorAll<HTMLElement>('.timeline-item')].sort((a, b) => {
        const ra = a.getBoundingClientRect();
        const rb = b.getBoundingClientRect();
        return Math.abs(ra.top + ra.height / 2 - focusY) - Math.abs(rb.top + rb.height / 2 - focusY);
      })[0] ?? null;
      if (item && item !== lastMilestone) {
        lastMilestone = item;
        setExpression('thinking');
        squashVelocity += -6 * motionScale;
        narrate(milestoneStop(item), reduceMotion ? 0 : 350);
      }
    } else if (lastMilestone) {
      lastMilestone = null;
    }
    // Explore: introduce each interest card the first time it becomes active.
    if (section.id === 'explore') {
      const card = section.querySelector<HTMLElement>('.role-card.active');
      if (card && card !== lastRoleCard) {
        lastRoleCard = card;
        setExpression('curious');
        squashVelocity += -6 * motionScale;
        narrate(roleStop(card), reduceMotion ? 0 : 350);
      }
    } else if (lastRoleCard) {
      lastRoleCard = null;
    }
    const target = sectionTarget(section);
    targetX = target.x;
    targetY = target.y;
    targetRadius = target.radius;
    return section;
  }

  function impulse() {
    squashVelocity += 11 * motionScale;
    jumpVelocity += 280 * motionScale;
    setExpression(lastStop || 'home', true);
    window.clearTimeout(expressionTimer);
    expressionTimer = window.setTimeout(() => setExpression(lastStop || 'home'), 900);
  }

  function onGuideActivate() {
    if (performance.now() < suppressClickUntil) return;
    impulse();
    dismissedKey = '';
    // Replay the explanation for whatever is currently in focus.
    if (lastStop === 'projects' && lastProjectCard) setBubble(projectStop(lastProjectCard), 0, true);
    else if (lastStop === 'journey' && lastMilestone) setBubble(milestoneStop(lastMilestone), 0, true);
    else if (lastStop === 'explore' && lastRoleCard) setBubble(roleStop(lastRoleCard), 0, true);
    else setBubble(currentStop, 0, true);
  }

  function onGuidePointerDown(event: PointerEvent) {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const centerX = group.position.x + viewport.x / 2;
    const centerY = viewport.y / 2 - group.position.y;
    const now = performance.now();
    drag = {
      pointerId: event.pointerId,
      pointerType: event.pointerType,
      startX: event.clientX,
      startY: event.clientY,
      centerX,
      centerY,
      grabOffsetX: centerX - event.clientX,
      grabOffsetY: centerY - event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      lastAt: now,
      velocityX: 0,
      velocityY: 0,
      dragged: false,
    };
    hitTarget.style.cursor = 'grabbing';
  }

  function onGuidePointerMove(event: PointerEvent) {
    pointerX = event.clientX;
    lastActivityAt = performance.now();
    pointerY = event.clientY;
    if (!drag || event.pointerId !== drag.pointerId) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!drag.dragged) {
      if (drag.pointerType === 'touch') {
        if (Math.abs(dx) > 9 && Math.abs(dx) > Math.abs(dy) * 1.15) {
          drag.dragged = true;
          setExpression(lastStop || 'home', true);
        } else if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx) * 1.15) {
          drag = null;
          return;
        }
      } else if (Math.hypot(dx, dy) > 8) {
        drag.dragged = true;
        setExpression(lastStop || 'home', true);
      }
    }
    const now = performance.now();
    const elapsed = Math.max(1, now - drag.lastAt);
    const sampleX = ((event.clientX - drag.lastX) / elapsed) * 1000;
    const sampleY = ((event.clientY - drag.lastY) / elapsed) * 1000;
    drag.velocityX = drag.velocityX * 0.55 + sampleX * 0.45;
    drag.velocityY = drag.velocityY * 0.55 + sampleY * 0.45;
    drag.lastX = event.clientX;
    drag.lastY = event.clientY;
    drag.lastAt = now;
    if (!drag.dragged) return;
    if (drag.pointerType === 'touch' && event.cancelable) event.preventDefault();
    const intendedX = event.clientX + drag.grabOffsetX;
    const intendedY = drag.pointerType === 'touch' ? drag.centerY : event.clientY + drag.grabOffsetY;
    dragOffsetTarget.set(
      clamp(intendedX - targetX, -viewport.x * 0.3, viewport.x * 0.3),
      clamp(intendedY - targetY, -viewport.y * 0.22, viewport.y * 0.22),
    );
  }

  function onGuidePointerEnd(event: PointerEvent) {
    if (!drag || event.pointerId !== drag.pointerId) return;
    if (drag.dragged) {
      suppressClickUntil = performance.now() + 350;
      dragOffsetTarget.set(0, 0);
      velocity.x += clamp(drag.velocityX * 0.12, -220, 220);
      velocity.y -= clamp(drag.velocityY * 0.12, -220, 220);
      squashVelocity += 2.5 * motionScale;
      setExpression(lastStop || 'home', true);
      window.clearTimeout(expressionTimer);
      expressionTimer = window.setTimeout(() => setExpression(lastStop || 'home'), 850);
    }
    drag = null;
    hitTarget.style.cursor = '';
  }

  hitTarget.addEventListener('click', onGuideActivate, { signal });
  hitTarget.addEventListener('pointerdown', onGuidePointerDown, { passive: true, signal });
  window.addEventListener('pointermove', onGuidePointerMove, { passive: false, signal });
  window.addEventListener('pointerup', onGuidePointerEnd, { passive: true, signal });
  window.addEventListener('pointercancel', onGuidePointerEnd, { passive: true, signal });
  heroButton.addEventListener('click', (event) => {
    if (document.documentElement.classList.contains('jelly-world-ready')) {
      event.preventDefault();
      onGuideActivate();
    }
  }, { signal });
  window.addEventListener('pointerleave', () => {
    pointerX = -1000;
    pointerY = -1000;
  }, { passive: true, signal });
  window.addEventListener('scroll', () => {
    const now = performance.now();
    // A fresh scroll gesture starts a new narration turn, even when the
    // visitor dismissed the previous message at this same stop.
    if (!isScrolling) dismissedKey = '';
    isScrolling = true;
    document.documentElement.classList.add('jelly-world-scrolling');
    hideBubble();
    window.clearTimeout(scrollEndTimer);
    scrollEndTimer = window.setTimeout(() => {
      isScrolling = false;
      document.documentElement.classList.remove('jelly-world-scrolling');
      setBubble(currentStop);
    }, 650);
    const distance = window.scrollY - lastScrollY;
    const direction = Math.sign(distance);
    const dt = Math.max(16, now - lastScrollAt);
    if (direction !== 0 && scrollDirection !== 0 && direction !== scrollDirection) {
      squashVelocity -= direction * 2.2 * motionScale;
    }
    if (direction !== 0) scrollDirection = direction;
    targetScrollVelocity = clamp(distance / dt, -2.5, 2.5);
    lastScrollY = window.scrollY;
    lastScrollAt = now;
    lastActivityAt = now;
  }, { passive: true, signal });
  // Use the browser's scroll completion signal when available so BUBB waits
  // through trackpad and smooth-scroll momentum. The longer timer above is a
  // fallback for browsers that do not emit `scrollend`.
  document.addEventListener('scrollend', (event) => {
    if (event.target !== document || !isScrolling) return;
    window.clearTimeout(scrollEndTimer);
    scrollEndTimer = window.setTimeout(() => {
      isScrolling = false;
      document.documentElement.classList.remove('jelly-world-scrolling');
      setBubble(currentStop);
    }, 100);
  }, { passive: true, signal });
  window.addEventListener('pointerover', (event) => {
    const target = event.target instanceof Element ? event.target.closest('a,button,summary,[role="button"]') : null;
    if (target && !target.classList.contains('jelly-guide-hit')) {
      setExpression(lastStop || 'home', true);
    }
  }, { passive: true, signal });
  window.addEventListener('pointerout', (event) => {
    const target = event.target instanceof Element ? event.target.closest('a,button,summary,[role="button"]') : null;
    if (target) {
      setExpression(lastStop || 'home');
    }
  }, { passive: true, signal });

  function updateBubbles(now: number, dt: number) {
    // Advance existing bubbles: rise, drift, wobble, shrink, fade.
    const survivors: BubbleState[] = [];
    for (const b of activeBubbles) {
      b.life += dt;
      b.mesh.position.y += b.vy * dt;
      b.mesh.position.x += Math.sin(now * 0.002 + b.phase) * b.wobbleAmp * dt * 20;
      const t = clamp(Math.min(1, b.life / b.maxLife), 0, 1);
      b.mesh.scale.setScalar(b.baseSize * (1 - t * 0.6));
      (b.mesh.material as THREE.MeshPhysicalMaterial).opacity = 1 - t * 0.8;
      if (b.life >= b.maxLife) {
        b.mesh.visible = false;
      } else {
        survivors.push(b);
      }
    }
    activeBubbles.length = 0;
    activeBubbles.push(...survivors);
    // Emission follows BUBB's actual movement speed.
    const speed = Math.hypot(velocity.x, velocity.y);
    const accel = Math.abs(targetScrollVelocity - lastTargetScrollVelocity) > 0.8;
    if (speed > 0.2 || accel) {
      if (!reduceMotion) {
        let budget = clamp(Math.floor(speed * 2.0), 0, 4) + (accel ? 2 : 0);
        while (budget-- > 0) spawnBubble();
      }
    }
    // While idle, occasionally release a single small bubble.
    if (speed <= 0.2 && !reduceMotion && now - lastIdleBubbleAt > 2400) {
      spawnBubble();
      lastIdleBubbleAt = now;
    }
  }

  function updateGuideVisuals(now: number, delta: number) {
    const section = setTargetForVisibleSection();
    if (!section) return;
    const reduced = reduceMotion;
    const seconds = now / 1000;
    // Idle float.
    const floatY = Math.sin(seconds * 1.05) * (reduced ? 2 : 4);
    // Pointer look and hover.
    const currentCenterX = group.position.x + viewport.x / 2;
    const currentCenterY = viewport.y / 2 - group.position.y;
    const isNear = Math.hypot(pointerX - currentCenterX, pointerY - currentCenterY) < characterRadius * 1.65;
    hover += ((isNear ? 1 : 0) - hover) * (reduced ? 0.2 : 0.12);
    const lookX = clamp((pointerX - currentCenterX) / Math.max(1, characterRadius * 3.2), -0.12, 0.12);
    const lookY = clamp((currentCenterY - pointerY) / Math.max(1, characterRadius * 3.7), -0.1, 0.1);
    // Eyes follow the cursor.
    // Design (x, y, z) maps to world (x, z, y): horizontal look shifts x,
    // vertical look shifts world y (design z), depth look shifts z.
    eyes.forEach((eye, index) => {
      const baseX = index === 0 ? -0.285 : 0.315;
      const baseZ = index === 0 ? 1.105 : 1.165;
      eye.position.x = baseX + lookX * 0.25;
      eye.position.y = baseZ - 1.075 + lookY * 0.02;
      eye.position.z = -eyeBaseY[index] + lookY * 0.1;
    });
    // Sleepy after a long idle stretch; wake on any activity.
    if (now - lastActivityAt > 15000 && lastExpression !== 'sleepy') {
      setExpression('sleepy');
    } else if (now - lastActivityAt <= 15000 && lastExpression === 'sleepy') {
      setExpression(lastStop || 'home');
    }
    // Blinking.
    if (seconds > nextBlink) {
      blinkUntil = seconds + 0.13;
      nextBlink = seconds + 2.7 + Math.random() * 3.4;
    }
    const blinkT = seconds < blinkUntil ? 0.18 : 1;
    eyes.forEach((eye) => { eye.scale.y = 0.22 * (lastExpression === 'sleepy' ? 0.55 : 1) * blinkT; });
    const dt = delta;
    // Springs: squash (click, scroll reversals) and jump/bounce.
    squashVelocity += (-squash * 46 - squashVelocity * 10) * dt;
    squash = clamp(squash + squashVelocity * dt, -0.3, 0.8);
    jumpVelocity += (-jump * 42 - jumpVelocity * 8.5) * dt;
    jump = clamp(jump + jumpVelocity * dt, -6, 18);
    // Follow the section target with spring integration (drag offsets apply while dragging).
    const worldTargetX = targetX + dragOffsetTarget.x - viewport.x / 2;
    const worldTargetY = viewport.y / 2 - targetY - dragOffsetTarget.y;
    velocity.x += (worldTargetX - group.position.x) * 31 * dt - velocity.x * 8.4 * dt;
    velocity.y += (worldTargetY - group.position.y) * 31 * dt - velocity.y * 8.4 * dt;
    group.position.x += velocity.x * dt;
    group.position.y += velocity.y * dt;
    // Idle float influence and settling spring.
    const spring = 1 - Math.exp(-dt * 8.5);
    group.position.y += (worldTargetY + floatY + jump - group.position.y) * spring * 0.08;
    // Stretch from actual travel speed and scroll velocity.
    const travel = clamp(Math.hypot(velocity.x, velocity.y) / Math.max(1, targetRadius * 3), 0, 0.22);
    const scrollStretch = clamp(Math.abs(scrollVelocity) * 0.15 * motionScale, 0, 0.2);
    const stretch = Math.max(scrollStretch, travel);
    const breathe = reduced ? 0 : Math.sin(seconds * 1.35) * 0.013;
    const scaleY = clamp(1 - squash * 0.055 + stretch * 0.32, 0.78, 1.24) * (1 + breathe);
    const scaleXZ = 1 / Math.sqrt(scaleY);
    // Hover reaction: a gentle pulse when the cursor nears BUBB.
    const hoverBoost = 1 + hover * 0.045;
    group.scale.set(targetRadius * scaleXZ * hoverBoost, targetRadius * scaleY * hoverBoost, targetRadius * scaleXZ * hoverBoost);
    // Subtle secondary lobe motion (left lobes lag, right lobes lead slightly).
    if (!reduced) {
      const pos = geometry.attributes.position as THREE.BufferAttribute;
      const arr = pos.array as Float32Array;
      const sL = Math.sin(seconds * 1.6);
      const sR = Math.sin(seconds * 1.6 + 1.3);
      const count = basePositions.length / 3;
      for (let i = 0; i < count; i += 1) {
        const offX = -0.045 * leftLag[i] * sL + 0.04 * rightLag[i] * sR;
        const offZ = 0.028 * leftLag[i] * sL + 0.022 * rightLag[i] * sR;
        // Design offsets are (offX, 0, offZ); world mapping is (x, z, y).
        arr[i * 3] = basePositions[i * 3] + offX;
        arr[i * 3 + 1] = basePositions[i * 3 + 1] + offZ;
        arr[i * 3 + 2] = basePositions[i * 3 + 2];
      }
    }
    // Character radius follows the target radius (settle with a wobble on stop).
    const radiusSpring = 1 - Math.exp(-dt * 7.5);
    characterRadius += (targetRadius - characterRadius) * radiusSpring;
    // Scroll velocity tracking.
    if (now - lastScrollAt > 55) targetScrollVelocity *= Math.exp(-dt * 5.5);
    scrollVelocity += (targetScrollVelocity - scrollVelocity) * (1 - Math.exp(-dt * 7.5));
    lastTargetScrollVelocity = targetScrollVelocity;
    // Bubbles.
    updateBubbles(now, dt);
    if (!positioned) {
      group.position.set(targetX + dragOffsetTarget.x - viewport.x / 2, viewport.y / 2 - targetY - dragOffsetTarget.y, 12);
      positioned = true;
      // Initial hero presentation: several bubbles already floating around BUBB,
      // placed on a ring just outside the silhouette so they are visible.
      const initialBubbleCount = reduced ? 4 : 10;
      for (let i = 0; i < initialBubbleCount; i += 1) spawnBubble();
      activeBubbles.forEach((b, i) => {
        b.maxLife += 3.2;
        b.life = -1.4;
        // Upper arc around BUBB so rising bubbles stay in frame and visible.
        const arcAngles = [80, 15, 145, 50, 115, -20, 180, 200];
        const angle = ((arcAngles[i % arcAngles.length] ?? 90) * Math.PI) / 180 + (Math.random() - 0.5) * 0.25;
        const ringR = characterRadius * (1.45 + Math.random() * 0.45);
        b.mesh.position.set(
          clamp(group.position.x + Math.cos(angle) * ringR * 1.3, -viewport.x / 2 + 36, viewport.x / 2 - 36),
          clamp(group.position.y + Math.sin(angle) * ringR * 1.05, -viewport.y / 2 + 36, viewport.y / 2 - 36),
          group.position.z + 140 + Math.random() * 80,
        );
      });
    }
    const renderX = group.position.x + viewport.x / 2;
    const renderY = viewport.y / 2 - group.position.y;
    hitTarget.style.width = `${characterRadius * 2.2}px`;
    hitTarget.style.height = `${characterRadius * 2.2}px`;
    hitTarget.style.left = `${renderX}px`;
    hitTarget.style.top = `${renderY}px`;
    hitTarget.style.transform = 'translate(-50%,-50%)';
    positionBubble(renderX, renderY, characterRadius);
    if (fallbackWrap && fallbackSvg) {
      fallbackWrap.style.left = `${renderX}px`;
      fallbackWrap.style.top = `${renderY}px`;
      fallbackWrap.style.width = `${characterRadius * 2.55}px`;
      fallbackWrap.style.height = `${characterRadius * 2.7}px`;
      fallbackWrap.style.setProperty('--fallback-tilt-x', `${-lookY * 42}deg`);
      fallbackWrap.style.setProperty('--fallback-tilt-y', `${lookX * 44}deg`);
      fallbackWrap.style.setProperty('--eye-x', `${lookX * 22}px`);
      fallbackWrap.style.setProperty('--eye-y', `${lookY * 13}px`);
      fallbackWrap.style.setProperty('--fallback-float', `${floatY * motionScale}px`);
    }
  }

  function createFallbackGuide() {
    if (fallbackWrap) return;
    document.documentElement.classList.add('jelly-webgl-fallback');
    fallbackWrap = document.createElement('span');
    fallbackWrap.className = 'jelly-guide-fallback-wrap';
    fallbackWrap.setAttribute('aria-hidden', 'true');
    fallbackSvg = heroSvg!.cloneNode(true) as SVGSVGElement;
    fallbackSvg.classList.add('jelly-guide-fallback');
    fallbackWrap.append(fallbackSvg);
    layer!.append(fallbackWrap);
    hitTarget.tabIndex = 0;
  }

  function releaseRenderer() {
    renderer?.dispose();
    renderer = undefined;
    canvas?.remove();
    canvas = undefined;
    pmrem?.dispose();
    pmrem = undefined;
    scene.environment?.dispose();
    scene.environment = null;
  }

  function verifyRenderedPixels() {
    if (checkedHero || !renderer) return;
    // Sample the screen position of BUBB (renderY is measured from the top),
    // scanning a small neighborhood because the guide point may fall between
    // the body and the face.
    const renderX = group.position.x + viewport.x / 2;
    const renderY = viewport.y / 2 - group.position.y;
    const ctx = renderer.getContext();
    const x = clamp(Math.round(renderX * renderer.getPixelRatio()), 0, renderer.domElement.width - 1);
    const y = clamp(Math.round((viewport.y - renderY) * renderer.getPixelRatio()), 0, renderer.domElement.height - 1);
    let found = false;
    outer:
    for (let dy = -4; dy <= 4; dy += 1) {
      for (let dx = -4; dx <= 4; dx += 1) {
        const px = clamp(x + dx, 0, renderer.domElement.width - 1);
        const py = clamp(y + dy, 0, renderer.domElement.height - 1);
        const pixels = new Uint8Array(4);
        try {
          ctx.readPixels(px, py, 1, 1, ctx.RGBA, ctx.UNSIGNED_BYTE, pixels);
        } catch {
          continue;
        }
        if (pixels[3] > 200 && pixels[0] + pixels[1] + pixels[2] > 70) {
          found = true;
          break outer;
        }
      }
    }
    checkedHero = true;
    if (found) {
      document.documentElement.classList.add('jelly-world-ready');
      heroButton!.tabIndex = -1;
      heroButton!.setAttribute('aria-hidden', 'true');
      hitTarget.tabIndex = 0;
    } else {
      console.warn('The 3D jelly did not produce visible pixels; using the illustrated companion.');
      releaseRenderer();
      createFallbackGuide();
    }
  }

  try {
    canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    layer.prepend(canvas);
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: window.devicePixelRatio <= 1.5, powerPreference: 'high-performance' });
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.035).texture;
    resize();
  } catch (error) {
    canvas?.remove();
    renderer?.dispose();
    pmrem?.dispose();
    renderer = undefined;
    console.warn('The 3D jelly could not start; using its illustrated guide.', error);
    createFallbackGuide();
  }

  function animate(now: number) {
    frame = window.requestAnimationFrame(animate);
    if (document.hidden) return;
    const frameRate = reduceMotion ? 30 : viewport.x < 760 ? 30 : 60;
    const frameInterval = 1000 / frameRate;
    if (lastFrame && now - lastFrame < frameInterval) return;
    const elapsed = lastFrame ? now - lastFrame : frameInterval;
    if (renderer && lastFrame) {
      const pixelLimit = Math.min(window.devicePixelRatio || 1, viewport.x < 760 ? 1.15 : 1.55);
      if (elapsed > frameInterval * 1.45) {
        slowFrames += 1;
        fastFrames = 0;
        if (slowFrames >= 8 && renderScale > 0.82) {
          renderScale = Math.max(0.82, renderScale * 0.88);
          slowFrames = 0;
          resize();
        }
      } else if (elapsed < frameInterval * 1.12) {
        fastFrames += 1;
        slowFrames = 0;
        if (fastFrames >= 100 && renderScale < pixelLimit) {
          renderScale = Math.min(pixelLimit, renderScale + 0.06);
          fastFrames = 0;
          resize();
        }
      }
    }
    const delta = lastFrame ? Math.min((now - lastFrame) / 1000, 0.05) : 1 / 60;
    lastFrame = now;
    updateGuideVisuals(now, delta);
    if (renderer) {
      renderer.render(scene, camera);
      verifyRenderedPixels();
    }
  }

  window.addEventListener('resize', resize, { passive: true, signal });
  window.addEventListener('pagehide', () => {
    window.cancelAnimationFrame(frame);
    window.clearTimeout(bubbleTimer);
    window.clearTimeout(scrollEndTimer);
    document.documentElement.classList.remove('jelly-world-scrolling');
    window.clearTimeout(expressionTimer);
    cleanup.abort();
    renderer?.dispose();
    pmrem?.dispose();
    scene.environment?.dispose();
    geometry.dispose();
    eyeGeometry.dispose();
    glintGeometry.dispose();
    smile.geometry.dispose();
    openMouth.geometry.dispose();
    bodyMaterial.dispose();
    eyeMaterial.dispose();
    glintMaterial.dispose();
    mouthMaterial.dispose();
    blushGeometry.dispose();
    blushMaterial.dispose();
    bubbleGeometryMesh.dispose();
    bubblePool.forEach((b) => (b.mesh.material as THREE.Material).dispose());
    bubbleMaterial.dispose();
    document.documentElement.classList.remove('jelly-world-ready', 'jelly-webgl-fallback');
  }, { once: true });

  resize();
  frame = window.requestAnimationFrame(animate);
}


