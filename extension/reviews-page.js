// Reads the reviews on an Amazon review page the shopper opened, such as the 1-star list.
(() => {
  const host = document.createElement('div');
  host.id = 'slop-owl-report';
  host.style.cssText = 'display:flow-root !important;width:auto !important;margin:0 0 14px !important;padding:0 !important';
  const ui = createReport(host, {});
  let last;

  function check() {
    const reviews = Listing.readReviews(document);
    const list = document.querySelector('#cm_cr-review_list') || reviews[0]?.node.parentElement;
    if (!list) return;
    if (host.nextElementSibling !== list) list.before(host);
    const key = JSON.stringify(reviews.map(item => item.text));
    if (key === last) return;
    last = key;
    const title = document.querySelector('[data-hook="product-link"]')?.textContent || '';
    ui.update(Listing.analyzeReviews(reviews, title));
  }

  chrome.runtime.onMessage.addListener((message, sender, reply) => {
    if (message.type !== 'show') return;
    if (host.isConnected) ui.show();
    reply(host.isConnected);
  });

  // Amazon swaps the list in place when a shopper turns the page or picks a star rating.
  let timer;
  const observer = new MutationObserver(() => {
    timer ??= setTimeout(() => {
      timer = null;
      if (chrome.runtime?.id) check();
      else observer.disconnect();
    }, 700);
  });
  observer.observe(document.body, {subtree: true, childList: true});
  check();
})();
