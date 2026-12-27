// Runs before the game, only inside the Android app.
Object.defineProperty(navigator, 'standalone', { value: true }); // always full screen, so the game hides its own fullscreen button
window.magpieBack = () => {
  const open = [...document.querySelectorAll('dialog[open]')].pop(); if (document.body.dataset.mode === 'title' && !open) return 'out';
  (open ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape', bubbles: true, cancelable: true })); if (open?.open && open.id !== 'pause') open.close(); return 'in';
};
const click = HTMLAnchorElement.prototype.click;
HTMLAnchorElement.prototype.click = function () { if (this.download && this.href.startsWith('blob:')) fetch(this.href).then((r) => r.text()).then((t) => MagpieApp.save(this.download, t)); else click.call(this); };
