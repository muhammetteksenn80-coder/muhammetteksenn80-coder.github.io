/* Ana sayfanın ve sahnelerin birlikte kullandığı küçük parçalar */
export const $ = s => document.querySelector(s);
export const ICON = {
  play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.6v14.8c0 1 1.1 1.6 2 1.1l11.6-7.4c.8-.5.8-1.7 0-2.2L9 3.5c-.9-.5-2 .1-2 1.1z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="4" width="5" height="16" rx="1.6"/><rect x="14" y="4" width="5" height="16" rx="1.6"/></svg>',
  stop: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="5" width="14" height="14" rx="3"/></svg>',
  star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.8l3 6.4 7 .9-5.1 4.8 1.3 6.9L12 17.4l-6.2 3.4 1.3-6.9L2 9.1l7-.9z"/></svg>',
  back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.5 4.2a1.6 1.6 0 0 0-2.3 0l-6.5 6.6a1.7 1.7 0 0 0 0 2.4l6.5 6.6a1.6 1.6 0 0 0 2.3-2.3L10.2 12l5.3-5.5a1.6 1.6 0 0 0 0-2.3z"/></svg>'
};
/* Tamamlanan görevler yalnızca bu cihazda tutulur */
export const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('fizik.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('fizik.' + k, JSON.stringify(v)); } catch { } }
};
