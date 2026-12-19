(async () => {
  const log = document.querySelector('pre');
  let passed = 0;
  function check(condition, label) {
    if (!condition) throw new Error(label);
    log.textContent += 'PASS ' + label + '\n';
    passed++;
  }
  const analyze = (copy = '', texts = [], images = [], extra = {}) =>
    Listing.analyze({copy, reviews:texts.map(text => ({text})), urls:images.map(image => image.url), ...extra}, images);
  const scored = (...scores) => scores.map((score, i) => ({url:'https://m.media-amazon.com/images/I/' + i + '.jpg', checked:true, score}));
  const page = document.createElement('div');
  check(!Listing.collect(page), 'Skip pages without products');
  page.innerHTML = `<h1 id="productTitle">A book</h1>
    <div id="altImages"><img data-old-hires="https://m.media-amazon.com/images/I/91ABC._SX38_.jpg">
    <img data-old-hires="https://m.media-amazon.com/images/I/92DEF._SX38_.jpg"></div>
    <img id="landingImage" data-old-hires="https://m.media-amazon.com/images/I/91ABC._SX480_.jpg">
    <div data-hook="review"><div data-hook="review-body"><span class="review-text-content">This is AI slop.</span></div></div>
    <div data-hook="review-body">This is AI slop.</div>
    <div id="similar">AI-generated art</div>`;
  const data = Listing.collect(page);
  check(data.urls.length === 2 && data.urls[0].endsWith('91ABC.jpg') && data.urls[1].endsWith('92DEF.jpg'), 'Deduplicate thumbnail and main image');
  check(data.reviews.length === 1 && Listing.analyze(data, []).sections[2].state === 'ok', 'Ignore repeated reviews and suggested products');
  page.querySelector('[data-hook="review"]').insertAdjacentHTML('afterbegin','<span data-hook="review-title">AI‑generated pages</span>');
  check(Listing.collect(page).reviews[0].text.startsWith('AI-generated'), 'Read review titles and normalize hyphens');
  const sizes = document.createElement('script');
  sizes.type = 'text/plain';
  sizes.textContent = `'colorImages': {'initial': [{"hiRes":"https://m.media-amazon.com/images/I/81FULL._AC_SL1500_.jpg","thumb":"https://m.media-amazon.com/images/I/92DEF._SS40_.jpg","large":"https://m.media-amazon.com/images/I/92DEF._AC_.jpg","main":{}}]}`;
  page.append(sizes);
  check(Listing.collect(page).urls[1].endsWith('81FULL.jpg'), 'Use the full-size file for a thumbnail');
  sizes.remove();
  page.insertAdjacentHTML('beforeend', `<div id="customer_review-R1"><span data-hook="reviewTitle">5.0 out of 5 stars Odd</span><style>.x{color:red}</style><div data-hook="reviewText">It is clearly AI.</div></div>
    <div id="productFactsDesktopExpander">Soft cotton<script>var hidden = 'AI-generated'<\/script></div>`);
  const more = Listing.collect(page);
  check(more.reviews.some(item => item.text === 'Odd. It is clearly AI.'), 'Read newer review markup without styles');
  check(more.copy.includes('Soft cotton') && !more.copy.includes('hidden'), 'Read clothing details without scripts');
  const ornament = document.createElement('div');
  ornament.innerHTML = '<h1 id="productTitle">Personalized Christmas Ornament</h1><div id="imageBlock_feature_div"><img data-old-hires="invalid"></div>';
  const img = ornament.querySelector('img');
  const cdn = 'https://m.media-amazon.com/images/';
  const variant = cdn + 'I/test._AC_UF1000,1000_QL80_.jpg';
  img.dataset.aDynamicImage = JSON.stringify({[cdn+'I/small.jpg']:[25,25],[variant+'?foo=bar']:[900,950]});
  check(Listing.collect(ornament).urls[0] === cdn+'I/test.jpg', 'Largest dynamic image and comma transforms');
  img.dataset.aDynamicImage = 'broken';
  img.dataset.src = '//m.media-amazon.com/images/S/product-art/name.png';
  check(Listing.collect(ornament).urls[0] === cdn+'S/product-art/name.png','Lazy loading and alternate CDN paths');
  img.remove();
  const fallback = document.createElement('script');
  fallback.type='application/ld+json';
  fallback.textContent=JSON.stringify({'@type':'Product',image:[{url:variant}]});
  ornament.append(fallback);
  const custom = Listing.collect(ornament);
  check(custom.urls[0] === cdn+'I/test.jpg', 'Product structured data fallback');
  check(Listing.analyze(custom,[]).verdict === 'unknown', 'Failed downloads are not a clean result');
  check(analyze().verdict === 'unknown', 'Missing data stays inconclusive');
  check(analyze('', [], scored(-3, 2)).verdict === 'ok', 'Ordinary pictures');
  check(analyze('', [], scored(-3, 7)).verdict === 'unsure', 'Borderline picture');
  const fake = analyze('', [], scored(-3, 11, 9));
  check(fake.verdict === 'bad' && fake.sections[0].items.map(item => item.state).join() === 'ok,likely,likely' && fake.sections[0].items[1].name === 'Picture 2', 'AI-looking pictures are listed');
  check(analyze('', [], scored(-3, 11)).verdict === 'unsure' && analyze('', [], scored(11, -3)).verdict === 'bad', 'The main picture counts for more than one extra picture');
  check(analyze('', [], scored(-3, 11)).signs < fake.signs && fake.signs < analyze('', [], scored(9, 9, 9, 9)).signs && !analyze('', [], scored(-3)).signs, 'The meter rises with more AI-looking pictures');
  const below = {described:scored(0, 1, 2).slice(1).map(image => image.url)};
  check(analyze('', [], scored(-3, 7, 7), below).verdict === 'ok', 'Ignore borderline pictures in the description');
  check(analyze('', [], scored(-3, 9, 9), below).sections[0].items[2].name === 'Description picture 2', 'Name description pictures');
  page.insertAdjacentHTML('beforeend', `<div id="aplus"><img src="https://m.media-amazon.com/images/G/01/x/grey-pixel.gif" data-src="https://m.media-amazon.com/images/S/aplus-media/vc/ab-1.__CR0,0,970,300_PT0_SX970_V1___.png">
    <img width="40" src="https://m.media-amazon.com/images/S/aplus-media/vc/icon.png"><a href="/dp/B000000000"><img src="https://m.media-amazon.com/images/I/other.jpg"></a>
    <table class="aplus-comparison-table"><tr><td><img src="https://m.media-amazon.com/images/I/rival.jpg"></td></tr></table></div>`);
  const long = Listing.collect(page);
  // A lazy picture whose placeholder is a small spinner, in a layout without the usual id.
  const spinner = document.createElement('canvas');
  spinner.width = spinner.height = 40;
  page.insertAdjacentHTML('beforeend', `<div class="aplus-v2"><img src="${spinner.toDataURL()}" data-src="https://m.media-amazon.com/images/S/aplus-media-library-service-media/lazy.png"></div>`);
  await page.lastElementChild.firstElementChild.decode();
  check(page.lastElementChild.firstElementChild.naturalWidth === 40 && Listing.collect(page).described.length === 2, 'Small placeholders do not hide description pictures');
  page.lastElementChild.remove();
  check(analyze('', [], scored(-3)).sections[0].waiting && !analyze('', [], scored(-3), {walked:true}).sections[0].waiting, 'Offer to look for description pictures once');
  check(analyze('', [], scored(-3, 1, 1), below).sections[0].counts === 'Checked 1 at the top of the page and 2 in the description.', 'Say where the pictures were');
  const unknown = document.createElement('div');
  unknown.innerHTML = `<h1 id="productTitle">A book</h1><div id="ppd"></div><div id="x1"><img data-src="${cdn}I/new.jpg"><a href="/x"><img data-src="${cdn}I/promo.jpg"></a></div><div id="reviewsMedley"><img data-src="${cdn}I/buyer.jpg"></div>`;
  check(Listing.collect(unknown).described.join() === cdn + 'I/new.jpg', 'Find description pictures in unknown layouts');
  check(long.described.length === 1 && long.urls.at(-1).endsWith('/aplus-media/vc/ab-1.png'), 'Description pictures without icons or other products');
  check(analyze('', [], [{...scored(-5)[0], label:'generated'}]).verdict === 'bad', 'Metadata label');
  const many = document.createElement('div');
  many.innerHTML = [5, 1, 4, 2].map(stars => `<div data-hook="review"><i data-hook="review-star-rating">${stars}.0 out of 5 stars</i><div data-hook="review-body">Rated ${stars}</div></div>`).join('') +
    Array.from({length:60}, (_, i) => `<div data-hook="review"><div data-hook="review-body">Plain ${i}</div></div>`).join('');
  const read = Listing.readReviews(many);
  check(read.length === 30 && read[0].text === 'Rated 1' && read[1].text === 'Rated 2' && read.every(item => item.stars < 4), 'Lowest ratings first, up to the limit');
  const fresh = document.createElement('div');
  fresh.innerHTML = `<div class="a-popover-preload"><div id="carouselModal_MIXED_R1" data-hook="review"><h5 data-hook="reviewTitle">Pretty</h5><div data-hook="reviewText">Copy</div></div></div>
    <div id="localTopReviews"><div id="R1" data-hook="mobley-review-content"><i data-hook="review-star-rating">2 out of 5 stars</i><h5 data-hook="reviewTitle">Pretty</h5><div data-hook="reviewTextContainer"><div data-hook="reviewText">Brief content visible, double tap to read full content.Full content visible, double tap to read brief content.Obviously AI.</div></div></div>
    <div id="R2" data-hook="mobley-review-content"><h5 data-hook="reviewTitle">Good</h5></div></div>`;
  const found = Listing.readReviews(fresh);
  check(found.length === 2 && found[0].text === 'Pretty. Obviously AI.' && found[0].stars === 2, 'Newer review layout: ' + found.map(item => item.text));
  const low = Listing.analyzeReviews([{text:'This is AI slop'}, {text:'Obviously AI.'}]);
  check(low.verdict === 'bad' && low.sections.length === 1 && Listing.analyzeReviews([{text:'Broke in a day'}]).verdict === 'ok', 'Judge a review page on its own');
  check(analyze('', [], scored(-3), {asin:'B000000000'}).sections[1].link.includes('/B000000000/?') && !analyze('', [], scored(-3)).sections[1].link, 'Link to the 1-star reviews');
  const waiting = analyze('', [], scored(-3), {reviewCount:'128 ratings'});
  check(waiting.sections[1].waiting && waiting.summary.includes('not loaded the whole page'), 'Say when reviews have not loaded');
  check(!analyze('', ['Nice'], scored(-3), {reviewCount:'128 ratings'}).sections[1].waiting, 'Loaded reviews');
  for (const text of ['No AI-generated art', 'Not written by AI', 'Hand-painted, not AI art', 'This speaker is AI-powered', 'AI-powered speaker', 'AI art was not used.', 'Is this AI generated?', 'A guide to AI art', 'I love this book', 'This is a maid service']) {
    check(analyze(text, [text], scored(-3)).verdict === 'ok', text);
  }
  for (const text of ['Takes AI photos with one tap', 'Edit AI images and AI writing on this phone']) {
    check(analyze(text, [], scored(-3)).verdict === 'ok', text);
  }
  for (const text of ['The pictures are AI', 'This is obviously AI.', 'It looks like AI art', 'AI garbage', 'Every page is clearly made by AI']) {
    check(analyze('', [text]).sections[1].state === 'bad', text);
  }
  check(analyze('Learn to make AI-generated art', [], scored(-3), {title:'The ChatGPT Handbook'}).verdict === 'unsure', 'Products about AI');
  for (const text of ['Created using generative AI', 'Artwork made with Midjourney', 'AI-assisted illustrations', '[Insert product name here]', 'As an AI language model, I cannot…']) {
    check(analyze(text).verdict === 'bad', text);
  }
  check(analyze('', ['This looks AI generated','The title is AI slop']).verdict === 'bad', 'Two independent review mentions');
  check(analyze('', ['extra fingers on the hand']).verdict === 'unsure', 'Weak clue');
  const iptc = 'http://cv.iptc.org/newscodes/digitalsourcetype/';
  const tag = s => ImageChecks.label(new TextEncoder().encode(s));
  check(tag('<iptc:DigitalSourceType>'+iptc+'trainedAlgorithmicMedia</iptc:DigitalSourceType>') === 'generated', 'Generated label');
  check(tag('iptc:DigitalSourceType="'+iptc+'compositeWithTrainedAlgorithmicMedia"') === 'edited', 'Edited label');
  check(!tag('<caption>'+iptc+'trainedAlgorithmicMedia</caption>'), 'No false positives from captions');
  const valid = 'https://m.media-amazon.com/images/I/71fQF+pL._AC_SX640_.jpg';
  check(ImageChecks.safeURL(valid+'?foo=bar')===valid,'Remove query parameters');
  const gallery = document.createElement('div');
  gallery.innerHTML = `<div id="altImages"><li class="item itemNo0 imageThumbnail"><img src="https://m.media-amazon.com/images/I/small0._AC_US40_.jpg"></li><li class="item itemNo1 imageThumbnail"><img src="https://m.media-amazon.com/images/I/small1._AC_US40_.jpg"></li></div>
    <div id="main-image-container"><li class="image item itemNo0"><img data-old-hires="https://m.media-amazon.com/images/I/big0._AC_SL1500_.jpg"></li></div><span id="productTitle">Speaker</span>`;
  check(Listing.collect(gallery).urls.map(url => url.split('/').pop()).join() === 'big0.jpg,small1.jpg', 'Pair thumbnails with large pictures: ' + Listing.collect(gallery).urls);
  const trial = path => 'https://m.media-amazon.com/images/W/BW_MEDIAX_AVIF_MEASUREMENT_1-T4' + path;
  check(ImageChecks.safeURL(trial('/images/S/aplus-media-library-service-media/a-b.__CR0,0,970,600_PT0_SX970_V1___.jpg'))?.startsWith('https://m.media-amazon.com/images/S/aplus-media'), 'Trial picture addresses');
  check(!ImageChecks.safeURL(trial('/api/a.jpg')) && !ImageChecks.safeURL(trial('/images/W/x/images/I/a.jpg')), 'Refuse odd trial addresses');
  for (const url of [valid.replace('https','http'), valid.replace('.com','.com.example.com'),valid.replace('/images/I/','/api/'),'data:image/png;base64,AAA','file:///tmp/file.jpg']) {
    check(!ImageChecks.safeURL(url),'Refuse '+url);
  }
  const original = window.fetch;
  const blob = await new Promise(resolve => document.createElement('canvas').toBlob(resolve));
  window.fetch = async url => {
    if (url.includes('missing')) throw Error('offline');
    return new Response(blob);
  };
  const requested = [];
  const stub = window.fetch;
  window.fetch = async url => {
    requested.push(url);
    if (url.includes('_SL1000_')) throw Error('offline');
    return stub(url);
  };
  const plain = cdn + 'I/71abc.jpg';
  check((await ImageChecks.load(plain)).type === 'image/png' && requested.length === 2 && requested[1] === plain, 'Fall back to the original picture');
  window.fetch = original;

  const host = document.createElement('div');
  document.body.append(host);
  let shadow;
  host.attachShadow = () => shadow = Element.prototype.attachShadow.call(host, {mode:'open'});
  let loads = 0;
  const report = createReport(host, {loadRest:async () => { loads++; return false; }});
  const get = selector => shadow.querySelector(selector);
  report.update(analyze('', [], scored(-3)), {done:1, total:4});
  check(get('#headline').textContent === 'Checking for AI… picture 2 of 4' && get('.card').dataset.state === 'scanning' && get('#panel').hidden, 'Show scanning progress');
  report.update(analyze('', [], scored(-3, 11)), {done:2, total:4});
  check(get('.card').dataset.state === 'unsure' && get('#summary').textContent === '1 picture looks like AI so far', 'Change color during the scan');
  report.update(analyze('', [], scored(-3, 11, 9)), {done:3, total:4});
  check(get('.card').dataset.state === 'bad' && get('.track i').style.width === fake.signs + '%', 'Fill the meter during the scan');
  report.update(analyze('AI-generated <img src=invalid>'));
  check(get('#progress').hidden && !get('li img') && get('blockquote').textContent.includes('<img'), 'Show evidence and escape listing text');
  get('#bar').click();
  check(!get('#panel').hidden && get('#bar').getAttribute('aria-expanded') === 'true', 'Open the bar');
  report.update(fake);
  check(shadow.querySelectorAll('#top button').length === 3 && shadow.querySelectorAll('#top [data-state=ok]').length === 1 && !get('#panel').hidden, 'Show every picture, with clean ones in green');
  get('#top [data-state=likely]').click();
  check(get('dialog').open && get('#caption').textContent === 'Picture 2 looks AI-made', 'Enlarge a picture');
  get('#next').click();
  check(get('#caption').textContent.startsWith('Picture 3') && get('dialog img').src.endsWith('/2.jpg'), 'Next picture');
  get('#next').click();
  check(get('#caption').textContent === 'Picture 1 shows no signs of AI', 'Enlarge a clean picture');
  get('#close').click();
  check(!get('dialog').open, 'Close the large picture');
  const tiled = get('#top button');
  report.update(analyze('', [], scored(-3, 11), {urls:scored(0, 0, 0).map(image => image.url), described:[scored(0, 0, 0)[2].url]}), {done:2, total:3, again:true});
  check(get('#top button') === tiled && get('#below button').dataset.state === 'waiting' && !get('#more').children.length, 'Add description pictures as they appear');
  report.update(analyze('', [], scored(-3), {walked:true}));
  check(get('#more').textContent.includes('did not find any') && !get('#more button'), 'Say when there are no description pictures');
  report.update(waiting);
  get('li:nth-child(2) .strong').click();
  await new Promise(resolve => setTimeout(resolve));
  check(loads === 1 && get('li:nth-child(2) .strong').textContent.startsWith('No reviews found'), 'Report when reviews cannot be found');
  const review = document.createElement('p');
  document.body.append(review);
  let scrolled = false;
  review.scrollIntoView = () => { scrolled = true; };
  report.update(Listing.analyze({copy:'', urls:[], reviews:[{text:'This is AI slop', node:review}]}, []));
  get('#jump').click();
  check(scrolled, 'Jump to a matching review');
  log.textContent += passed + ' passed';
  document.title = 'PASS';
})().catch(error => {
  document.querySelector('pre').textContent += 'FAIL ' + error.stack;
  document.title = 'FAIL';
});
