const get = selector => document.querySelector(selector);
const text = 'Unwind with 50 charming woodland scenes. From sleepy foxes to tiny mushroom cottages, each single-sided page is ready for your favorite pencils or markers.';
const reviews = [
  [2, 'Look closely at the drawings', 'Some pages look AI-generated. One rabbit has extra legs and a few branches turn into paws.'],
  [3, 'Cute cover, strange details', 'The cover is lovely but the inside looks like AI art. Two of the illustrations are almost identical.'],
  [5, 'Great for a quiet evening', 'I used colored pencils and the paper held up well. I especially liked the little cottages.']
];
const samples = {
  concerns: {text, reviews, score:-2},
  disclosure: {text: text + ' The cover was created with generative AI. All interior drawings are hand illustrated.', reviews:reviews.slice(2), score:12},
  quiet: {text, reviews:reviews.slice(2), score:-2}
};
const ui = createReport(get('aside'), { preview: true });
let timer;
function render() {
  const name = get('select').value;
  const sample = samples[name];
  get('#productDescription').textContent = sample.text;
  get('#reviewList').replaceChildren();
  sample.reviews.forEach(([stars,title,body]) => {
    const row = document.createElement('div');
    row.className = 'review';
    row.innerHTML = '<span class="stars"></span><strong></strong><p data-hook="review-body"></p>';
    row.querySelector('span').textContent = '★'.repeat(stars) + '☆'.repeat(5-stars);
    row.querySelector('strong').textContent = title;
    row.querySelector('p').textContent = body;
    get('#reviewList').append(row);
  });
  const data = Listing.collect(document);
  data.urls = ['demo/woodland.png'];
  data.walked = true; // Nothing more loads in this demo.
  clearTimeout(timer);
  ui.update(Listing.analyze(data, []), {done: 0, total: 1});
  timer = setTimeout(() => ui.update(Listing.analyze(data, [{checked:true, url:data.urls[0], score:sample.score}])), 1200);
}
get('select').onchange = render;
get('#zoom').onclick = () => get('#cover').showModal();
get('#instructions').onclick = () => get('#install').showModal();
document.querySelectorAll('dialog').forEach(dialog => {
  dialog.querySelector('button').onclick = () => dialog.close();
  dialog.onclick = e => { if(e.target === dialog) dialog.close(); };
});
render();
