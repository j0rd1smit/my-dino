// Small DOM helpers shared by the HUD, the games table and the games (#181: `el` was copied nine times).

/** A new element: el('button', 'round small', '<svg …>'). `cls` and `html` are left off when not given. */
export const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
