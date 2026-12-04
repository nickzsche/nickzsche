# ZeroSixLab / Systems Atlas

Interactive Three.js portfolio for the public GitHub profile. The static HTML/CSS layout works without WebGL or the CDN; the 3D layer uses a pinned Three.js 0.182.0 ES module.

## Publish

In this repository, open **Settings → Pages → Deploy from a branch → main → /docs → Save**. The expected project URL is https://nickzsche.github.io/nickzsche/ (subject to the configured Pages domain). Pages is not enabled by committing files alone. Once the deployment succeeds, link the live URL from the profile.

## Local preview

From the repository root, run `python -m http.server 8080 --directory docs`, then visit http://localhost:8080. Network access is needed for the optional Three.js CDN module. Select a project node or use the keyboard-accessible Focus node button; reduced-motion preferences, tab visibility and intersection state pause animation.

## Offline preview artifact

The Portfolio browser checks workflow also builds and validates a single-file HTML preview containing the pinned Three.js renderer. Download `portfolio-offline` from a successful workflow run, extract it, and open `ZeroSixLab-Atlas.html` directly. No server or CDN connection is required for the visualization.
