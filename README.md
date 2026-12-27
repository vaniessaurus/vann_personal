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
| `logbook.html` and the `logbook` folder | The list of weeks, and one page for each week |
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

1. Copy `logbook/week-19.html` and name the copy `week-20.html`. Change the words.
2. In `logbook.html`, copy the last line of the list and change it to week 20.
3. In `logbook.html` and `internship.html`, change `data-done="19"` to `data-done="20"`.

## How the big lines work

Each big line looks like this:

```html
<article class="f" data-bg="orange" data-move="pull" data-at="c">
  <p class="k">Small words above</p>
  <p class="t">The big line.</p>
  <p class="s">Small words below</p>
</article>
```

- `data-bg` is the colour: `white`, `black` or `orange`.
- `data-at` is where it sits: `c` middle, `l` left, `r` right, `tl` `tr` top corners, `bl` `br` bottom corners.
- `data-move` is how you travel there: `dive`, `pull`, `left`, `right`, `up`, `down`, `fall`, `floor`, `sky`, `roll`, `unroll`, `east`, `west`, `corner`, `behind`.
- `data-weight` is how bold it is, from `0` (thin) to `1` (bold). Add `data-grow` to make it grow bolder as you arrive.

The site also works with motion turned off: the lines become a normal page.

The font is Onest, free to use under the SIL Open Font License (`assets/onest-license.txt`).
