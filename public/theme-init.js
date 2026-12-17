(function () {
  // One design: Neon Volt, dark only. An older saved design (spruce, slush) or light mode is ignored.
  try {
    if (localStorage.getItem('hireflow:v4:theme-mode') === 'light') {
      localStorage.setItem('hireflow:v4:theme-mode', 'dark');
    }
  } catch (e) {}
  document.documentElement.setAttribute('data-design', 'neon-volt');
  document.documentElement.setAttribute('data-theme', 'dark');
  document.documentElement.style.colorScheme = 'dark';
})();
