# <img src="extension/icons/48.png" width="36" alt=""> Slop Owl

**Spot AI-made Amazon listings before you buy.**

Slop Owl is a free Chrome extension that checks the pictures, reviews and description of an Amazon listing for signs of AI. The answer appears in a large colored bar across the top of the page, in plain English.

![Slop Owl's bar opened on a fictional book listing](docs/screenshot.png)

- **Automatic.** It starts checking when the listing opens.
- **Easy to read.** A “Signs of AI” meter fills and the bar changes color as clues turn up. Click the bar for the reasons, and click a picture to enlarge it.
- **Private.** Everything runs on your computer. There is no account and no tracking.

It is sometimes wrong. See [how accurate it is](#picture-accuracy).

## Install or update

1. [Download this repository](https://github.com/MichaelPekala/amazon-slop-detector/archive/refs/heads/main.zip) and unzip it.
2. Open `chrome://extensions` in desktop Chrome and turn on **Developer mode**. Choose **Load unpacked** and select the `extension` folder. To update later, replace the files and click the reload arrow on the Slop Owl card.
3. Open or refresh a product page on Amazon.com, .ca, .co.uk, .com.au or .in. The text checks are in English.

The toolbar icon scrolls back to the bar and opens it.

## What it checks

| Check | How | What it can miss |
| --- | --- | --- |
| Pictures | Runs an AI-picture detector on up to 12 gallery pictures and 20 pictures from the description further down. Comparison tables, icons and other products are skipped. Also looks for the [IPTC label](https://cv.iptc.org/newscodes/digitalsourcetype/) for AI media. | See the measurements below. 3D renders and heavily edited photos can be flagged by mistake. Amazon may load description pictures only after you scroll down. They are checked when they appear, or press **Check the description pictures** to scroll there and back. |
| Reviews | Looks for buyers mentioning AI, or problems such as extra fingers and garbled text, in up to 30 reviews already on the page, lowest ratings first. It never requests reviews from Amazon by itself. **Open the 1-star reviews** opens Amazon's own list in a new tab, where the bar reads those too. | Reviews on other pages. Amazon may ask you to sign in to see its 1-star list. Amazon may load reviews only near the bottom of the page. **Check the reviews** scrolls there, waits and returns. |
| Description | Looks for statements that the product was made with AI, and leftover AI instructions, in the title, bullets, description and details. | Sellers who don't say so, and unusual wording. |

| Result | When |
| --- | --- |
| This listing shows signs of AI | The main picture or at least two pictures look AI-made, a picture has an AI label, the description says AI was used, or two reviews mention AI. |
| Take a closer look | One other picture looks AI-made, a gallery picture might be AI-made, one review mentions AI, or buyers report related problems. |
| No signs of AI found | Pictures were checked and nothing was found. This does not prove a person made it. |
| We could not check the pictures | No picture could be opened. |

## Picture accuracy

Measured in Chrome on pictures that were not used to choose the cutoffs, with exact duplicates removed:

| Pictures | Flagged at all (score 6.5+) | "Looks AI-made" (score 8+) |
| --- | --- | --- |
| 133 AI pictures (GPT-4o, Midjourney 6) | 110 (83%) | 93 (70%) |
| 125 book covers | 0 | 0 |
| 200 Amazon product photos | 6 (3%) | 2 (1%) |

The Amazon photos were assumed to be real, and some may not be. These rates are per picture, so a listing with many pictures has more chances of a mistake. Newer picture tools may be harder to detect. On nine saved Amazon listings from 2025, three had a picture scoring 8 or more. One of those had garbled lettering typical of AI. Nobody knows for certain how the others were made.

Description pictures were not measured separately. They often contain graphics, so borderline scores there are ignored.

The “Signs of AI” meter adds up clues: more AI-looking pictures, seller statements and buyer complaints fill it further. It is not a probability.

Cutoffs are in `Listing.level()` in [analyze.js](extension/analyze.js).

## Privacy and permissions

Everything runs in Chrome on your computer. There is no account, API key, analytics or outside AI service. The extension downloads listing pictures from three Amazon image hosts without cookies or referrers. It saves nothing to disk itself, though Chrome may cache pictures as usual. See the [privacy policy](PRIVACY.md). The `offscreen` permission lets it keep the detector in a hidden page, which closes after three idle minutes.

The detector and its runtime make the extension about 60 MB. Their sources and licences are in [NOTICE.txt](extension/vendor/NOTICE.txt).

## Development

There is no build step.

- [content.js](extension/content.js) starts with the page, places the bar as soon as the product area arrives, and watches for changes. [analyze.js](extension/analyze.js) reads the listing and decides the result. [report.js](extension/report.js) draws the bar and the enlarged picture view.
- [reviews-page.js](extension/reviews-page.js) shows the bar on Amazon's review pages. [worker.js](extension/worker.js) passes pictures to [offscreen.js](extension/offscreen.js), which runs [detector.js](extension/detector.js).
- Run `python3 tests/browser.py` on Linux with Google Chrome. It loads the extension in a temporary profile and tests it against a sample page, including the real detector. It does not visit Amazon.
- Open [index.html](index.html) in a browser for a demo with a fictional listing and made-up picture results.
- To make the zip for the Chrome Web Store:

  ```sh
  mkdir -p dist && rm -f dist/slop-owl.zip && (cd extension && zip -qr ../dist/slop-owl.zip .)
  ```

## Demo artwork

The fictional cover at [demo/woodland.png](demo/woodland.png) was created with the built-in image generation tool. The exact [generation prompt](demo/cover-prompt.txt) is included. The sample reviews and metadata scenarios are illustrative.

## Support Slop Owl

Slop Owl is free and every feature stays free. If it helped you, you can [leave a tip with PayPal](https://www.paypal.com/donate/?business=WS2L56QJLA53L&no_recurring=0&item_name=Slop+Owl+helps+people+spot+AI-made+Amazon+listings.+It%27s+free%2C+with+no+ads+or+tracking.+A+small+tip+keeps+the+owl+watching%21&currency_code=USD).

## Not affiliated with Amazon

Slop Owl is an independent project. Amazon is a trademark of Amazon.com, Inc. or its affiliates.
