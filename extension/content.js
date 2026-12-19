(() => {
  const host = document.createElement('div');
  host.id = 'slop-owl-report';
  host.style.cssText = 'display:flow-root !important;width:auto !important;margin:0 0 14px !important;padding:0 !important';
  const ui = createReport(host, {
    loadRest
  });
  let current;
  let walked = '';

  // This script starts with the page, so the listing arrives in pieces.
  const loading = () => document.readyState === 'loading';
  const alive = () => !!chrome.runtime?.id;
  const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

  // Put the bar above the whole product area, so the pictures and title move down
  // together. Amazon redraws the page when a shopper picks another color or size,
  // so put the bar back if it goes missing.
  function mount() {
    let slot = document.querySelector('#ppd');
    if (!slot) {
      const title = document.querySelector(Listing.titleSelector);
      // Older layouts: the smallest block holding both the main picture and the title.
      const picture = document.querySelector('#landingImage, #imgBlkFront, #ebooksImgBlkFront, #main-image, #imageBlock_feature_div');
      // Wait for both while the page loads, so that the bar doesn't jump around.
      if (!title || (!picture && loading())) return;
      slot = title;
      while (slot.parentElement !== document.body && !(picture && slot.contains(picture))) slot = slot.parentElement;
    }
    if (host.nextElementSibling !== slot) slot.before(host);
  }

  function render() {
    const {data, images, done} = current;
    const running = current.running || loading();
    const results = data.urls.map(url => images.get(url)).filter(Boolean);
    // "again" means a finished answer is on screen and more pictures turned up later.
    ui.update(Listing.analyze(data, results), running && {done: results.length, total: data.urls.length, again: done});
  }

  // Until the page names the full-size files, only the main picture is worth checking.
  function nextPicture({data, images}) {
    const urls = loading() && !data.fullSize ? data.urls.slice(0, 1) : data.urls;
    return urls.find(url => !images.has(url));
  }

  async function checkPictures(scan) {
    scan.running = true;
    render();
    // Look each time because the listing can gain pictures during the scan.
    for (let url; current === scan && (url = nextPicture(scan));) {
      const result = await chrome.runtime.sendMessage({type:'checkImage', url}).catch(() => null);
      scan.images.set(url, result || {url, checked:false});
      if (current === scan) render();
    }
    scan.running = false;
    if (current !== scan) return;
    scan.done = !loading();
    render();
  }

  const identify = data => (document.querySelector('input#ASIN')?.value || location.pathname) + data.title;

  async function check() {
    const data = Listing.collect(document);
    if (!data) {
      if (loading()) return;
      host.remove();
      current = null;
      return;
    }
    mount();
    const id = identify(data);
    data.walked = walked === id;
    const state = JSON.stringify([data.walked, data.copy, data.urls, data.reviewCount, data.reviews.map(item => item.text)]);
    const arriving = current?.arriving;
    // While the page loads, the product number can turn up after the title. That is not a new product.
    if (!current || (current.id !== id && !arriving)) {
      current = {id, state, data, images: new Map(), done: false, arriving: loading()};
      return checkPictures(current);
    }
    if (current.state === state && !arriving) return;
    Object.assign(current, {id, state, data, arriving: loading()});
    if (current.running) return;
    if (nextPicture(current)) return checkPictures(current);
    current.done = !loading();
    render();
  }

  // Amazon adds description pictures and reviews only when a shopper gets near them.
  // Scroll down the page on request, as a shopper would, then return to the bar.
  async function loadRest() {
    let data;
    const look = () => data = Listing.collect(document) || data;
    // Amazon leaves empty or hidden review elements around the page. Use one that takes up space.
    const reviews = () => [...document.querySelectorAll(Listing.reviewsSelector)].find(node => node.getBoundingClientRect().height > 40);
    const jump = node => node?.scrollIntoView({block:'center', behavior:'instant'});
    host.scrollIntoView({block:'start', behavior:'instant'});
    const deadline = Date.now() + 30000;
    for (let waited = 0; waited < 16 && Date.now() < deadline;) {
      look();
      ui.walking(data?.described.length || 0);
      const reached = reviews()?.getBoundingClientRect().top < innerHeight;
      const ended = scrollY + innerHeight >= document.documentElement.scrollHeight - 5;
      if (waited || reached || ended) {
        if (data?.described.length && data.reviews.length) break;
        // Both can take seconds to arrive. Go back to whichever is missing.
        const missing = !data?.described.length && waited % 8 < 4 ?
          document.querySelector('[id^="aplus"], [id^="productDescription"]') : reviews();
        if (waited % 4 === 0) jump(missing);
        waited++;
      } else scrollBy({top: innerHeight * .7, behavior:'instant'});
      await pause(350);
    }
    look();
    if (data) walked = identify(data);
    // Don't wait for the pictures to be checked. The bar shows them one by one.
    check();
    ui.walking(null);
    ui.show();
    return !!data?.reviews.length;
  }

  chrome.runtime.onMessage.addListener((message, sender, reply) => {
    if (message.type !== 'show') return;
    if (current) ui.show();
    reply(!!current);
  });

  // Variants and reviews are often replaced without a page load. Throttle work
  // and reuse picture results while only the review list changes.
  let timer;
  const observer = new MutationObserver(() => {
    // Show the bar the moment the product area arrives, before there is anything to check.
    if (!current && loading() && !host.isConnected) {
      mount();
      if (host.isConnected) ui.update(Listing.analyze({copy:'', reviews:[], urls:[]}, []), {done:0, total:0});
    }
    if (timer) return;
    timer = setTimeout(() => {
      timer = null;
      if (alive()) check();
      else {
        observer.disconnect();
        host.remove();
      }
    }, loading() ? 200 : 700);
  });
  observer.observe(document, {subtree:true, childList:true, characterData:true, attributes:true,
    attributeFilter:['src','srcset','data-old-hires','data-a-dynamic-image','data-src','data-a-hires']});
  document.addEventListener('DOMContentLoaded', () => check());
  chrome.runtime.sendMessage({type:'warm'}).catch(() => {});
  check();
})();
