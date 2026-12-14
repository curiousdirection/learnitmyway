---
name: linkedin-post
description: Draft a LinkedIn post and a matching image that share one concept from a blog article. Use when asked to write, prep or draft a LinkedIn post.
---

# LinkedIn post

Each post shares one concept from an article in `content/post/`. The article is only the source. The post teaches the concept.

## Steps

1. Read the source article. If the user did not name the concept, ask which one.
2. Write the image content first, then the post text. The image explains the concept, so the text does not repeat it.
3. Make the image (see below).
4. Give the post text in a code block, so that "•" characters copy as text.

## Post text

- Short: about 60–100 words.
- Start with a short line that matches the image title, for example "301 or 302?".
- Focus on the knowledge, not on the project. Mention the project only in the last line, with a link: "I learnt this building a URL shortener: learnitmyway.com/url-shortener".
- Use the tone of voice of the articles: plain, direct, first person, no hype.
- Do not use filler phrases that sound generated, for example "X matters more than most people think" or "That sounds great until…". State the facts.
- Use "•" for bullets. LinkedIn has no list formatting.
- Tell the user that LinkedIn can remove empty lines on paste. They can add them back in the editor, or paste with Cmd+Shift+V.

## Image

Copy `template.html`, change the label, title, the two cards and the colour of each code. Keep the layout: label, serif title, dotted rule, two cards, domain. Do not add a summary line: the post text has it.

The colours come from the dark theme in `assets/css/styles.css`. If that file changed, update the template to match.

Render a PNG at 2x with headless Chrome:

```sh
google-chrome --headless --hide-scrollbars --force-device-scale-factor=2 \
  --window-size=1080,810 --screenshot=post.png file://$PWD/post.html
```

Look at the PNG before you give it to the user. Check that no text is cut off and the spacing is even. If the content is shorter, reduce the height rather than leave large gaps.
