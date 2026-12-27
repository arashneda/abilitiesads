/* Keep all gallery videos idle until a visitor chooses a preview. */
(() => {
  const selector = ".service-image > img, .service-image > .video-preview";
  const allMedia = Array.from(document.querySelectorAll(selector));
  let activeMedia = [...allMedia];
  const lightbox = document.getElementById("lightbox");
  const lightboxImg = document.getElementById("lightbox-img");
  const lightboxVideo = document.getElementById("lightbox-video");
  const closeBtn = lightbox.querySelector(".close-btn");
  const nextBtn = lightbox.querySelector(".next");
  const prevBtn = lightbox.querySelector(".prev");
  const genreSearch = document.getElementById("genreSearch");
  const dropdown = document.getElementById("genreDropdown");
  const items = [...dropdown.querySelectorAll(".genre-item")];
  const resultCount = document.getElementById("resultCount");
  let currentIndex = 0;
  let previousFocus = null;
  let previousOverflow = "";
  let isOpen = false;

  function resetVideo() {
    lightboxVideo.pause();
    lightboxVideo.removeAttribute("src");
    lightboxVideo.load();
    lightboxVideo.style.display = "none";
  }

  function showMedia(media) {
    if (!media) return;
    resetVideo();
    lightboxImg.removeAttribute("src");
    lightboxImg.style.display = "none";
    if (media.dataset.videoSrc) {
      // Only a deliberate opening (or deliberate next/previous navigation)
      // attaches an MP4 source; no gallery card has an eager video URL.
      lightboxVideo.src = media.dataset.videoSrc;
      lightboxVideo.style.display = "block";
      lightboxVideo.load();
      lightboxVideo.play().catch(() => { /* Native controls remain usable. */ });
    } else {
      lightboxImg.src = media.dataset.fullSrc || media.currentSrc || media.src;
      lightboxImg.alt = media.alt || "";
      lightboxImg.style.display = "block";
    }
    document.getElementById("lb-number").textContent = media.dataset.number || "";
    document.getElementById("lb-author").textContent = media.dataset.author ? "Artist: " + media.dataset.author : "";
    document.getElementById("lb-size").textContent = media.dataset.size || "";
    document.getElementById("lb-genre").textContent = media.dataset.genre || "";
    document.getElementById("lb-info").textContent = media.dataset.info || "";
  }

  function openLightbox(media) {
    const index = activeMedia.indexOf(media);
    if (index < 0) return;
    currentIndex = index;
    if (!isOpen) {
      previousFocus = document.activeElement;
      previousOverflow = document.body.style.overflow;
    }
    isOpen = true;
    lightbox.classList.add("active");
    lightbox.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    showMedia(activeMedia[currentIndex]);
    closeBtn.focus();
  }

  function step(delta) {
    if (!isOpen || !activeMedia.length) return;
    currentIndex = (currentIndex + delta + activeMedia.length) % activeMedia.length;
    showMedia(activeMedia[currentIndex]);
  }

  function closeLightbox() {
    if (!isOpen) return;
    isOpen = false;
    lightbox.classList.remove("active");
    lightbox.setAttribute("aria-hidden", "true");
    resetVideo();
    lightboxImg.removeAttribute("src");
    lightboxImg.style.display = "none";
    document.body.style.overflow = previousOverflow;
    if (previousFocus && previousFocus.isConnected) previousFocus.focus();
  }

  for (const media of allMedia) {
    media.addEventListener("click", () => openLightbox(media));
    if (media.tagName === "IMG") {
      media.tabIndex = 0;
      media.setAttribute("role", "button");
      media.setAttribute("aria-label", "Open " + (media.alt || "image"));
      media.addEventListener("keydown", event => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          openLightbox(media);
        }
      });
    }
  }
  closeBtn.addEventListener("click", closeLightbox);
  nextBtn.addEventListener("click", () => step(1));
  prevBtn.addEventListener("click", () => step(-1));
  lightbox.addEventListener("click", event => { if (event.target === lightbox) closeLightbox(); });
  document.addEventListener("keydown", event => {
    if (!isOpen) return;
    if (event.key === "Escape") closeLightbox();
    // Do not steal seeking keys from native video controls.
    if (event.target === lightboxVideo) return;
    if (event.key === "ArrowRight") step(1);
    if (event.key === "ArrowLeft") step(-1);
  });

  function applyFilter() {
    const query = genreSearch.value.trim().toLowerCase();
    for (const item of items) item.style.display = item.textContent.toLowerCase().includes(query) ? "block" : "none";
    activeMedia = allMedia.filter(media => {
      const match = !query || (media.dataset.genre || "").toLowerCase().split("|").some(genre => genre.trim().includes(query));
      const section = media.closest(".service-section");
      section.classList.toggle("hide", !match);
      section.style.display = match ? "flex" : "none";
      return match;
    });
    if (resultCount) resultCount.textContent = activeMedia.length + " media found";
  }
  genreSearch.addEventListener("input", applyFilter);
  genreSearch.addEventListener("focus", () => { dropdown.style.display = "block"; });
  document.addEventListener("click", event => { if (!event.target.closest(".genre-filter")) dropdown.style.display = "none"; });
  for (const item of items) item.addEventListener("click", () => {
    genreSearch.value = item.textContent.trim();
    applyFilter();
    dropdown.style.display = "none";
  });
})();
