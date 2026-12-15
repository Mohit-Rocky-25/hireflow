(function () {
  try {
    var phone = typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(max-width: 767px)').matches;
    var d = localStorage.getItem('hireflow:v4:design') || (phone ? 'spruce' : 'neon-volt');
    var m = localStorage.getItem('hireflow:v4:theme-mode') || 'dark';
    var t = 'dark';
    if (d === 'spruce') {
      t = m === 'light' ? 'light' : 'dark';
    } else {
      d = 'neon-volt';
      t = 'dark';
      if (localStorage.getItem('hireflow:v4:theme-mode') === 'light') {
        localStorage.setItem('hireflow:v4:theme-mode', 'dark');
      }
    }
    document.documentElement.setAttribute('data-design', d);
    document.documentElement.setAttribute('data-theme', t);
    document.documentElement.style.colorScheme = t;
  } catch (e) {}
})();
