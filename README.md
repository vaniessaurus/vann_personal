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

- [prototype](https://claude.ai/artifact/4sDHLYmRkgTpN5PAoKZpQL): a Design canvas where every word, shape and picture can be edited by hand, and played like the real site. Edits there stay there until I ask Claude to bring them to the website. Claude does that with `node tools/from_canvas.js FOLDER`, which first lists every line that would change, so words changed only on the website don't get lost.
- [mockup previews](https://claude.ai/artifact/MBBoiu1ek8oz3JnpDUQoKa): a desktop tab and a mobile tab. `tools/one_page.py` makes its files.
- [drafts](https://claude.ai/artifact/3UCr4oi6DiTsQfqZXmUYzC): the site by itself.

They are copies. They don't update by themselves: ask Claude to update them.

## What is in here

| File or folder | What it is |
|---|---|
| `index.html` | About me (the first page) |
| `internship.html`, `tupai.html` | My internship, About Tupai |
| `logbook.html` | The whole logbook, word for word from the Word report. All the weeks are in this one file |
| `reports.html` and the `reports` folder | The list of reports, and one page for each report |
| `projects.html` and the `projects` folder | The list of projects, and one page for each project |
| `mini-projects.html`, `skills.html`, `reflection.html`, `gallery.html`, `appendix.html` | The other pages |
| `assets` | The font, the colours, sizes and glass (`style.css`), the sounds (`sound.js`), the light (`light.js`), the flights from screen to screen (`fly.js`), how the picture leans towards your pointer (`glass.js`) and everything that can be clicked (`site.js`). You can leave this folder alone |
| `tools` | Things Claude uses to build the site. Visitors never see them |

## Change some words

Open the page on GitHub, click the pencil, change the words between the tags, then click **Commit changes**.
You will see each sentence twice when it is one of the big lines: once near the top (the big line) and once lower down (the full version).
A big line has `<br>` where it starts a new line. If your new words are longer or shorter, move the `<br>` or take it out. If something looks wrong afterwards, ask Claude to tidy it.

## Finish a missing part

Search the project for `PLACEHOLDER`. Each one says what is needed. Visitors can't see these notes. Write the missing words in the sentence next to the note, then delete the note.

## Add a picture

1. Put the picture in `assets/pictures`.
2. Find `Picture coming soon` on the page where it belongs. On a project page, visitors don't see the empty frame until it has a picture.
3. Change that whole piece, from `<div class="g` up to `Picture coming soon</div>`, to:

```html
<img src="../assets/pictures/my-picture.jpg" alt="Say what is in the picture">
```

On `gallery.html`, leave out the `../` at the start.

Before you add a picture, check that my face and students' faces can't be seen.

## Add a new week

Everything is in `logbook.html`. When the last week is in, delete the line that says "Week 20 onwards will be added here".

1. Find `<article class="wk" id="week-19"`. Copy from there down to the next `</article>`, and paste it right below.
2. In the copy, change `week-19` to `week-20`, `w19` to `w20` (it appears twice), and then the words.
3. Each day has a big number beside it, written as `<span class="n">14</span>`. Change it to the new date.
4. A supervisor's comment about one day looks like `<p class="say"><b>Supervisor’s Comment:</b> ...</p>`. Delete that line if a day has no comment.
5. Near the top, find the line with `#week-19`. Copy it, paste it after itself, and change it to week 20.
6. In `internship.html`, change "19 are written up in my logbook, day by day. 13 are still to come." The picture beside it colours in one square for each finished week. Ask Claude to colour the next one.

Or just send Claude the new week and it does all of this.

To give the logbook to a lecturer: open the page, click **Show all weeks**, then **Print or save as PDF**.

## How the story pages work

One scroll, swipe or key press moves one screen, and it holds there. Each screen is one part of the story, and its words are plain text in the page:

- `class="k"` is the name of the chapter. Screens next to each other with the same name make one piece of the row at the bottom.
- `class="t"` is the big line. The words to colour are inside `<span style="color: ...">`.
- `class="s"` explains the big line.
- `class="pic"` is the picture that shows what the sentence says. Every shape and word in it is real, too. Anyone can click or tap a picture to play it again.

**The look.** Backgrounds are black or white with a slow light behind them. Orange is only for accents, because words on orange are hard to read. The shapes are glass: they keep their own colour, and `style.css` adds the light on them.

**The movement.** All the screens of a story hang in one deep space, and you fly from one to the next. `data-move` says how you fly to that screen:

| Word | What it does |
| --- | --- |
| `dive` | Pulls you in, right through the full stop of the screen before. With `dive pic` you go through its picture |
| `push` | Pushes you back, and the next screen comes over your shoulder |
| `fling` | Throws you into a far corner. Add `left` or `right`, and `up` or `down` |
| `swing` | Takes you round a corner. Add `left` or `right` |
| `floor`, `sky` | Over the top and down to the floor, or underneath and up |
| `drop`, `lift` | You fall, or you shoot straight up |
| `whip` | A fast look to the side. Add `left` or `right` |
| `slide` | Down a slope. Add `left` or `right` |
| `spiral` | A corkscrew, down into the next screen. Add `left` or `right` |
| `orbit` | All the way round to the back. Add `left` or `right` |

Try not to use the same one twice in a row. `data-spot="right"` goes on a screen that has its words on the right, so the light moves out of their way.

**The pictures.** All of them are drawn by `tools/pictures.py`, so they share the same shapes and corners. Change a picture there, then run `python3 tools/pictures.py`. In the page, `data-in="pop 0.4 0.6 tick"` says what a piece does when you arrive: what, when it starts, how long it takes (in seconds), and its sound.

**Speed.** The graphics chip does the moving. The website also watches how fast the computer is, and does less on a slow one.

New screens and new pictures are easiest to make on the prototype, or by asking Claude.

## The sounds

Sound is off until someone clicks **Start with sound** or the speaker in the menu, and the site remembers the choice. There is no music and there are no sound files: the browser makes each sound.
- Every scroll has a swoosh, and each kind of movement has its own.
- The pictures make small sounds that match what they show, such as a tick, a stamp or a camera click.

To make everything louder or quieter, open `assets/sound.js` and change `VOLUME` near the top (0 is silent, 1 is loudest).

## If the site looks still

Some computers are set to show less movement. Then the site shows a still version: the same screens and pictures, one under the other. The first screen says why, and has a button to play the full version.
A slow computer gets simpler glass by itself, so the site stays smooth.
Anyone can also click **Turn movement off** or **Turn movement on** at the very bottom of every page.

The font is Onest, free to use under the SIL Open Font License (`assets/onest-license.txt`).
