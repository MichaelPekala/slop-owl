"""Exercise the tests, demo and unpacked extension in a disposable Chrome profile."""
import base64
import json
import os
from pathlib import Path
import select
import subprocess
import tempfile
import time

ROOT = Path(__file__).resolve().parents[1]
CHROME = os.environ.get("CHROME", "google-chrome")
PICTURE = ROOT / 'demo/woodland.png'
# Like Amazon, the sample page adds description pictures and reviews only once a shopper scrolls to them.
fixture = b"""<!DOCTYPE html><meta charset=utf-8>
<style>#leftCol{float:left;width:40%;height:400px}#centerCol{margin-left:42%}</style>
<div id=ppd><div id=leftCol><img id=landingImage data-old-hires="https://m.media-amazon.com/images/I/test.jpg"></div>
<div id=centerCol><div id=title_feature_div><h1 id=productTitle>Test book</h1></div>
<span id=acrCustomerReviewText>128 ratings</span></div></div>
<div id=productDescription>Painted cover</div>
<div style="height:1500px"></div><div id=aplus style="height:1500px"></div>
<div id=reviewsMedley style="height:900px"></div>
<script>
const near = (node, load) => new IntersectionObserver((entries, observer) => {
  if (!entries[0].isIntersecting) return;
  observer.disconnect();
  load();
}).observe(node);
near(aplus, () => setTimeout(() => {
  aplus.innerHTML = '<img data-src="https://m.media-amazon.com/images/S/aplus-media/vc/scene.__CR0,0,970,300_PT0_SX970_V1___.png">';
}, 200));
near(reviewsMedley, () => {
  setTimeout(() => reviewsMedley.innerHTML = '<div data-hook=review><div data-hook=review-body>This looks AI generated.</div></div>', 600);
});
</script>
"""

# Harder: reviews are already there, a hidden element shares their name, the description
# has an unknown layout and takes two seconds to arrive.
slow_fixture = b"""<!DOCTYPE html><meta charset=utf-8><a id=customerReviews></a><div id=reviews hidden></div>
<div id=ppd style="height:500px"><img id=landingImage data-old-hires="https://m.media-amazon.com/images/I/test.jpg"><h1 id=productTitle>Slow book</h1></div>
<div style="height:2500px"></div><div id=mystery style="height:900px"></div>
<div id=reviewsMedley style="height:900px"><div data-hook=review><div data-hook=review-body>Lovely.</div></div></div>
<script>new IntersectionObserver((entries, observer) => {
  if (!entries[0].isIntersecting) return;
  observer.disconnect();
  setTimeout(() => mystery.innerHTML = [1,2,3].map(n => '<img data-src="https://m.media-amazon.com/images/I/more' + n + '.jpg">').join(''), 2000);
}).observe(mystery);</script>
"""

review_page = b"""<!DOCTYPE html><meta charset=utf-8><a data-hook=product-link>Test book</a><div id=cm_cr-review_list>
<div data-hook=review><i data-hook=review-star-rating>1.0 out of 5 stars</i><span data-hook=review-body>This is AI slop.</span></div>
<div data-hook=review><i data-hook=review-star-rating>1.0 out of 5 stars</i><span data-hook=review-body>Clearly AI.</span></div></div>
"""

class Browser:
    def __init__(self, profile):
        # DevTools uses descriptors 3 and 4 for its local, null-delimited pipe.
        child_in, self.write = os.pipe()
        self.read, child_out = os.pipe()
        def setup():
            os.dup2(child_in, 3)
            os.dup2(child_out, 4)
            os.set_inheritable(3, True)
            os.set_inheritable(4, True)
        self.chrome = subprocess.Popen([
            CHROME, '--headless', '--disable-background-networking', '--no-first-run',
            '--disable-gpu', '--no-default-browser-check', '--remote-debugging-pipe',
            '--enable-unsafe-extension-debugging', '--user-data-dir=' + profile,
            '--host-resolver-rules=MAP * ~NOTFOUND', 'about:blank'
        ], close_fds=False, preexec_fn=setup)
        os.close(child_in)
        os.close(child_out)
        self.counter = 0
        self.pending = b''
        self.session = None

    def send(self, method, params=None, page=True, session=None):
        self.counter += 1
        msg = dict(id=self.counter, method=method, params=params or {})
        if self.session and page:
            msg['sessionId'] = session or self.session
        os.write(self.write, json.dumps(msg).encode() + b'\0')
        return self.counter

    def call(self, method, params=None, page=True):
        mid = self.send(method, params, page)
        while True:
            while b'\0' not in self.pending:
                if not select.select([self.read], [], [], 10)[0]:
                    raise TimeoutError(method)
                data = os.read(self.read, 65536)
                if not data:
                    raise RuntimeError("Chrome stopped")
                self.pending += data
            data, self.pending = self.pending.split(b'\0', 1)
            msg = json.loads(data)
            if msg.get('method') == 'Fetch.requestPaused':
                image = msg['params']['request']['url'].startswith('https://m.media-amazon.com/')
                body = PICTURE.read_bytes() if image else review_page if '/product-reviews/' in msg['params']['request']['url'] else slow_fixture if 'SLOW' in msg['params']['request']['url'] else fixture
                self.send('Fetch.fulfillRequest', dict(
                    requestId=msg['params']['requestId'],responseCode=200,
                    responseHeaders=[dict(name='Content-Type',value='image/png' if image else 'text/html')],
                    body=base64.b64encode(body).decode()), session=msg['sessionId'])
            if msg.get('method') == 'Runtime.exceptionThrown':
                print(msg['params']['exceptionDetails'])
            if msg.get('id') == mid:
                if 'error' in msg:
                    raise RuntimeError(msg['error'])
                return msg['result']

    def evaluate(self, expression):
        result = self.call('Runtime.evaluate', dict(expression=expression, returnByValue=True))
        return result['result'].get('value')

    def wait(self, expression):
        for _ in range(210):
            if self.evaluate(expression):
                return
            time.sleep(.1)
        raise RuntimeError('Timed out waiting for ' + expression)

    def texts(self):
        tree = self.call('Accessibility.getFullAXTree')
        return [n.get('name',{}).get('value') for n in tree['nodes']]

    def see(self, text, seconds=10):
        end = time.time() + seconds
        while not any(text in (item or '') for item in self.texts()):
            if time.time() > end:
                raise AssertionError(text + ' not in ' + str(self.texts()))
            time.sleep(.1)

    def click(self, *names):
        nodes = self.call('Accessibility.getFullAXTree')['nodes']
        button = next(node for node in nodes if node.get('role',{}).get('value')=='button' and node['name']['value'].endswith(names))
        handle = self.call('DOM.resolveNode',dict(backendNodeId=button['backendDOMNodeId']))
        self.call('Runtime.callFunctionOn',dict(objectId=handle['object']['objectId'],functionDeclaration='function(){this.click()}'))

    def test(self):
        target = self.call('Target.createTarget', dict(url='about:blank'))['targetId']
        self.session = self.call('Target.attachToTarget',dict(targetId=target,flatten=True))['sessionId']
        self.call('Runtime.enable')
        self.call('Page.navigate',dict(url=(ROOT/'tests/index.html').as_uri()))
        self.wait("['PASS','FAIL'].includes(document.title)")
        print(self.evaluate("document.querySelector('pre').innerText"), flush=True)
        assert self.evaluate("document.title") == 'PASS'
        self.call('Page.navigate',dict(url=(ROOT/'index.html').as_uri()))
        self.wait("!!document.querySelector('.review')")
        for width in [390, 810, 1366]:
            self.call('Emulation.setDeviceMetricsOverride',dict(width=width,height=840,deviceScaleFactor=1,mobile=False))
            assert self.evaluate('document.documentElement.scrollWidth <= innerWidth')
        for scenario, text in [('concerns','This listing shows signs of AI'),('disclosure','The picture looks AI-made'),('quiet','No signs of AI found')]:
            self.evaluate("document.querySelector('select').value='"+scenario+"';render()")
            self.see('Checking for AI…')
            self.see(text)
        print('PASS demo scenarios and widths',flush=True)
        extension = self.call('Extensions.loadUnpacked',dict(path=str(ROOT/'extension')),page=False)
        print('Loaded extension',extension,flush=True)
        self.call('Fetch.enable', dict(patterns=[dict(urlPattern='https://www.amazon.com/*')]))
        self.call('Page.navigate',dict(url='https://www.amazon.com/Test-Book/dp/TEST123456'))
        self.wait("!!document.querySelector('#slop-owl-report')")
        assert self.evaluate("document.querySelector('#slop-owl-report').nextElementSibling.id") == 'ppd'
        # The bar spans the page and pushes the picture and title down together.
        assert self.evaluate("(() => {const box = id => document.querySelector(id).getBoundingClientRect(); const bar = box('#slop-owl-report'); return bar.width >= box('#ppd').width && bar.height < 120 && box('#leftCol').top >= bar.bottom && Math.abs(box('#leftCol').top - box('#centerCol').top) < 30})()")
        # DNS is blocked, so the first scan must admit that it couldn't see the picture.
        self.see('We could not check the pictures', 60)
        self.click('See more')
        self.see('Not checked yet')
        print('PASS bar above the listing and honest failure',flush=True)

        tab = self.session
        targets = self.call('Target.getTargets',page=False)['targetInfos']
        hidden = next(t for t in targets if t['url'].endswith('/offscreen.html'))
        self.session = self.call('Target.attachToTarget', dict(targetId=hidden['targetId'],flatten=True),page=False)['sessionId']
        self.call('Fetch.enable', dict(patterns=[dict(urlPattern='https://m.media-amazon.com/*')]))
        self.session = tab
        assert 'Check again' not in self.texts()
        self.call('Page.reload')
        self.see('The picture looks AI-made', 90)
        print('PASS detector flags a known AI picture in the extension',flush=True)

        self.click('See why')
        self.see('Checked 1 at the top of the page and 0 in the description.')
        self.click('Check the description pictures')
        self.see('1 review mentions AI', 30)
        print('PASS reviews loaded on request',flush=True)
        self.see('2 of 2 pictures look AI-made', 60)
        print('PASS description picture found after it loads',flush=True)
        self.see('Checked 1 at the top of the page and 1 in the description.')
        assert 'Check the description pictures' not in self.texts()
        self.evaluate("document.querySelector('#productTitle').textContent = 'Test book, blue'; document.querySelector('#slop-owl-report').remove()")
        self.wait("document.querySelector('#slop-owl-report')?.nextElementSibling.id === 'ppd'")
        self.see('2 of 2 pictures look AI-made', 60)
        print('PASS bar returns after Amazon redraws the listing',flush=True)

        self.call('Page.navigate',dict(url='https://www.amazon.com/dp/SLOW123456'))
        self.see('The picture looks AI-made', 60)
        self.click('See why')
        self.click('Check the description pictures')
        self.see('Looking down the page')
        self.see('4 of 4 pictures look AI-made', 60)
        self.see('Description picture 3, click to enlarge.')
        print('PASS slow description in an unknown layout',flush=True)

        assert 'Check a different picture' not in self.texts()
        self.call('Page.navigate',dict(url='https://www.amazon.com/product-reviews/TEST123456/?filterByStar=one_star'))
        self.see('2 reviews mention AI', 20)
        assert self.evaluate("document.querySelector('#slop-owl-report').nextElementSibling.id") == 'cm_cr-review_list'
        print('PASS 1-star review page',flush=True)

if __name__ == '__main__':
    with tempfile.TemporaryDirectory(prefix='slop-owl-') as profile:
        browser = Browser(profile)
        try:
            browser.test()
        finally:
            if browser.chrome.poll() is None:
                browser.send('Browser.close',page=False)
            browser.chrome.wait(timeout=8)
