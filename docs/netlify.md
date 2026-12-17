# Netlify

Source: https://docs.netlify.com/build/configure-builds/manage-dependencies/ (the docs page could not be fetched from the authoring environment)

- `NODE_VERSION` in `[build.environment]` of `netlify.toml` sets the Node version used during the build, including when Netlify installs its own build plugins into `.netlify/plugins/`
- The site has no `package.json`, but those plugins still need Node 18 or newer. Without `.nvmrc` or `NODE_VERSION` the deploy preview for this repo ran them on Node 8.17.0 and failed in the `esbuild` postinstall, before Hugo ran

## Deploy Previews and branch deploys

Sources: https://docs.netlify.com/site-deploys/deploy-previews/, https://docs.netlify.com/build/configure-builds/environment-variables/ (read December 2026)

- Deploy Previews are turned off in Project configuration > Developer settings > Continuous deployment > Branches and deploy contexts > Configure. This applies to all new pull requests
- The `preview` branch is a branch deploy. `[context.preview.environment]` in `netlify.toml` sets its `HUGO_BASEURL`
