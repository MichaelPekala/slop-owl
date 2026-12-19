// The bar shown across the top of the listing. Page text and URLs never go through innerHTML.
function createReport(host, {loadRest, preview = false}) {
  const shadow = host.attachShadow({mode: 'closed'});
  const shapes = {
    ok: '<circle cx="12" cy="12" r="10" fill="currentColor" stroke="none"/><path d="m7.5 12.5 3 3 6-7" stroke="var(--cut)"/>',
    bad: '<path d="M12 2 23 21.5H1z" fill="currentColor" stroke="currentColor"/><path d="M12 9v6m0 3.2h.01" stroke="var(--cut)"/>',
    unsure: '<circle cx="12" cy="12" r="10" fill="currentColor" stroke="none"/><path d="M12 6.5v7m0 3.7h.01" stroke="var(--cut)"/>',
    unknown: '<circle cx="12" cy="12" r="9.5"/><path d="M8 12h8"/>'
  };
  const icon = name => `<svg class="${name}" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${shapes[name]}</svg>`;
  const owl = `<svg class="owl" aria-hidden="true" viewBox="0 0 48 48"><rect width="48" height="48" rx="14" fill="#fff"/>
    <path d="M6 10Q17 10 24 17Q31 10 42 10L39 19C46 30 36 39 27 34L24 38L21 34C12 39 2 30 9 19Z" fill="#5945df"/>
    <g fill="#fff"><circle cx="16.5" cy="25" r="6.2"/><circle cx="31.5" cy="25" r="6.2"/></g>
    <g fill="#261961"><circle cx="17.5" cy="25" r="3.4"/><circle cx="30.5" cy="25" r="3.4"/></g>
    <path d="M21 31L24 28L27 31L24 35Z" fill="#ff991f"/></svg>`;
  const words = {ok:'Looks fine', bad:'Warning', unsure:'Be careful', unknown:'Not checked'};

  shadow.innerHTML = `<style>${reportStyle}</style>
    <section class="card" data-state="scanning" aria-label="Slop Owl AI check">
      <button id="bar" aria-expanded="false" aria-controls="panel" aria-labelledby="headline summary cue">
        ${owl}<span class="mark"></span>
        <span class="words"><span id="headline"></span><span id="summary"></span></span>
        <span class="meter"><span class="label">Signs of AI: <b></b></span><span class="track"><i></i></span></span>
        <span id="cue"><span></span><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m5 9 7 7 7-7"/></svg></span>
        <span id="progress" hidden><i></i></span>
      </button>
      <div id="panel" hidden>
        <ul></ul>
        <div id="pictures" hidden>
          <h3>Pictures at the top of the page</h3><div class="tiles" id="top"></div>
          <h3>Pictures in the description</h3><div class="tiles" id="below"></div><div id="more"></div>
        </div>
        <div class="actions">
          <button id="jump" hidden></button>
        </div>
        <p class="note">A picture that looks AI-made does not mean the product is bad, and this check is sometimes wrong. The “Signs of AI” meter shows how many clues were found, not how certain they are. Buyers’ own photos are the best proof of what you will get. Everything is checked on your computer.</p>
      </div>
      <div class="sr" role="status"></div>
    </section>
    <div id="walking" role="status" hidden></div>
    <dialog aria-labelledby="caption">
      <div class="top"><b id="caption"></b><button id="close">Close ✕</button></div>
      <img alt="">
      <div class="turn"><button id="previous">‹ Previous</button><button id="next">Next ›</button></div>
    </dialog>`;
  const get = selector => shadow.querySelector(selector);
  const card = get('.card');
  const viewer = get('dialog');
  const drawn = new Map();
  let report, reviewIndex = 0, shown = 0, signs = 0;

  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pictures = () => report.sections.find(item => item.id === 'pictures')?.items || [];
  const captions = {waiting:'Checking…', ok:'No AI signs', maybe:'Might be AI', likely:'Looks AI-made', failed:'Could not open'};
  const captionIcons = {ok:'ok', maybe:'unsure', likely:'bad', failed:'unknown'};
  const tiles = new Map();

  function expand(open) {
    get('#panel').hidden = !open;
    get('#bar').setAttribute('aria-expanded', String(open));
    get('#cue span').textContent = open ? 'Close' : report?.verdict === 'bad' || report?.verdict === 'unsure' ? 'See why' : 'See more';
  }

  function scroll(target, block = 'center') {
    target.scrollIntoView({block, behavior: calm() ? 'instant' : 'smooth'});
    target.animate([{outline:'4px solid #5742df', outlineOffset:'4px'}, {outline:'4px solid transparent', outlineOffset:'4px'}], {duration:2600});
  }

  function enlarge(index) {
    const images = pictures();
    shown = (index + images.length) % images.length;
    const image = images[shown];
    get('#caption').textContent = image.name + {waiting:' is being checked', ok:' shows no signs of AI', maybe:' might be AI-made', likely:' looks AI-made', failed:' could not be checked'}[image.state];
    viewer.dataset.state = image.state;
    const picture = get('dialog img');
    picture.alt = image.name;
    picture.src = image.url;
    get('.turn').hidden = images.length < 2;
    if (!viewer.open) viewer.showModal();
  }

  function tile(url) {
    const button = document.createElement('button');
    const img = document.createElement('img');
    // A small copy is enough here. Not every picture has one.
    const small = /^https:/.test(url) ? url.replace(/(\.[a-z]+)$/i, '._SL300_$1') : url;
    img.onerror = () => { img.onerror = null; img.src = url; };
    img.src = small;
    button.append(img, document.createElement('span'));
    button.onclick = () => enlarge(pictures().findIndex(image => image.url === url));
    return button;
  }

  // Keep each tile in place and only change its color, so nothing flickers.
  function drawTiles() {
    const images = pictures();
    for (const [url, button] of tiles) {
      if (images.some(image => image.url === url)) continue;
      button.remove();
      tiles.delete(url);
    }
    const next = {top: 0, below: 0};
    for (const image of images) {
      if (!tiles.has(image.url)) tiles.set(image.url, tile(image.url));
      const button = tiles.get(image.url);
      const id = image.described ? 'below' : 'top';
      const place = get('#' + id).children[next[id]++];
      if (place !== button) get('#' + id).insertBefore(button, place || null);
      button.querySelector('img').alt = image.name + ', click to enlarge. ';
      if (button.dataset.state === image.state) continue;
      button.dataset.state = image.state;
      const caption = button.querySelector('span');
      caption.innerHTML = captionIcons[image.state] ? icon(captionIcons[image.state]) : '';
      caption.append(captions[image.state]);
    }
    const section = report.sections.find(item => item.id === 'pictures');
    get('#pictures').hidden = !section;
    redraw(get('#more'), 'more', [!!section?.waiting, next.below], () => {
      if (next.below || !section) return [];
      const text = document.createElement('p');
      text.className = 'detail';
      text.textContent = section.waiting ? 'None yet. Amazon often loads these only when you scroll down to them.' :
        'We looked down the page and did not find any. If one appears later, it will be added here.';
      return section.waiting && loadRest ? [text, restButton('pictures')] : [text];
    });
  }

  function restButton(id) {
    const button = document.createElement('button');
    button.className = 'strong';
    button.textContent = id === 'reviews' ? 'Check the reviews' : 'Check the description pictures';
    button.onclick = async () => {
      button.disabled = true;
      button.textContent = 'Looking down the page…';
      const loaded = await loadRest().catch(() => false);
      // A successful check redraws this section.
      if (!loaded && id === 'reviews') button.textContent = 'No reviews found. Scroll down to look.';
    };
    return button;
  }

  function section(item) {
    const row = document.createElement('li');
    row.innerHTML = '<div class="title">' + icon(item.state) + '<h3></h3><span class="sr"></span></div><p class="text"></p>';
    row.querySelector('h3').textContent = item.title;
    row.querySelector('.sr').textContent = words[item.state] + '.';
    row.querySelector('.text').textContent = item.summary;
    if (item.counts) {
      const counts = document.createElement('p');
      counts.className = 'text';
      counts.textContent = item.counts;
      row.append(counts);
    }
    if (item.id === 'reviews' && item.waiting && loadRest) row.append(restButton(item.id));
    for (const text of item.evidence) {
      const quote = document.createElement('blockquote');
      quote.textContent = text;
      row.append(quote);
    }
    if (item.link) {
      const link = document.createElement('a');
      link.href = item.link;
      link.target = '_blank';
      link.textContent = 'Open the 1-star reviews';
      row.append(link);
    }
    const detail = document.createElement('p');
    detail.className = 'detail';
    detail.textContent = item.detail;
    row.append(detail);
    return row;
  }

  // Results arrive one picture at a time. Leave unchanged parts alone so that
  // nothing flickers or loses its place while someone is reading.
  function redraw(parent, name, value, make) {
    const key = JSON.stringify(value);
    if (drawn.get(name) === key) return;
    drawn.set(name, key);
    parent.replaceChildren(...make());
  }

  // progress is {done, total, again} while pictures are still being checked.
  function update(result, progress) {
    report = result;
    const scanning = progress && !progress.again;
    const found = pictures().filter(image => image.state === 'likely' || image.state === 'maybe');
    card.dataset.state = scanning && !result.signs ? 'scanning' : result.verdict;
    redraw(get('.mark'), 'mark', scanning ? 'scanning' : result.verdict, () => {
      const mark = document.createElement('span');
      mark.innerHTML = scanning ? '<i class="spinner"></i>' : icon(result.verdict);
      return mark.childNodes;
    });

    const picture = progress && 'picture ' + Math.min(progress.done + 1, progress.total) + ' of ' + progress.total;
    get('#headline').textContent = scanning ? 'Checking for AI…' + (progress.total ? ' ' + picture : '') : result.status;
    get('#summary').textContent = !scanning ? (progress ? 'Found more pictures. Checking ' + picture + '…' : result.summary) :
      found.length ? found.length + (found.length === 1 ? ' picture looks' : ' pictures look') + ' like AI so far' :
      !progress.total ? 'Reading this listing' :
      result.signs ? 'The words on this page mention AI. Still checking the pictures' : 'Nothing found so far';
    get('#progress').hidden = !progress;
    get('#progress i').style.width = progress?.total ? 100 * (progress.done + .3) / progress.total + '%' : '50%';

    get('.meter b').textContent = result.signs > 60 ? 'Strong' : result.signs ? 'Some' : scanning ? 'None yet' : result.verdict === 'unknown' ? 'Not known' : 'None';
    get('.track i').style.width = result.signs + '%';
    if (result.signs > signs && !calm()) {
      get('.meter').animate([{transform:'scale(1)'}, {transform:'scale(1.12)'}, {transform:'scale(1)'}], {duration:600, easing:'ease-out'});
    }
    signs = result.signs;

    drawTiles();
    if (!get('ul').children.length) get('ul').append(...result.sections.map(() => document.createElement('div')));
    result.sections.forEach((item, i) => {
      const key = JSON.stringify(item);
      if (drawn.get(item.id) === key) return;
      drawn.set(item.id, key);
      get('ul').children[i].replaceWith(section(item));
    });
    get('#jump').hidden = !result.found.length;
    if (!progress) {
      reviewIndex = 0;
      get('#jump').textContent = 'Take me to the review';
    }

    // Read aloud only the start and the answer, not every picture.
    const spoken = scanning ? 'Checking this listing for AI' : result.status + '. ' + result.summary;
    if (get('[role=status]').textContent !== spoken) get('[role=status]').textContent = spoken;
    expand(!get('#panel').hidden);
  }

  get('#bar').onclick = () => expand(get('#panel').hidden);
  get('#jump').textContent = 'Take me to the review';
  get('#jump').onclick = () => {
    const item = report.found[reviewIndex++ % report.found.length];
    if (item?.node?.isConnected) scroll(item.node);
    if (report.found.length > 1) get('#jump').textContent = 'Take me to the next review';
  };
  get('#close').onclick = () => viewer.close();
  get('#previous').onclick = () => enlarge(shown - 1);
  get('#next').onclick = () => enlarge(shown + 1);
  viewer.onclick = event => { if (event.target === viewer) viewer.close(); };
  if (preview) get('.note').textContent += ' This demo uses made-up picture results.';

  // Shown over the page while we scroll down it. null hides it.
  function walking(count) {
    get('#walking').hidden = count === null;
    get('#walking').textContent = 'Looking down the page… ' + (count ? count + ' description picture' + (count === 1 ? '' : 's') + ' found' : '');
  }

  return { update, walking, show: () => { expand(true); scroll(host, 'start'); } };
}
