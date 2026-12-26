// The part of the window the game draws in, and the player's display settings that shape it. In a window the picture fills everything; in fullscreen on a wide screen it can have black bars at the sides.
const BARS = { wide: 3 / 2, thin: 16 / 10, none: Infinity }, fullMode = matchMedia('(display-mode: fullscreen)'), appMode = matchMedia('(display-mode: standalone)');
/** Covers the game's own button, a page that puts the game's frame in fullscreen (itch.io), F11, and the game opened from a phone's home screen. */
const isFull = () => fullMode.matches || appMode.matches || !!document.fullscreenElement || (innerWidth >= screen.width - 1 && innerHeight >= screen.height - 1);

/** w, h: size of the picture. x: width of one side bar. lens: the screen shape the camera angle is chosen for. bars: which side bars. wide: the player's own view angle, 1 is normal.
 *  small: a phone-sized screen, which has its own layout and no side bars. fit: frame each table to fit in `free`, the part of the picture the buttons leave open. */
export const view = { w: innerWidth, h: innerHeight, x: 0, lens: innerWidth / innerHeight, bars: 'wide', wide: 1, small: false, tall: false, fit: false, free: { x: 0, y: 0, w: 1, h: 1 },
  measure() {
    const W = innerWidth, H = innerHeight; if (!W || !H) return false; this.small = Math.min(W, H) < 520 || W < 620; this.tall = W < H * 1.1; this.fit = this.small || W < H;
    const shape = BARS[this.bars] ?? BARS.wide, box = !this.small && isFull() && W / H > shape + 0.02;
    this.h = H; this.w = box ? Math.round(H * shape) : W; this.x = (W - this.w) / 2; this.lens = box ? Math.min(W / H, 16 / 9) : W / H;
    const root = document.documentElement; root.classList.toggle('boxed', box); root.classList.toggle('small', this.small); root.classList.toggle('tall', this.tall); root.classList.toggle('flat', !this.tall); root.style.setProperty('--bar', this.x + 'px'); return true;
  },
  watch(fn) { addEventListener('resize', fn); document.addEventListener('fullscreenchange', fn); fullMode.addEventListener('change', fn); },
  /** on: is it fullscreen now. can: may the game's own button change it; a page around the game or F11 has to undo its own fullscreen. app: opened from the home screen. */
  full() { const own = !!document.fullscreenElement, on = isFull(); return { on, can: own || (!on && !!document.fullscreenEnabled), app: appMode.matches || !!navigator.standalone }; },
  async toggleFull() {
    if (document.fullscreenElement) return document.exitFullscreen();
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); try { await navigator.keyboard?.lock?.(['Escape']); } catch { /* then Esc leaves fullscreen as usual, and P pauses */ }
  },
};
