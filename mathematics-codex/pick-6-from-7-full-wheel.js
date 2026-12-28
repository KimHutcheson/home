// Stable fragment links for sections without an existing anchor.
(() => {
  const prefix = "pick-6-from-7-full-wheel";
  document.querySelectorAll('main h2, article h2').forEach((heading, index) => {
    if (!heading.id) heading.id = prefix + '-section-' + (index + 1);
  });
  if (location.hash.startsWith('#' + prefix + '-section-')) {
    document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }
})();
