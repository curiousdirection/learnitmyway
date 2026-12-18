---
name: social-post
description: Draft LinkedIn and X (Twitter) posts and a matching image that share one concept from a blog article in content/post/. Use when asked to write, prep or draft a social media post about an article.
---

# Social post

Each post shares one concept from an article in `content/post/`. The article is only the source. The post teaches the concept, so it is useful to people who never read the article.

## Steps

1. Read the article. If the user did not name a concept, list the concepts that could each be one post (one line each) and ask which one to do.
2. Write the image content first, then the post text. The image explains the concept, so the text does not repeat it.
3. Make the image (see below).
4. Give the LinkedIn text and the X text, each in its own code block, so that "•" characters copy as text. The X post and the LinkedIn post use the same image.

## LinkedIn text

- Short: about 60–100 words, not counting the last two lines.
- Start with a short line that matches the image title, for example a question.
- Focus on the knowledge, not on the project or the article. Start with the general concept, then give the specific case from the article, so that readers who don't know the project can follow.
- End with these two lines, each in its own paragraph:
  1. The article link: "I wrote about how I applied this <pattern, idea or technique> building <what the article is about>: learnitmyway.com/<slug>".
  2. The follow line, word for word: "I build classic system design problems and share what's worth learning. Follow along if that's useful."
- Use the tone of voice of the articles: plain, direct, first person, no hype.
- Do not use filler phrases that sound generated, for example "X matters more than most people think" or "That sounds great until…". State the facts.
- Use "•" for bullets. LinkedIn has no list formatting.
- Tell the user that LinkedIn can remove empty lines on paste. They can add them back in the editor, or paste with Cmd+Shift+V.

## X text

X gives less reach to posts with external links, so the link goes in a reply, not in the main post.

- Main post: at most 280 characters, with no link. The same opening line and the same key point as the LinkedIn text, cut down. No bullets. It must make sense without the article.
- Reply: one short line with the link to the article, for example "I learnt this building <what the article is about>: learnitmyway.com/<slug>". A link counts as 23 characters.
- Give the main post and the reply each in its own code block.
- Count the characters of both before you give them to the user.

## Image

Copy `template.html` to a scratch folder. Set the label (the topic) and the title (the concept in a few words). Then pick the layout that fits the concept and replace the `.cards` block:

- **Comparison** (two options, such as 301 vs 302, or Redis vs Postgres): keep `.cards`. Give one `.big` the `accent` class.
- **Key number** (one figure, such as "12k requests per second"):
  ```html
  <div class="stat">
    <div class="big accent">12k</div>
    <p>requests per second from 1 billion redirects a day</p>
  </div>
  ```
- **Steps** (an order of things, 2–4 items):
  ```html
  <ol class="steps">
    <li>First step</li>
    <li>Second step</li>
  </ol>
  ```

Keep the text on the image short: the image says what, the post says why. Do not add a summary line to the image if the post text has it.

X can crop images in the timeline. Tell the user to check the preview before they post.

The colours and fonts come from the dark theme in `assets/css/styles.css`. If that file changed, update the template to match.

Render a PNG at 2x with headless Chrome. Set `--height` in the template and the window height to the same value:

```sh
google-chrome --headless --hide-scrollbars --force-device-scale-factor=2 \
  --window-size=1080,810 --screenshot=post.png file://$PWD/post.html
```

Use 810 (4:3) by default. If the content is shorter, reduce the height rather than leave large gaps. Do not go above 1350 (4:5).

Look at the PNG before you give it to the user. Check that no text is cut off and the spacing is even.
