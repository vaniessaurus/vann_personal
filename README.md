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
| `assets` | The font, the colours (`style.css`) and the moving parts (`.js`). You can leave this folder alone |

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
3. Near the top, find the line with `#week-19`. Copy it, paste it after itself, and change it to week 20.
4. In `internship.html`, change `data-done="19"` to `data-done="20"`, and change "19 weeks written, 13 still to come."

To give the logbook to a lecturer: open the page, click **Show all weeks**, then **Print or save as PDF**.

## How the big lines work

Each big line looks like this:

```html
<article class="f" data-bg="orange" data-move="out" data-at="c">
  <p class="k">Small words above</p>
  <p class="t">The big line.</p>
  <p class="s">Small words below</p>
</article>
```

- `data-bg` is the colour: `white`, `black` or `orange`.
- `data-at` is where it sits: `c` middle, `l` left, `r` right, `tl` `tr` top corners, `bl` `br` bottom corners.
- `data-move` is how you travel there. `in` goes through the dot of the line before. `out` pulls back until the line before becomes the dot of this one. The others are `left`, `right`, `up`, `fall`, `floor`, `sky`, `east`, `west`, `corner`, `roll`, `unroll` and `behind`.
- For `in` and `out`, the two lines need different colours.
- `data-weight` is how bold it is, from `0` (thin) to `1` (bold). Add `data-grow` to make it grow bolder as you arrive.

The site also works with motion turned off: the lines become a normal page.

The font is Onest, free to use under the SIL Open Font License (`assets/onest-license.txt`).
