/* Load distant gallery media near the viewport on mobile; desktop keeps native lazy loading. */
(() => {
  const images = [...document.querySelectorAll('img[data-deferred-src]')];
  if (!images.length) return;
  const mobile = matchMedia('(max-width: 768px)');
  let observer = null;
  function load(img) {
    if (!img.dataset.deferredSrc) return;
    if (img.parentElement?.tagName === 'PICTURE') {
      for (const source of img.parentElement.querySelectorAll('source[data-deferred-srcset]')) {
        source.srcset = source.dataset.deferredSrcset;
        delete source.dataset.deferredSrcset;
      }
    }
    img.src = img.dataset.deferredSrc;
    delete img.dataset.deferredSrc;
    observer?.unobserve(img);
  }
  function configure() {
    observer?.disconnect();
    if (!mobile.matches || !('IntersectionObserver' in window)) {
      for (const img of images) load(img);
      return;
    }
    observer = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) load(entry.target);
    }, {rootMargin:'320px 0px'});
    for (const img of images) if (img.dataset.deferredSrc) observer.observe(img);
  }
  configure();
  mobile.addEventListener?.('change', configure);
})();
