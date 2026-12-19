const Listing = (() => {
  const normalize = value => (value || '').replace(/[‐‑–]/g, '-').replace(/\s+/g, ' ').trim();
  const titleSelector = '#productTitle, #ebooksProductTitle, #title > span.a-size-large';
  const reviewsSelector = '#customer-reviews_feature_div, #reviewsMedley, #customerReviews, #customer-reviews, #reviews';
  // Amazon keeps styles and scripts inside descriptions and reviews. Skip those.
  const reviewLimit = 30;
  function read(node) {
    if (!node) return '';
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode: item => /^(?:SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(item.nodeName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT
    });
    let text = '';
    while (walker.nextNode()) text += walker.currentNode.nodeType === 3 ? walker.currentNode.data : ' ';
    return normalize(text);
  }
  const made = /\b(?:AI[- ](?:generated|created|written|illustrated|assisted|produced|drawn|made|art(?:work)?|slop)|(?:generated|created|made|illustrated|written|drawn|produced|designed)\s+(?:entirely |partly |in part )?(?:by|with|using)\s+(?:(?:an?|generative)\s+)?(?:AI|artificial intelligence|Midjourney|ChatGPT|DALL[· -]?E|stable diffusion)|(?:used|uses) (?:generative )?AI to (?:create|write|generate|draw|illustrate))\b/i;
  // Looser wording that buyers use. In a seller's text it usually describes a product feature.
  const complaint = new RegExp(made.source + /|\bAI[- ](?:garbage|junk|trash|nonsense|crap|images?|pictures?|drawings?|illustrations?|writing)\b|\b(?:looks?|seems?|is|are|was|were|it['’]s|clearly|obviously|definitely) (?:like )?(?:all |purely |just |clearly |obviously |definitely |made by |done by |from )*(?:AI|artificial intelligence)(?=[.,!;)]|$| (?:and|but|because)\b)/.source, 'i');
  // On a book or gadget about AI, the words alone don't show how it was made.
  const aboutAI = /\b(?:AI|artificial intelligence|ChatGPT|Midjourney|stable diffusion|generative)\b/i;
  const prompt = /\b(?:as an AI language model|here(?:'s| is) (?:your|the|an?) (?:optimized |revised |new )?(?:Amazon )?product description|negative prompt\s*:)|\[(?:insert|add) (?:product|brand|author) name(?: here)?\]|--ar \d+:\d+\s+--(?:v|stylize)\b/i;
  const issue = /\b(?:extra (?:fingers|limbs|legs|arms|paws)|too many fingers|(?:garbled|gibberish|nonsensical|unreadable) (?:words|text|lettering)|(?:identical|repeated|duplicate|blurry|pixelated) (?:pages|illustrations|images|prints)|(?:nothing|doesn['’]t look|looks? nothing) like (?:the )?(?:pictures?|photos?|listing))\b/i;

  function excerpt(text, pattern) {
    for (const match of text.matchAll(new RegExp(pattern, 'gi'))) {
      const before = text.slice(0, match.index).split(/[.!?;]/).pop().slice(-75);
      const after = text.slice(match.index + match[0].length, match.index + match[0].length + 45);
      if (/\b(?:no|never|not|none|without|zero|isn['’]t|wasn['’]t|aren['’]t|don['’]t|didn['’]t|isn’t|avoid|free of|detect|against|how to|guide to)\b[^,]{0,52}$/i.test(before)
          || /^[- ]free\b|^\s+(?:was |were |is |are )?(?:not used|never used|absent|prohibited)\b|^[^.!?]{0,40}\?/.test(after)) continue;
      const start = Math.max(0, match.index - 62);
      const end = match.index + match[0].length + 82;
      return (start ? '…' : '') + text.slice(start, end).trim() + (end < text.length ? '…' : '');
    }
    return '';
  }

  // Pictures beside the title come first, then those in the description further down.
  function pictures(root) {
    const urls = new Set();
    const main = '#landingImage, #imgBlkFront, #ebooksImgBlkFront, #main-image, #imgTagWrapperId img, #main-image-container img, #imageBlock img, #imageBlock_feature_div img, #imageBlockNew_feature_div img, #imageGallery img, #image-block img, #image-block-row img, #ivLargeImage img, #imageBlockContainer img, [data-csa-c-content-id="imageBlock"] img';
    const thumbs = '#altImages img, #imageBlockThumbs img, #image-thumbs img, .imageThumbnail img';

    // Drop Amazon's size codes so every copy of a picture counts once.
    function original(value) {
      const url = ImageChecks.safeURL((value || '').trim(), 'https://www.amazon.com');
      return url && url.replace(/\._[^/]+?_(?=\.[a-z0-9]+$)/i, '');
    }

    // Thumbnails are separate, smaller files. The page's own gallery data names the
    // full-size file for each, which the detector can judge better.
    const full = new Map();
    for (const script of root.querySelectorAll('script:not([src])')) {
      if (!script.textContent.includes('"hiRes"')) continue;
      for (const [entry] of script.textContent.matchAll(/\{"hiRes":[^{}]*/g)) {
        const [, best] = entry.match(/"hiRes":"([^"]+)"/) || entry.match(/"large":"([^"]+)"/) || [];
        for (const [, file] of entry.matchAll(/"(?:thumb|large)":"([^"]+)"/g)) {
          if (original(file) && original(best)) full.set(original(file), original(best));
        }
      }
    }

    function add(value) {
      const url = original(value);
      if (!url) return false;
      if (urls.size < 12) urls.add(full.get(url) || url);
      return true;
    }

    function candidate(img) {
      if (img.closest('.videoThumbnail, .a-button-video, .video-block, [data-video-url], #sims-consolidated-1_feature_div, #sp_detail')) return;
      let dynamic = [];
      try {
        dynamic = Object.entries(JSON.parse(img.getAttribute('data-a-dynamic-image') || '{}'))
          .sort((a,b) => b[1][0] - a[1][0]).map(([url]) => url);
      } catch { /* A broken dynamic-image map should not hide the src. */ }
      const srcset = (img.getAttribute('srcset') || '').split(/,\s+(?=https?:|\/\/)/)
        .map(part => part.trim().split(/\s+/)[0]).reverse();
      for (const src of [img.getAttribute('data-old-hires'), ...dynamic, img.currentSrc, img.src,
        img.getAttribute('data-src'), img.getAttribute('data-a-hires'), ...srcset]) {
        if (add(src)) return;
      }
    }
    // Amazon often renders the thumbnail strip before the full-size image.
    for (const img of root.querySelectorAll(main)) if (!img.matches(thumbs)) candidate(img);
    for (const img of root.querySelectorAll(thumbs)) {
      // The thumbnail and its full-size picture share a position, such as "itemNo2".
      const position = img.closest('[class*="itemNo"]')?.className.match(/\bitemNo\d+\b/)?.[0];
      const large = position && root.querySelector('#main-image-container .' + position + ' img[data-old-hires]');
      if (!large || !original(large.getAttribute('data-old-hires'))) candidate(img);
    }

    if (!urls.size) {
      for (const meta of root.querySelectorAll('meta[property="og:image"], link[rel="image_src"]')) {
        add(meta.content || meta.href);
      }
      for (const script of root.querySelectorAll('script[type="application/ld+json"]')) {
        try {
          const json = JSON.parse(script.textContent);
          for (const item of [json].flat().flatMap(obj => obj['@graph'] || obj)) {
            if (![item['@type']].flat().includes('Product')) continue;
            for (const img of [item.image].flat()) add(typeof img === 'string' ? img : img?.url || img?.contentUrl);
          }
        } catch { /* Ignore nonstandard structured data. */ }
      }
    }
    if (!urls.size) {
      // Last fallback for unrecognized layouts. Avoid ads and recommendations.
      const title = read(root.querySelector('#productTitle, #ebooksProductTitle')).toLowerCase();
      for (const img of root.querySelectorAll('img[alt]')) {
        if (title.length >= 15 && img.alt.toLowerCase().includes(title.slice(0, 45))) candidate(img);
      }
    }

    const described = new Set();
    function describe(img) {
      const later = original(img.getAttribute('data-src'));
      const now = original(img.currentSrc || img.src);
      // Until the real picture arrives, the natural size is that of a small placeholder.
      const width = parseInt(img.getAttribute('width')) || (!later || later === now ? img.naturalWidth : 0);
      if (width > 1 && width < 150) return;
      const url = later || now;
      if (url && !urls.has(url) && described.size < 20) described.add(url);
    }
    // Amazon has several description layouts. The file address also gives these pictures away.
    const below = '[id*="aplus" i] img, [class*="aplus" i] img, [id*="brandstory" i] img, [id^="productDescription"] img, [id^="bookDescription"] img, img[src*="/aplus-media"], img[data-src*="/aplus-media"]';
    for (const img of root.querySelectorAll(below)) {
      // Skip comparison tables and links that show other products.
      if (!img.closest('[class*="comparison"], a[href*="/dp/"], a[href*="/gp/product/"]')) describe(img);
    }
    // For layouts we don't know: any large picture below the product area that isn't a
    // link, an advert or part of the reviews. Other products are always links.
    const top = root.querySelector('#ppd');
    for (const img of top ? root.querySelectorAll('img') : []) {
      if (!(top.compareDocumentPosition(img) & Node.DOCUMENT_POSITION_FOLLOWING) || top.contains(img) || img.matches(below)) continue;
      if (img.closest('a[href], [data-hook], [data-asin], [id*="review" i], [id*="customer" i], [id*="author" i], [id*="sponsored" i], [id^="sp_"], [id^="ad"], [id*="video" i], [class*="video" i], [id^="nav"], footer, #rhf, #slop-owl-report')) continue;
      if (img.getAttribute('data-src') || (img.naturalWidth >= 300 && img.clientWidth >= 200)) describe(img);
    }
    return {urls: [...urls, ...described], described: [...described], fullSize: full.size > 0};
  }

  // Only reads reviews already on the page. Complaints are most likely in the lowest
  // ratings, so those come first and the rest are dropped past the limit.
  function readReviews(root) {
    const reviews = new Map();
    const outer = '[data-hook="review"], [data-hook="mobley-review-content"], [id^="customer_review"]';
    for (const node of root.querySelectorAll(outer + ', [data-hook="review-body"], .review-text-content, #cm-cr-dp-review-list .review-text')) {
      // Use the outer review once, even when several selectors match inside it. Amazon also
      // keeps a hidden second copy of some reviews for its photo viewer.
      if (node.parentElement?.closest(outer + ', [data-hook="review-body"], .a-popover-preload')) continue;
      const heading = read(node.querySelector('[data-hook="review-title"], [data-hook="reviewTitle"], .review-title')).replace(/^\d(?:\.\d)? out of 5 stars\s*/i, '');
      const body = node.querySelector('[data-hook="review-body"], [data-hook="reviewText"], [data-hook="reviewTextContainer"], .review-text') ||
        (node.matches(outer) && heading ? null : node);
      const text = [heading, read(body).replace(/(?:Brief|Full) content visible, double tap to read (?:full|brief) content\.?\s*/gi, '')].filter(Boolean).join('. ').slice(0, 5000);
      const rating = read(node.querySelector('[data-hook*="review-star-rating"], [data-hook="review-title"], [data-hook="reviewTitle"], .review-rating'));
      const stars = +rating.match(/(\d)(?:[.,]\d)? out of 5/i)?.[1] || 3;
      if (text && !reviews.has(text)) reviews.set(text, {text, node, stars});
    }
    return [...reviews.values()].sort((a, b) => a.stars - b.stars).slice(0, reviewLimit);
  }

  function collect(root) {
    const title = root.querySelector(titleSelector);
    if (!read(title)) return null;
    const fields = [title, ...root.querySelectorAll('#feature-bullets li, #productFactsDesktopExpander, #productFactsDesktop_feature_div, #productOverview_feature_div, #productDescription, #bookDescription_feature_div, #bookDescriptionText, #bylineInfo, #detailBullets_feature_div, #prodDetails, [id^="aplus"] .aplus-module')];
    const copy = [...new Set(fields.map(read).filter(Boolean))].join('. ').slice(0, 35000);
    const asin = root.querySelector('input#ASIN')?.value || location.pathname.match(/\/([A-Z0-9]{10})(?=\/|$)/)?.[1];
    const reviewCount = read(root.querySelector('#acrCustomerReviewText, [data-hook="total-review-count"]'));
    return {title: read(title), copy, reviewCount, reviews: readReviews(root), asin, ...pictures(root)};
  }

  // Cutoffs were chosen on real Amazon photos and book covers so that few are wrongly
  // flagged. The README has the measurements. Don't loosen them without measuring again.
  function level(image) {
    if (image.label || image.score >= 8) return 'likely';
    return image.score >= 6.5 ? 'maybe' : '';
  }

  const plural = (count, word) => count + ' ' + word + (count === 1 ? '' : 's');

  function complaints(reviews, topic) {
    return reviews.map(({text, node}) => ({node, ai: excerpt(text, topic ? made : complaint), issue: excerpt(text, issue)}))
      .filter(item => item.ai || item.issue).sort((a, b) => !!b.ai - !!a.ai);
  }

  function reviewSection(data, found) {
    const aiCount = found.filter(item => item.ai).length;
    const waiting = !data.reviews.length && /[1-9]/.test(data.reviewCount || '');
    return {
      id: 'reviews', title: 'Reviews', waiting,
      link: data.asin ? '/product-reviews/' + data.asin + '/?reviewerType=all_reviews&sortBy=recent&filterByStar=one_star' : '',
      state: aiCount ? 'bad' : found.length ? 'unsure' : data.reviews.length ? 'ok' : 'unknown',
      summary: aiCount ? plural(aiCount, 'review') + (aiCount === 1 ? ' mentions' : ' mention') + ' AI' :
        found.length ? plural(found.length, 'buyer') + (found.length === 1 ? ' reports' : ' report') + ' a problem with the product' :
        data.reviews.length ? 'No complaints about AI in ' + plural(data.reviews.length, 'review') :
        waiting ? 'Not checked yet' : 'No reviews to check',
      evidence: found.slice(0, 4).map(item => '“' + (item.ai || item.issue) + '”'),
      detail: data.reviews.length ? 'We read ' + plural(data.reviews.length, 'review') + ' already on this page, lowest ratings first. Amazon may have more.' :
        waiting ? 'Amazon loads reviews only when you scroll down to them.' : 'Amazon did not show any written reviews on this page.'
    };
  }

  // For Amazon's own review pages, which have no pictures or description to check.
  function analyzeReviews(reviews, title = '') {
    const found = complaints(reviews, aboutAI.test(title) && !made.test(title));
    const section = reviewSection({reviews}, found);
    const aiCount = found.filter(item => item.ai).length;
    return {
      verdict: {bad: aiCount > 1 ? 'bad' : 'unsure', unsure: 'unsure', ok: 'ok', unknown: 'unknown'}[section.state],
      status: {bad: 'Buyers mention AI', unsure: 'Buyers report problems', ok: 'No complaints about AI here', unknown: 'No reviews to check'}[section.state],
      summary: section.summary + '.', signs: Math.min(100, Math.min(aiCount, 2) * 35 + (found.length > aiCount ? 15 : 0)),
      sections: [section], found
    };
  }

  function analyze(data, images) {
    const topic = aboutAI.test(data.title || '') && !made.test(data.title);
    const mention = excerpt(data.copy, made);
    const leftover = excerpt(data.copy, prompt);
    const found = complaints(data.reviews, topic);
    const aiCount = found.filter(item => item.ai).length;
    const checked = images.filter(image => image.checked);
    const described = data.described || [];
    const likely = checked.filter(image => level(image) === 'likely');
    // Descriptions are full of graphics, so a borderline score there is ignored.
    const maybe = checked.filter(image => level(image) === 'maybe' && !described.includes(image.url));
    const missed = data.urls.length - checked.length;
    const unread = !data.reviews.length && /[1-9]/.test(data.reviewCount || '');
    // "walked" means we already scrolled through the page to look for more.
    const unseen = !described.length && !data.walked;
    const below = checked.filter(image => described.includes(image.url)).length;

    const name = url => described.includes(url) ? 'Description picture ' + (described.indexOf(url) + 1) : 'Picture ' + (data.urls.indexOf(url) + 1);

    const pictures = {
      id: 'pictures', title: 'Pictures', waiting: unseen,
      items: data.urls.map(url => {
        const image = images.find(item => item.url === url);
        const ignored = level(image || {}) === 'maybe' && described.includes(url);
        return {url, name: name(url), described: described.includes(url),
          state: !image ? 'waiting' : !image.checked ? 'failed' : !ignored && level(image) || 'ok'};
      }),
      state: likely.length ? 'bad' : maybe.length ? 'unsure' : checked.length ? 'ok' : 'unknown',
      summary: likely.length ? (checked.length === 1 ? 'The picture looks' : likely.length + ' of ' + plural(checked.length, 'picture') + (likely.length === 1 ? ' looks' : ' look')) + ' AI-made' :
        maybe.length ? plural(maybe.length, 'picture') + ' might be AI-made' :
        checked.length ? (checked.length === 1 ? 'The picture does not look AI-made' : 'None of the ' + checked.length + ' pictures looked AI-made') : 'We could not check the pictures',
      evidence: checked.some(image => image.label) ? ['A hidden label inside the picture file says it was made or edited with AI.'] : [],
      counts: checked.length ? 'Checked ' + (checked.length - below) + ' at the top of the page and ' + below + ' in the description.' : '',
      detail: (missed && checked.length ? plural(missed, 'picture') + ' could not be opened. ' : '') +
        'A program on your own computer looks for patterns that AI picture tools leave behind. It misses some AI pictures. Computer drawings and heavily edited photos can fool it too.'
    };
    const description = {
      id: 'description', title: 'Description',
      state: leftover || (mention && !topic) ? 'bad' : mention ? 'unsure' : 'ok',
      summary: mention ? 'The description mentions AI' + (topic ? ', but the product is about AI' : '') : leftover ? 'The seller may have left AI instructions in the text' : 'Nothing about AI in the description',
      evidence: [...new Set([mention, leftover].filter(Boolean))].map(text => '“' + text + '”'),
      detail: 'We read the title, description and product details for words about AI. Sellers do not always say when they use it.'
    };
    const reviews = reviewSection(data, found);

    // One odd extra picture is often just computer artwork. The main picture, a label or
    // several pictures count for more.
    const strongPictures = likely.length > 1 || likely.some(image => image.label || image.url === data.urls[0]);
    const strong = !!(strongPictures || (mention && !topic) || leftover || aiCount > 1);
    const weak = !!(likely.length || maybe.length || mention || found.length);
    const verdict = strong ? 'bad' : weak ? 'unsure' : checked.length ? 'ok' : 'unknown';
    const status = {bad:'This listing shows signs of AI', unsure:'Take a closer look', ok:'No signs of AI found', unknown:'We could not check the pictures'}[verdict];
    const reasons = [pictures, reviews, description].filter(item => item.state === 'bad' || item.state === 'unsure');
    const summary = strong || weak ? reasons.map(item => item.summary).join('. ') + '.' :
      verdict === 'ok' ? unread || unseen ? 'Amazon has not loaded the whole page yet. Click here to check the rest.' : 'This check can miss things, so look at buyers’ own photos too.' :
      'Refresh the page to try again, or look at buyers’ own photos before you buy.';
    // How far the meter fills. It adds up clues and is not a probability.
    const clues = (likely.length === 1 ? strongPictures ? 70 : 40 : [0, 0, 75, 85, 92][likely.length] ?? 100)
      + Math.min(maybe.length, 2) * 15 + (description.state === 'bad' ? 70 : mention ? 20 : 0)
      + Math.min(aiCount, 2) * 35 + (found.length > aiCount ? 15 : 0);
    const signs = strong ? Math.min(100, Math.max(70, clues)) : Math.min(60, clues);
    return {verdict, status, summary, signs, sections: [pictures, reviews, description], found};
  }

  return {collect, analyze, readReviews, analyzeReviews, level, titleSelector, reviewsSelector};
})();
