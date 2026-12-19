importScripts('images.js');

let opening;
function openDetector() {
  opening ??= (async () => {
    if (await chrome.offscreen.hasDocument()) return;
    await chrome.offscreen.createDocument({
      url: 'offscreen.html', reasons: ['BLOBS'],
      justification: 'Decode product pictures and check them for signs of AI on this computer.'
    });
  })().finally(() => { opening = null; });
  return opening;
}

async function checkImage(input) {
  const url = ImageChecks.safeURL(input);
  // The hidden page closes when idle, so it may disappear just before a message. Try twice.
  for (let attempt = 0; url && attempt < 2; attempt++) {
    try {
      await openDetector();
      const result = await chrome.runtime.sendMessage({target:'offscreen', url});
      if (result) return result;
    } catch (error) { console.warn('Slop Owl detector', error); }
  }
  return {url: input, checked: false};
}

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (!sender.tab) return;
  if (message.type === 'warm') openDetector().catch(() => {});
  if (message.type === 'checkImage') {
    checkImage(message.url).then(reply);
    return true;
  }
});

chrome.action.onClicked.addListener(async tab => {
  try {
    if (await chrome.tabs.sendMessage(tab.id, {type: 'show'})) return;
  } catch {
    // No content script on this tab, e.g. a listing opened before installation.
  }
  chrome.tabs.create({url: chrome.runtime.getURL('help.html')});
});
