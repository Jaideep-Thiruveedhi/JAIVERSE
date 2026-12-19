import './style.css';

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

window.setTimeout(() => document.documentElement.classList.add('ready'), reduceMotion ? 0 : 680);

const topbar = document.querySelector<HTMLElement>('.topbar');
const meter = document.querySelector<HTMLElement>('.scroll-meter span');
const nav = document.querySelector<HTMLElement>('.nav-pill');
const menuButton = document.querySelector<HTMLButtonElement>('.menu-toggle');
const navLinks = [...document.querySelectorAll<HTMLAnchorElement>('.nav-link')];
const spatialSections = [...document.querySelectorAll<HTMLElement>('main section[id]')];
let spatialFrame = 0;
let lastSpatialTime = performance.now();
let lastSpatialY = window.scrollY;
let scrollMomentum = 0;

function updateSpatialLayers(now: number) {
  spatialFrame = 0;
  const dt = Math.max(0.016, Math.min((now - lastSpatialTime) / 1000, 0.1));
  const rawVelocity = (window.scrollY - lastSpatialY) / dt;
  const targetMomentum = Math.max(-1, Math.min(1, rawVelocity / 1400));
  scrollMomentum += (targetMomentum - scrollMomentum) * (1 - Math.exp(-dt * 8));
  document.documentElement.style.setProperty('--scroll-energy', Math.abs(scrollMomentum).toFixed(3));
  spatialSections.forEach((section) => {
    const rect = section.getBoundingClientRect();
    const progress = Math.max(0, Math.min(1, (window.innerHeight - rect.top) / (window.innerHeight + rect.height)));
    const depth = (0.5 - progress) * 24;
    section.style.setProperty('--section-progress', progress.toFixed(3));
    section.style.setProperty('--section-depth-bg', `${depth.toFixed(2)}px`);
    section.style.setProperty('--section-depth-mid', `${(depth * 0.58).toFixed(2)}px`);
    section.style.setProperty('--section-depth-front', `${(-depth * 0.34).toFixed(2)}px`);
    if (section.id === 'journey') section.style.setProperty('--timeline-fill', `${(progress * 100).toFixed(1)}%`);
  });
  lastSpatialY = window.scrollY;
  lastSpatialTime = now;
  if (Math.abs(scrollMomentum) > 0.008 || Math.abs(targetMomentum) > 0.008) spatialFrame = window.requestAnimationFrame(updateSpatialLayers);
}

function scheduleSpatialUpdate() {
  if (!spatialFrame) spatialFrame = window.requestAnimationFrame(updateSpatialLayers);
}

function updateScrollState() {
  const available = document.documentElement.scrollHeight - window.innerHeight;
  if (meter) meter.style.width = `${available > 0 ? (window.scrollY / available) * 100 : 0}%`;
  topbar?.classList.toggle('scrolled', window.scrollY > 26);
}

window.addEventListener('scroll', () => { updateScrollState(); scheduleSpatialUpdate(); }, { passive: true });
updateScrollState();
scheduleSpatialUpdate();

menuButton?.addEventListener('click', () => {
  const open = menuButton.getAttribute('aria-expanded') !== 'true';
  menuButton.setAttribute('aria-expanded', String(open));
  menuButton.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  nav?.classList.toggle('open', open);
});

function closeMenu(returnFocus = false) {
  if (menuButton?.getAttribute('aria-expanded') !== 'true') return;
  menuButton.setAttribute('aria-expanded', 'false');
  menuButton.setAttribute('aria-label', 'Open navigation');
  nav?.classList.remove('open');
  if (returnFocus) menuButton.focus();
}

document.addEventListener('click', (event) => {
  if (!nav?.classList.contains('open')) return;
  const target = event.target instanceof Element ? event.target : null;
  if (target && (target.closest('.topbar') || target.closest('.nav-pill'))) return;
  closeMenu();
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeMenu(true);
});

navLinks.forEach((link) => link.addEventListener('click', () => {
  nav?.classList.remove('open');
  menuButton?.setAttribute('aria-expanded', 'false');
  menuButton?.setAttribute('aria-label', 'Open navigation');
}));

const sectionObserver = new IntersectionObserver((entries) => {
  const candidates = entries.filter((entry) => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio);
  if (!candidates.length) return;
  const id = candidates[0].target.id;
  navLinks.forEach((link) => {
    const active = link.hash === `#${id}`;
    link.classList.toggle('active', active);
    link.setAttribute('aria-current', active ? 'location' : 'false');
  });
}, { rootMargin: '-26% 0px -58% 0px', threshold: [0, 0.1, 0.25, 0.5] });

spatialSections.forEach((section) => sectionObserver.observe(section));

// One project in focus at a time as the visitor scrolls through the workshop.
const projectCards = [...document.querySelectorAll<HTMLElement>('#projects .project')];
const projectObserver = new IntersectionObserver((entries) => {
  const active = entries.filter((entry) => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0]?.target;
  projectCards.forEach((card) => card.classList.toggle('project-active', card === active));
}, { rootMargin: '-28% 0px -42% 0px', threshold: [0, 0.1, 0.3, 0.6] });
projectCards.forEach((card) => projectObserver.observe(card));

if (!reduceMotion) {
  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        revealObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.14, rootMargin: '0px 0px -32px 0px' });
  document.querySelectorAll<HTMLElement>('.reveal').forEach((item) => revealObserver.observe(item));
} else {
  document.querySelectorAll('.reveal').forEach((item) => item.classList.add('visible'));
}

// Role carousel: native touch scrolling, pointer drag, arrow keys and direct dots.
const roleTrack = document.querySelector<HTMLElement>('.role-track');
const roleCards = [...document.querySelectorAll<HTMLElement>('.role-card')];
const dots = document.querySelector<HTMLElement>('.carousel-dots');
const count = document.querySelector<HTMLElement>('.carousel-count');
let activeRole = 0;

function cardStep() {
  if (!roleTrack || !roleCards[0]) return 0;
  const style = getComputedStyle(roleTrack);
  return roleCards[0].getBoundingClientRect().width + Number.parseFloat(style.gap || '15');
}

function setRole(index: number, scroll = true) {
  activeRole = (index + roleCards.length) % roleCards.length;
  roleCards.forEach((card, i) => {
    const active = i === activeRole;
    card.classList.toggle('active', active);
    card.setAttribute('aria-current', active ? 'true' : 'false');
  });
  if (count) count.innerHTML = `${String(activeRole + 1).padStart(2, '0')} <i>/</i> ${String(roleCards.length).padStart(2, '0')}`;
  dots?.querySelectorAll('button').forEach((dot, i) => {
    dot.classList.toggle('selected', i === activeRole);
    dot.setAttribute('aria-pressed', String(i === activeRole));
  });
  if (scroll && roleTrack) roleTrack.scrollTo({ left: cardStep() * activeRole, behavior: reduceMotion ? 'auto' : 'smooth' });
}

roleCards.forEach((card, i) => {
  const dot = document.createElement('button');
  dot.type = 'button';
  dot.setAttribute('aria-label', `Show ${card.dataset.role}`);
  dot.addEventListener('click', () => setRole(i));
  dots?.append(dot);
});

document.querySelector('.carousel-arrow.prev')?.addEventListener('click', () => setRole(activeRole - 1));
document.querySelector('.carousel-arrow.next')?.addEventListener('click', () => setRole(activeRole + 1));
roleTrack?.addEventListener('keydown', (event: KeyboardEvent) => {
  if (event.key === 'ArrowRight') { event.preventDefault(); setRole(activeRole + 1); }
  if (event.key === 'ArrowLeft') { event.preventDefault(); setRole(activeRole - 1); }
});
roleTrack?.addEventListener('scroll', () => {
  if (!roleTrack || roleTrack.classList.contains('dragging')) return;
  const nearest = Math.round(roleTrack.scrollLeft / Math.max(1, cardStep()));
  if (nearest !== activeRole) setRole(nearest, false);
}, { passive: true });

let dragStartX = 0;
let dragStartScroll = 0;
let dragging = false;
roleTrack?.addEventListener('pointerdown', (event: PointerEvent) => {
  if (event.pointerType === 'touch' || (event.target as HTMLElement).closest('button')) return;
  dragging = true;
  dragStartX = event.clientX;
  dragStartScroll = roleTrack.scrollLeft;
  roleTrack.classList.add('dragging');
  roleTrack.setPointerCapture(event.pointerId);
});
roleTrack?.addEventListener('pointermove', (event: PointerEvent) => {
  if (dragging) roleTrack.scrollLeft = dragStartScroll - (event.clientX - dragStartX);
});
const finishDrag = () => {
  if (!dragging) return;
  dragging = false;
  roleTrack?.classList.remove('dragging');
  if (roleTrack) setRole(Math.round(roleTrack.scrollLeft / Math.max(1, cardStep())), false);
};
roleTrack?.addEventListener('pointerup', finishDrag);
roleTrack?.addEventListener('pointercancel', finishDrag);

const splitButton = document.querySelector<HTMLButtonElement>('.recombine');
const constellation = document.querySelector<HTMLElement>('.constellation');
splitButton?.addEventListener('click', () => {
  if (!constellation) return;
  const merged = constellation.dataset.state === 'merged';
  constellation.dataset.state = merged ? 'spread' : 'merged';
  splitButton.setAttribute('aria-pressed', String(!merged));
  const label = splitButton.firstChild;
  if (label?.nodeType === Node.TEXT_NODE) label.textContent = merged ? 'Bring it back together ' : 'Let the interests unfold ';
});

document.querySelectorAll<HTMLDetailsElement>('.faq-list details').forEach((detail) => {
  detail.addEventListener('toggle', () => {
    if (!detail.open) return;
    document.querySelectorAll<HTMLDetailsElement>('.faq-list details').forEach((other) => {
      if (other !== detail) other.open = false;
    });
  });
});

// Tactile depth on the project previews: subtle enough to leave the layout still.
document.querySelectorAll<HTMLElement>('.project').forEach((card) => {
  card.addEventListener('pointermove', (event: PointerEvent) => {
    if (reduceMotion || event.pointerType === 'touch') return;
    const rect = card.getBoundingClientRect();
    const x = Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width) * 2 - 1));
    const y = Math.max(-1, Math.min(1, ((event.clientY - rect.top) / rect.height) * 2 - 1));
    card.style.setProperty('--project-tilt-x', `${-y * 4.5}deg`);
    card.style.setProperty('--project-tilt-y', `${x * 6}deg`);
    card.style.setProperty('--project-shift-x', `${-x * 4}px`);
    card.style.setProperty('--project-shift-y', `${-y * 4}px`);
  }, { passive: true });
  card.addEventListener('pointerleave', () => {
    card.style.setProperty('--project-tilt-x', '0deg');
    card.style.setProperty('--project-tilt-y', '0deg');
    card.style.setProperty('--project-shift-x', '0px');
    card.style.setProperty('--project-shift-y', '0px');
  }, { passive: true });
});


void import('./jelly.ts').then(({ createJellyWorld }) => createJellyWorld(reduceMotion));
