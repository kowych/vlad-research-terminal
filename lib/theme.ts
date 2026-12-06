export const THEME_KEY = "muklanovich-theme";

// Inline <head> script for both root layouts: sets the theme while the HTML is parsed, before the first paint,
// with the same rule as ThemeToggle (saved choice, otherwise the system preference, otherwise dark).
export const themeScript = `(function(){var d=document.documentElement,t;try{t=localStorage.getItem(${JSON.stringify(THEME_KEY)})}catch(e){}if(t!=="dark"&&t!=="light")t=window.matchMedia&&matchMedia("(prefers-color-scheme: light)").matches?"light":"dark";d.dataset.theme=t;d.style.colorScheme=t})()`;
