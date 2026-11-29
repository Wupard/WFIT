const themeToggle = document.querySelector('.theme-toggle');
const root = document.documentElement;
const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');

function syncThemeToggle() {
  const isDark = root.dataset.theme ? root.dataset.theme === 'dark' : systemTheme.matches;
  themeToggle.setAttribute('aria-pressed', String(isDark));
  themeToggle.title = isDark ? 'Açık temaya geç' : 'Koyu temaya geç';
  document.querySelector('meta[name="theme-color"]').content = isDark ? '#121813' : '#f7f8f3';
}

themeToggle.addEventListener('click', () => {
  const theme = themeToggle.getAttribute('aria-pressed') === 'true' ? 'light' : 'dark';
  root.dataset.theme = theme;
  try {
    localStorage.setItem('wupard-hub-theme', theme);
  } catch {}
  syncThemeToggle();
});
systemTheme.addEventListener('change', syncThemeToggle);
syncThemeToggle();
themeToggle.hidden = false;

if ('IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const reveal = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('arrived');
      reveal.unobserve(entry.target);
    }
  }, { rootMargin: '0px 0px -8% 0px' });

  document.querySelectorAll('[data-reveal]').forEach(section => {
    if (section.getBoundingClientRect().top >= window.innerHeight) reveal.observe(section);
  });
}
