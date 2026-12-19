# Chrome Web Store form: what to paste

Upload `dist/slop-owl.zip`. The name and short summary come from the extension itself.

## Store listing

**Description**

```
Slop Owl checks Amazon listings for signs of AI and tells you what it found in plain English.

Open a product and a large colored bar appears above the pictures and title. It fills a "Signs of AI" meter as it finds clues. Click the bar to see the reasons.

WHAT IT CHECKS
• Pictures: looks for patterns that AI picture tools leave behind
• Reviews: finds buyers on the page who mention AI or related problems
• Description: finds statements that AI was used

MADE TO BE EASY
• Starts by itself when you open a listing
• Big text and clear colors
• Click a picture in the report to see it larger

PRIVATE
• Checks run on your own computer
• No account, ads or tracking

GOOD TO KNOW
Slop Owl is sometimes wrong. It can miss AI pictures, and it can flag computer drawings or heavily edited photos by mistake. Look at buyers' own photos before you decide.

Works on English listings on Amazon.com, .ca, .co.uk, .com.au and .in. The download is large (about 45 MB) because the picture checker is included.

Slop Owl is free. Tips are optional and unlock nothing.

Slop Owl is an independent project and is not affiliated with or endorsed by Amazon.
```

**Category:** Shopping. **Language:** English.

**Images**

| Field | File |
| --- | --- |
| Store icon | `extension/icons/128.png` |
| Screenshots, in order | `store/1-answer.png`, `store/2-reasons.png`, `store/3-reviews.png` |
| Small promo tile | `store/promo-440x280.png` |
| Marquee promo tile | `store/marquee-1400x560.png` |

**Homepage URL:** https://github.com/MichaelPekala/amazon-slop-detector

**Support URL:** https://github.com/MichaelPekala/amazon-slop-detector/issues

## Privacy

**Single purpose**

```
Checks the Amazon listing the user is viewing for signs of AI-generated content and shows the result on that page.
```

**offscreen justification**

```
Runs the bundled picture checker in a hidden extension page. The page decodes product pictures and runs a WebAssembly model on the user's computer. A service worker can be stopped at any time and would have to reload the 44 MB model. The hidden page closes after three idle minutes.
```

**Host permission justification**

```
Access to Amazon product and review pages lets the extension read the listing's title, description, pictures and visible reviews, and show the result bar. Access to the three Amazon image hosts lets it download the listing's pictures and check them on the user's computer. Requests leave out cookies and the referring page. Nothing is sent to the developer.
```

**Remote code:** No, I am not using remote code. (The model and all scripts are inside the package.)

**Data usage:** tick **Website content** only. Google counts reading a page as handling user data, even when it stays on the computer. Then tick the certifications after reading them.

**Privacy policy URL:** https://github.com/MichaelPekala/amazon-slop-detector/blob/main/PRIVACY.md

## Distribution

Free, Public, All regions.

## Test instructions

```
No account is needed.
1. Open any product page on https://www.amazon.com/ (a coloring book works well).
2. A bar with an owl appears above the pictures and title. The first picture check can take several seconds while the model loads.
3. Click the bar to see the pictures, reviews and description results.
4. Click the toolbar icon on any other site to open the help page.
```
