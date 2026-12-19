// Image URLs, downloads and metadata labels. Shared by the page script, worker and extension pages.
const ImageChecks = (() => {
  const allowed = new Set(['m.media-amazon.com', 'images-na.ssl-images-amazon.com',
    'images-eu.ssl-images-amazon.com']);

  function safeURL(input, base) {
    try {
      const url = new URL(input, base);
      // Amazon sometimes serves pictures through trial addresses such as
      // /images/W/TRIAL-NAME/images/S/... The usual address holds the same picture.
      url.pathname = url.pathname.replace(/^\/images\/W\/[^/]+(?=\/images\/)/, '');
      if (url.protocol !== 'https:' || !allowed.has(url.hostname) || url.port ||
          url.username || url.password || !/^\/images\/(?:I|P|S)\/(?:[\w.+%-]+\/)*[\w.+%,|()=-]+\.(jpe?g|png|webp|avif)$/i.test(url.pathname)) return null;
      return url.origin + url.pathname;
    } catch {
      return null;
    }
  }

  function label(bytes) {
    // Look for a DigitalSourceType property, not a generator name in a caption.
    const text = new TextDecoder('latin1').decode(bytes);
    const match = text.match(/\bDigitalSourceType\s*(?:=\s*["']|>\s*(?:<rdf:Bag>\s*<rdf:li>\s*)?|>\s*<rdf:Description\s+rdf:resource=["'])https?:\/\/cv\.iptc\.org\/newscodes\/digitalsourcetype\/(trainedAlgorithmicMedia|compositeWithTrainedAlgorithmicMedia)(?=["'<\s])/i);
    if (!match) return null;
    return /^composite/i.test(match[1]) ? 'edited' : 'generated';
  }

  async function fetchImage(url) {
    if (!safeURL(url)) throw Error('Unsupported image URL');
    const response = await fetch(url, {
      credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer',
      signal: AbortSignal.timeout(12000), cache: 'force-cache'
    });
    if (!response.ok || !/^image\/(jpeg|png|webp|avif)\b/i.test(response.headers.get('content-type'))) throw Error('Unavailable');
    const limit = 5 * 1024 * 1024;
    const reader = response.body.getReader();
    const chunks = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > limit) {
        await reader.cancel();
        throw Error('Too large');
      }
      chunks.push(value);
    }
    return new Blob(chunks, {type: response.headers.get('content-type')});
  }

  // A 1000 pixel copy is plenty for the detector and keeps downloads small.
  const sized = url => url.replace(/(\.[a-z]+)$/i, '._SL1000_$1');

  async function load(url) {
    url = safeURL(url);
    if (!url) throw Error('Unsupported image URL');
    try { return await fetchImage(sized(url)); }
    catch { return fetchImage(url); }
  }
  return { safeURL, label, load };
})();
