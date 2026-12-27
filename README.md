# Vaniessa's internship website

My internship at Tupai AI, 10 August 2026 to 22 March 2027.

**This project is private. Nothing here is on the internet yet.**

## See the website

Download the project, open the folder and double-click `index.html`.

## What is in here

| File or folder | What it is |
|---|---|
| `index.html` | About me (the first page) |
| `internship.html`, `tupai.html` | My internship, About Tupai |
| `logbook.html` | The whole logbook, word for word from the Word report. All the weeks are in this one file |
| `reports.html` and the `reports` folder | The list of reports, and one page for each report |
| `projects.html` and the `projects` folder | The list of projects, and one page for each project |
| `mini-projects.html`, `skills.html`, `reflection.html`, `gallery.html`, `appendix.html` | The other pages |
| `assets` | The font, the colours and sizes (`style.css`), the small sounds (`sound.js`) and the moving parts (the other `.js` files). You can leave this folder alone |

## Change some words

Open the page on GitHub, click the pencil, change the words between the tags, then click **Commit changes**.
You will see each sentence twice when it is one of the big lines: once near the top (the big line) and once lower down (the full version).

## Finish a missing part

Search the project for `PLACEHOLDER`. Each one says what is needed.

## Add a picture

1. Put the picture in `assets/pictures`.
2. Find `Picture to add` on the page where it belongs.
3. Change `<div><span>Picture to add</span></div>` to:

```html
<div><img src="../assets/pictures/my-picture.jpg" alt="Say what is in the picture"></div>
```

On `gallery.html`, leave out the `../` at the start.

Before you add a picture, check that my face and students' faces can't be seen.

## Add a new week

Everything is in `logbook.html`.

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
<article class="f" data-bg="black" data-move="tide.lines" data-fig="list">
  <p class="k">The media rabbit hole</p>
  <p class="t">Media is a broad field. That’s <b>exactly what I like</b> about it.</p>
  <p class="s">One or two sentences that explain the big line.</p>
  <ul class="d"><li>Social media</li><li>Advertising</li></ul>
</article>
```

- `k` is the name of the chapter. Pages next to each other with the same name make one piece of the row at the bottom.
- `t` is the big line. Put `<b>` around the few words to colour. The full stop at the end becomes the orange dot.
- `s` explains the big line. `d` is only for pages with a list or labels.
- `data-bg` is the colour: `white`, `black` or `orange`. Backgrounds are always plain.
- Title pages have `class="f ttl"` and sit in the middle. Every other page starts from the same left edge.

**The dots.** There are 32 small dots, one for each week of the internship, and one more that stands for me. `data-fig` says what they draw:
`hello` `eye` `two` `venn` `list` `half` `play` `tidy` `lead` `loop` `apart` `dream` `grow` `pin` `ask` `bounce` `week` `uneven` `weeks` `hill` `lens` `road` `each` `pair` `walk` `stairs` `bubble` `between` `camera` `crowd` `gather` `count` `tick` `pile` `lap` `bars`.
Only use a picture that says the same thing as the sentence. Leave `data-fig` out for a page with words only.

**The movement.** `data-move` is how you travel to the page. Try not to use the same one twice in a story.
- These need a different colour from the page before: `in` (through the dot), `out` (pull back until the page before becomes the dot), `dots` (printed in dots), `bars` (columns rise), `tide` (a wave), `cut` (the page is sliced open), `card` (the old page is thrown away), `deal` (the new page is thrown in).
- `swap` needs the same colour: only the letters change.
- These turn or move the view: `left`, `right`, `up`, `fall`, `floor`, `sky`, `east`, `west`, `corner`, `roll`, `unroll`, `behind`.
- After a full stop, you can add how the letters arrive: `rise`, `gather`, `comb`, `bend`, `wave`, `lines` or `write`.

## The sounds

Sound is off until someone turns it on, and the site remembers the choice. There is no music and there are no sound files: the browser makes each sound.
To make everything louder or quieter, open `assets/sound.js` and change `VOLUME` near the top (0 is silent, 1 is loudest).

The site also works with motion turned off: the lines become a normal page.

The font is Onest, free to use under the SIL Open Font License (`assets/onest-license.txt`).
