// Local, dependency-free lightbox. Never automatically request the original full-resolution file.
const galleryImages = [...document.querySelectorAll('.service-image img')];
let activeImages = [...galleryImages];
const lightbox = document.getElementById('lightbox');
let displayed = document.getElementById('lightbox-img');
const number = document.getElementById('lb-number');
const author = document.getElementById('lb-author');
const size = document.getElementById('lb-size');
const genre = document.getElementById('lb-genre');
const info = document.getElementById('lb-info');
const status = document.getElementById('lb-status');
const full = document.getElementById('lb-full');
const search = document.getElementById('genreSearch');
const dropdown = document.getElementById('genreDropdown');
const items = [...document.querySelectorAll('.genre-item')];
let currentIndex = 0, token = 0, prefetch = null, savedOverflow = '';
const absolute = url => new URL(url, document.baseURI).href;
const displayURL = img => absolute(img.dataset.displaySrc || img.currentSrc || img.src);
function showImage(image, animate = false) {
  image.id = 'lightbox-img';
  image.alt = activeImages[currentIndex]?.alt || 'Photography';
  displayed.replaceWith(image);
  displayed = image;
  if (animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return image.animate(
      [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }],
      { duration: 460, easing: 'ease-in' }
    ).finished.catch(() => {});
  }
}
function setStatus(message) { if(status) status.textContent=message; }
function makeImage(url) {
  const img = new Image();
  img.decoding = 'async';
  const ready = new Promise((resolve,reject)=>{
    img.onload=()=>resolve(img);
    img.onerror=()=>reject(new Error('Image did not load'));
  });
  img.src=url;
  // Prefetch failure is non-fatal and does not create an unhandled rejection.
  ready.catch(()=>{});
  return {url,img,ready};
}
function maybePrefetch(request, elapsed) {
  const connection = navigator.connection;
  if (elapsed>1500 || connection?.saveData || /(^|-)2g|3g/.test(connection?.effectiveType||'') || activeImages.length<2) return;
  const next = activeImages[(currentIndex+1)%activeImages.length];
  const url = displayURL(next);
  setTimeout(()=>{
    if(token!==request || !lightbox.classList.contains('active')) return;
    if(prefetch?.url!==url) prefetch=makeImage(url);
  },350);
}
function show(index) {
  if (!activeImages.length) return;
  currentIndex=(index+activeImages.length)%activeImages.length;
  const request = ++token;
  const card = activeImages[currentIndex];
  const lines=[...card.closest('.service-section').querySelectorAll('.service-content h3')].map(e=>e.textContent.trim());
  number.textContent=card.dataset.number||'';
  author.textContent=lines[1]||('Artist: '+(card.dataset.author||''));
  size.textContent=card.dataset.size||'';
  genre.textContent='';
  info.textContent=card.dataset.info||'';
  if(full) full.href=card.dataset.fullSrc||card.src;
  const preview=absolute(card.currentSrc || card.src);
  const url=displayURL(card);
  const start = performance.now();
  const candidate = prefetch?.url === url ? prefetch : makeImage(url);
  prefetch = null;
  const isCurrent = () => token === request && lightbox.classList.contains('active');
  setStatus('Loading photo…');
  const previewReady = preview === url ? Promise.resolve() : makeImage(preview).ready.then(img => {
    if (!isCurrent() || displayed.dataset.request === String(request)) return;
    img.dataset.request = String(request);
    return showImage(img, true);
  }).catch(() => {});
  candidate.ready.then(async img => {
    if (!isCurrent()) return;
    const previewShown = displayed.dataset.request === String(request);
    if (previewShown) await previewReady;
    if (!isCurrent()) return;
    img.dataset.request = String(request);
    showImage(img, !previewShown);
    setStatus('');
    maybePrefetch(request, performance.now() - start);
  }).catch(() => {
    if (isCurrent()) setStatus('Could not load the full preview. Select the photo again to retry.');
  });
}
function open(index) {
  if(index<0) return;
  if(!lightbox.classList.contains('active')) savedOverflow=document.body.style.overflow;
  lightbox.classList.add('active');
  document.body.style.overflow='hidden';
  show(index);
}
function close() {
  ++token; prefetch=null;
  lightbox.classList.remove('active');
  displayed.removeAttribute('src');
  setStatus('');
  document.body.style.overflow=savedOverflow;
}
galleryImages.forEach(img=>{
  img.tabIndex=0;
  img.addEventListener('click',()=>open(activeImages.indexOf(img)));
  img.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open(activeImages.indexOf(img));}});
  // One bounded retry for transient failures; retain native lazy loading.
  img.addEventListener('error',()=>{
    if(img.dataset.retried) return;
    img.dataset.retried='1';
    const retry=()=>{
      const u=new URL(img.currentSrc||img.src,document.baseURI);u.searchParams.set('retry','1');
      const source=img.parentElement?.querySelector('source');
      if(source && matchMedia(source.media).matches) source.srcset=u.href;
      else img.src=u.href;
    };
    if(navigator.onLine) setTimeout(retry,1200);
    else window.addEventListener('online',retry,{once:true});
  });
});
document.querySelector('.next').addEventListener('click',()=>show(currentIndex+1));
document.querySelector('.prev').addEventListener('click',()=>show(currentIndex-1));
document.querySelector('.close-btn').addEventListener('click',close);
lightbox.addEventListener('click',e=>{if(e.target===lightbox)close();});
document.addEventListener('keydown',e=>{
  if(!lightbox.classList.contains('active'))return;
  if(e.key==='Escape')close();
  if(e.key==='ArrowRight')show(currentIndex+1);
  if(e.key==='ArrowLeft')show(currentIndex-1);
});
function filter() {
  const query=search.value.trim().toLowerCase();
  items.forEach(item=>{item.style.display=item.textContent.toLowerCase().includes(query)?'block':'none';});
  activeImages=galleryImages.filter(img=>{
    const visible=!query||(img.dataset.genre||'').toLowerCase().split(',').some(g=>g.trim().includes(query));
    const section=img.closest('.service-section');
    section.classList.toggle('hide',!visible);
    section.style.display=visible?'flex':'none';
    return visible;
  });
  const result=document.getElementById('resultCount');
  if(result)result.textContent=activeImages.length+' images found';
}
search.addEventListener('input',filter);
search.addEventListener('focus',()=>dropdown.style.display='block');
document.addEventListener('click',e=>{if(!e.target.closest('.genre-filter'))dropdown.style.display='none';});
items.forEach(item=>item.addEventListener('click',()=>{
  const value=item.textContent.trim();
  search.value=value==='All Genres'?'':value;filter();dropdown.style.display='none';
}));
