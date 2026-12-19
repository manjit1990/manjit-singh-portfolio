// Native controls and the poster also work if this script doesn't load.
const walkthrough = document.querySelector('.walkthrough');
const video = walkthrough.querySelector('video');
const playButton = walkthrough.querySelector('.play-demo');
const chapters = walkthrough.querySelector('.chapters');
const chapterButtons = [...chapters.querySelectorAll('button')];
const videoError = walkthrough.querySelector('.video-error');

function showCover() {
  video.controls = false;
  playButton.hidden = false;
  chapters.hidden = false;
}

// A static host can serve the MP4 but ignore byte ranges. For jumps outside
// the seekable range, load one local copy on demand and reuse it for replay.
let chapterSource;
let selection = 0;
const loading = document.createElement('p');
loading.setAttribute('role', 'status');
loading.hidden = true;
loading.textContent = 'Loading the selected chapter…';
walkthrough.append(loading);

async function loadChapterSource() {
  const response = await fetch(video.src);
  if (!response.ok) throw new Error('Demo unavailable');
  return URL.createObjectURL(await response.blob());
}

async function playChapter(start, fromCover = false) {
  const request = ++selection;
  videoError.hidden = true;
  loading.hidden = true;
  try {
    const ranges = video.seekable;
    if (start > 0 && !video.src.startsWith('blob:') &&
        (!ranges.length || ranges.end(ranges.length - 1) < start)) {
      if (!video.paused) video.pause();
      loading.hidden = false;
      chapterSource ??= loadChapterSource().catch(error => {
        chapterSource = null;
        throw error;
      });
      const url = await chapterSource;
      if (request !== selection) return;
      loading.hidden = true;
      video.src = url;
    }
    playButton.hidden = true;
    video.controls = true;
    if (fromCover) video.focus({ preventScroll: true });
    video.currentTime = start;
    await video.play();
  } catch (error) {
    if (request !== selection) return;
    loading.hidden = true;
    if (error.name !== 'AbortError') videoError.hidden = false;
  }
}

function markChapter() {
  const active = chapterButtons.filter(button => Number(button.dataset.start) <= video.currentTime).pop();
  for (const button of chapterButtons) {
    if (button === active) button.setAttribute('aria-current', 'step');
    else button.removeAttribute('aria-current');
  }
}

showCover();
markChapter();
playButton.addEventListener('click', () => playChapter(0, true));
chapterButtons.forEach(button => {
  button.addEventListener('click', () => playChapter(Number(button.dataset.start)));
});
video.addEventListener('timeupdate', markChapter);
video.addEventListener('ended', () => {
  showCover();
  video.load(); // Restore the poster for replay.
  markChapter();
});
video.addEventListener('error', () => { videoError.hidden = false; });

const filters = document.querySelector('.work-filters');
const grid = document.querySelector('.work-grid');
const count = document.querySelector('.work-count');
filters.hidden = false;
filters.addEventListener('click', event => {
  const selected = event.target.closest('button');
  if (!selected) return;
  const category = selected.dataset.filter;
  for (const button of filters.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button === selected));
  }
  grid.classList.toggle('filtered', category !== 'all');
  let visible = 0;
  for (const card of grid.children) {
    card.hidden = category !== 'all' && card.dataset.category !== category;
    if (!card.hidden) visible++;
  }
  count.textContent = visible === 1 ? '1 project shown' : visible + ' projects shown';
});

function setupGallery(media) {
  const slides = [...media.querySelectorAll('.study-images a')];
  if (slides.length < 2) return;
  const nav = document.createElement('div');
  nav.className = 'gallery-nav';
  nav.innerHTML = `
    <button type="button" aria-label="Previous screenshot">←</button>
    <span aria-live="polite"></span>
    <button type="button" aria-label="Next screenshot">→</button>`;
  const [prev, next] = nav.querySelectorAll('button');
  const position = nav.querySelector('span');
  media.append(nav);
  let current = 0;
  function show(index) {
    current = (index + slides.length) % slides.length;
    slides.forEach((slide, i) => { slide.hidden = i !== current; });
    position.textContent = (current + 1) + ' / ' + slides.length;
    position.setAttribute('aria-label', position.textContent + ' – ' + slides[current].querySelector('img').alt);
  }
  prev.addEventListener('click', () => show(current - 1));
  next.addEventListener('click', () => show(current + 1));
  show(0);
}

// Use real fragment links so case studies can be shared and opened from the homepage.
const reader = document.querySelector('.study-reader');
if (reader.showModal) {
  const closeButton = reader.querySelector('.reader-bar button');
  const studies = [...document.querySelectorAll('.study')];
  for (const study of studies) {
    setupGallery(study.querySelector('.study-media'));
    reader.append(study);
  }
  function syncReader() {
    const study = studies.find(item => '#' + item.id === location.hash);
    if (!study) {
      if (reader.open) reader.close();
      return;
    }
    selection++;
    loading.hidden = true;
    if (!video.paused) video.pause();
    for (const item of studies) item.hidden = item !== study;
    reader.setAttribute('aria-labelledby', study.getAttribute('aria-labelledby'));
    if (!reader.open) reader.showModal();
    reader.scrollTop = 0;
  }
  closeButton.addEventListener('click', () => reader.close());
  reader.addEventListener('close', () => {
    if (!reader.open && studies.some(item => '#' + item.id === location.hash)) {
      history.replaceState(null, '', location.pathname + location.search);
    }
  });
  reader.addEventListener('click', event => {
    if (event.target !== reader) return;
    const box = reader.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom) reader.close();
  });
  reader.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    const nav = reader.querySelector('.study:not([hidden]) .gallery-nav');
    if (!nav) return;
    event.preventDefault();
    const button = event.key === 'ArrowLeft' ? nav.firstElementChild : nav.lastElementChild;
    button.focus({ preventScroll: true });
    button.click();
  });
  window.addEventListener('hashchange', syncReader);
  window.addEventListener('pageshow', syncReader);
  syncReader();
}
