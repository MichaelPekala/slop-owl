// A hidden page that holds the detector, because service workers can't keep it loaded.
const results = new Map();
let active = 0;
let idle = setTimeout(() => window.close(), 180000);
// Load the detector now so it is ready by the time the first picture arrives.
Detector.start().catch(() => {});

async function check(url) {
  const blob = await ImageChecks.load(url);
  return {
    url, checked: true,
    label: ImageChecks.label(await blob.arrayBuffer()),
    score: await Detector.score(blob)
  };
}

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (message.target !== 'offscreen') return;
  clearTimeout(idle);
  active++;
  const {url} = message;
  if (!results.has(url)) results.set(url, check(url));
  results.get(url).catch(error => {
    results.delete(url);
    console.warn('Slop Owl could not check', url, error);
    return {url, checked: false};
  }).then(result => {
    reply(result);
    // Free the memory once nobody has needed the detector for a few minutes.
    if (!--active) idle = setTimeout(() => window.close(), 180000);
  });
  return true;
});
