# Partner logos

These five are in place and wired up. To swap one, overwrite the file with the
same name — the marquee picks it up with no code change. If a file is missing,
that partner falls back to a styled name plate rather than a broken image.

| Partner           | File                | Size    |
| ----------------- | ------------------- | ------- |
| Sterling Bank     | `sterling-bank.png` | 299×136 |
| Café One          | `cafe-one.png`      | 239×262 |
| Marriott Hotel    | `marriott.png`      | 407×320 |
| Made by Nigerians | `mbn.png`           | 727×222 |
| Torrista          | `torrista.png`      | 429×94  |

All five were cropped from the supplied originals to remove background padding.
Café One arrived as white artwork on a solid black square; the black was knocked
out to transparency and the mark repainted dark, so it sits on the white card
like the others instead of in a black box.

## Replacing one

- **Transparent PNG or SVG.** A solid background box will show against the card.
- **Cropped tight to the mark** — the card renders it at up to 72px tall, so
  padding inside the file makes the logo look small.
- **Roughly 400×160px** or larger.

Logos render in full colour and lift slightly on hover. Aspect ratios vary
widely here (0.9:1 for Marriott's stacked mark up to 4.6:1 for the Torrista
wordmark); the CSS bounds both width and height and letterboxes each one, so a
new logo of any shape will fit without changes.

Use each brand's official logo as supplied by them, and only list partners who
have agreed to appear.
