# Hugo

## absURL

Source: https://gohugo.io/functions/urls/absurl/ (Hugo 0.147.9)

- `absURL` returns an absolute URL built from the site's `baseURL`
- An input that is already an absolute URL (such as a post's Cloudinary `shareImage`) is returned unchanged
- `baseURL` is overridden per deploy context in `netlify.toml`, so `og:image` points at the right host for previews and production

## Generated share images

Sources: https://gohugo.io/functions/images/text/, https://gohugo.io/functions/images/overlay/, https://gohugo.io/methods/resource/crop/ (Hugo 0.147.9), https://github.com/gohugoio/hugo/blob/v0.147.9/resources/images/text.go

- `images.Text TEXT OPTIONS` returns a filter that draws text with a TrueType `font` resource at `size` px, `color`, `x`/`y` offset and `linespacing` px between lines
- `alignx` (0.141.0+) and `aligny` (0.147.0+) accept `center`, so a title can be centred on its `x`/`y` point
- Text wraps on spaces; with `alignx "center"` the wrap width is `min(imageWidth - 20 - x, x) * 2`, so a full-width canvas wraps almost edge to edge
- `.Crop "WxH Center"` cuts a region without resizing; cropping the empty middle of `share-base.png` gives a narrower canvas so the title wraps with margins
- `images.Overlay RESOURCE X Y` draws a resource on top of the image at the given offset from the top left
- `images.Filter` / `.Filter` apply filters and the result is cached under `resources/_gen`
- The font is Inter Bold 4.1 from https://github.com/rsms/inter/releases/tag/v4.1 (SIL Open Font License, see `Licenses/Inter`)

## js.Build

Sources: https://github.com/gohugoio/hugo/blob/v0.147.9/docs/content/en/functions/js/Build.md, https://github.com/gohugoio/hugo/blob/v0.147.9/docs/content/en/configuration/introduction.md (Hugo 0.147.9)

- `js.Build` runs the esbuild that is inside Hugo, so TypeScript needs no `package.json`. It removes the types but does not check them
- `target` sets the language level of the output (default `esnext`), and `minify` makes the file smaller
- An environment variable such as `HUGO_PARAMS_ASKURL` overrides `askUrl` under `[params]`. The question box is only in the pages when `askUrl` has a value

## Image render hook

Source: https://github.com/gohugoio/hugo/blob/v0.147.9/docs/content/en/render-hooks/images.md (Hugo 0.147.9)

- `layouts/_default/_markup/render-image.html` overrides how every Markdown image (`![alt](src "title")`) is rendered to HTML
- The context provides `.Destination`, `.PlainText`, `.Text`, `.Title`, `.IsBlock`, `.Ordinal` and `.Page`
- Use `{{- -}}` to trim whitespace, since images are inline elements
- Hugo's embedded image render hook is disabled by default, and a custom render hook overrides it anyway

## Dark versions of images

Sources: https://gohugo.io/functions/os/fileexists/, https://gohugo.io/functions/path/ext/, https://gohugo.io/functions/strings/trimsuffix/ (docs read November 2026; the site is on Hugo 0.147.9)

- `fileExists PATH` (alias of `os.FileExists`) returns a bool; it resolves the path relative to the project root, then each module's root, then the `content` directory, and a leading `/` is optional
- `path.Ext PATH` returns the extension with its dot (`.png`), or an empty string when the last element has no dot
- `strings.TrimSuffix SUFFIX STRING` takes the suffix first and returns the string unchanged if it doesn't end with it
- The image render hook checks for `static/<path>-dark.<ext>` next to a root-relative image and, when it exists, renders both, shown by theme with `.image--light` and `.image--dark`

## Hiding a page from search engines

Sources: https://gohugo.io/templates/sitemap/, https://developers.google.com/search/docs/crawling-indexing/block-indexing (Hugo 0.147.9)

- `sitemap.disable: true` in front matter leaves the page out of `sitemap.xml`
- `noindex: true` in front matter is our own parameter. `layouts/_default/baseof.html` reads it to set the robots tag
- Do not also block the page in `layouts/robots.txt`, because a crawler must read the page to see `noindex`
