# Vaniessa's internship website

My internship at Tupai AI, 10 August 2026 to 22 March 2027.

**The website: https://vaniessaurus.github.io/vann_personal/**

## See the website

Open the link above. To see it without the internet, download the project, extract the ZIP, open the folder and double-click `index.html`.

## Switch the website on or off

GitHub Pages is the free service that turns this project into a website. In this project on GitHub:

1. Go to **Settings**, then **General**. At the very bottom, click **Change visibility** and make it public. (The free plan only does this for public projects.)
2. Go to **Settings**, then **Pages**. Under **Source**, choose **Deploy from a branch**. Under **Branch**, choose `claude/festive-lovelace-x5ewzt` and `/ (root)`, then click **Save**.

To take the website down, make the project private again.

If the address ever changes, run `python3 tools/set_address.py` with the new one.

## Change the website with Claude

Open Claude Code, choose this project, and say what to change in normal words. Claude changes the files here and saves them, and the website updates by itself a minute or so later.

Three private pages inside Claude show the same site. Only I can open them, and printing doesn't work there:

- [prototype](https://claude.ai/artifact/4sDHLYmRkgTpN5PAoKZpQL): a Design canvas where every word, shape and picture can be edited by hand, and played like the real site. `node tools/canvas/build.js FOLDER` made its first version from the website. The canvas has its own look (liquid glass on black and white, orange only as an accent), which the website does not have yet: it lives in `light.js`, `glass.js` and `glass.css` in `tools/canvas/`. Edits on the canvas stay on the canvas: they do not change the website, and building it again would not include them, so never send a new build over it without copying those edits first.
- [mockup previews](https://claude.ai/artifact/MBBoiu1ek8oz3JnpDUQoKa): a desktop tab and a mobile tab. `tools/one_page.py` makes its files.
- [drafts](https://claude.ai/artifact/3UCr4oi6DiTsQfqZXmUYzC): the site by itself.

They are copies. Changing something there doesn't change the website, and they don't update by themselves: ask Claude to update them.

## What is in here

| File or folder | What it is |
|---|---|
| `index.html` | About me (the first page) |
| `internship.html`, `tupai.html` | My internship, About Tupai |
| `logbook.html` | The whole logbook, word for word from the Word report. All the weeks are in this one file |
| `reports.html` and the `reports` folder | The list of reports, and one page for each report |
| `projects.html` and the `projects` folder | The list of projects, and one page for each project |
| `mini-projects.html`, `skills.html`, `reflection.html`, `gallery.html`, `appendix.html` | The other pages |
| `assets` | The font, the colours and sizes (`style.css`), the sounds (`sound.js`), the drawn pictures (`pictures.js`) and the moving parts (the other `.js` files). You can leave this folder alone |

## Change some words

Open the page on GitHub, click the pencil, change the words between the tags, then click **Commit changes**.
You will see each sentence twice when it is one of the big lines: once near the top (the big line) and once lower down (the full version).

## Finish a missing part

Search the project for `PLACEHOLDER`. Each one says what is needed. Visitors can't see these notes. Write the missing words in the sentence next to the note, then delete the note.

## Add a picture

1. Put the picture in `assets/pictures`.
2. Find `Picture coming soon` on the page where it belongs. On a project page, visitors don't see the empty frame until it has a picture.
3. Change `<div><span>Picture coming soon</span></div>` to:

```html
<div><img src="../assets/pictures/my-picture.jpg" alt="Say what is in the picture"></div>
```

On `gallery.html`, leave out the `../` at the start.

Before you add a picture, check that my face and students' faces can't be seen.

## Add a new week

Everything is in `logbook.html`. When the last week is in, delete the line that says "Week 20 onwards will be added here".

1. Find `<article class="wk" id="week-19"`. Copy from there down to the next `</article>`, and paste it right below.
2. In the copy, change `week-19` to `week-20`, `w19` to `w20` (it appears twice), and then the words.
3. Each day has a big number beside it, written as `data-n="14"`. Change it to the new date.
4. A supervisor's comment about one day looks like `<p class="say"><b>Supervisor’s Comment:</b> ...</p>`. Delete that line if a day has no comment.
5. Near the top, find the line with `#week-19`. Copy it, paste it after itself, and change it to week 20.
6. In `internship.html`, change `data-done="19"` to `data-done="20"`, and change "19 are written up in my logbook, day by day. 13 are still to come."

To give the logbook to a lecturer: open the page, click **Show all weeks**, then **Print or save as PDF**.

## How the story pages work

One scroll, swipe or key press moves one page, and it holds there. Each page is one part of the story and looks like this:

```html
<article class="f" data-bg="black" data-move="tide.lines" data-picture="list">
  <p class="k">The media rabbit hole</p>
  <p class="t">Media is a broad field. That’s <b>exactly what I like</b> about it.</p>
  <p class="s">One or two sentences that explain the big line.</p>
  <ul class="d"><li>Social media</li><li>Advertising</li></ul>
</article>
```

- `k` is the name of the chapter. Pages next to each other with the same name make one piece of the row at the bottom.
- `t` is the big line. Put `<b>` around the few words to colour. The full stop at the end is coloured for you.
- `s` explains the big line. `d` holds the words that go inside the picture, such as the lines of a list.
- `data-bg` is the colour: `white`, `black` or `orange`. Backgrounds are always plain.
- Title pages have `class="f ttl"` and sit in the middle. Every other page starts from the same left edge.

**The pictures.** Each page can have one simple drawing that shows what the sentence says. `data-picture` is its name, and they are all drawn in `assets/pictures.js`:

| Name | What it draws |
|---|---|
| `pass` `nameplate` | An intern pass, a President nameplate |
| `list` `checklist` `facts` | Lines that appear one by one, boxes that get ticked, small cards |
| `attention` `apps` `camera` `chat` `voices` `megaphone` | Phones, a camera, messages, people talking |
| `apart` `join` `halves` `middle` `versus` | Two things kept apart, joined, split or compared |
| `cycle` `routes` `map` `signpost` | A process that goes round, several ways to one place, a map, a sign |
| `search` `browser` `dashboard` `magnifier` | A search box, a web page, numbers on a screen, a closer look |
| `days` `planner` `weeks` `countdown` `stopwatch` | An office week, a week plan, all 32 weeks, days left, a timer |
| `exercise` `tries` `exam` `teachers` `storybook` | A Maths question, wrong answers before the right one, an exam paper, ways to teach, a storybook |
| `dream` `sprout` `heart` `door` `untangle` `loading` | A big dream, something growing, something I love, an open door, a knot coming loose, still loading |
| `interview` `approved` `tools` `pileup` `bars` | An interview, a stamp, a set of tools, work piling up, a bar chart |

Only use a picture that says the same thing as the sentence. Leave `data-picture` out for a page with words only. Anyone can click or tap a picture to play it again.

**The movement.** `data-move` is how you travel to the page. Try not to use the same one twice in a story.
- These need a different colour from the page before: `in` (through the full stop), `out` (pull back until the page before becomes the full stop), `tiles` (squares spread out from the full stop), `bars` (columns rise), `tide` (a wave), `cut` (the page is sliced open), `card` (the old page is thrown away), `deal` (the new page is thrown in).
- `swap` needs the same colour: only the letters change.
- These turn or move the view: `left`, `right`, `up`, `fall`, `floor`, `sky`, `east`, `west`, `corner`, `roll`, `unroll`, `behind`.
- After a full stop, you can add how the letters arrive: `rise`, `gather`, `comb`, `bend`, `wave`, `lines` or `write`.

## The sounds

Sound is off until someone clicks **Start with sound** or the speaker in the menu, and the site remembers the choice. There is no music and there are no sound files: the browser makes each sound.
- Every scroll has a swoosh, and each kind of movement has its own.
- The pictures make small sounds that match what they show, such as a tick, a stamp or a camera click.

To make everything louder or quieter, open `assets/sound.js` and change `VOLUME` near the top (0 is silent, 1 is loudest).

## If the site looks still

Some computers are set to show less movement, and some browsers have their graphics turned off. Then the site shows a still version: the same pages and pictures, one under the other. The first page says why, and has a button to play the full version.
Anyone can also click **Turn movement off** or **Turn movement on** at the very bottom of every page.

The font is Onest, free to use under the SIL Open Font License (`assets/onest-license.txt`).
