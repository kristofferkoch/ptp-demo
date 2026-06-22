# PTP Demo

**Live demo: https://kristofferkoch.github.io/ptp-demo/**

An interactive, educational web app explaining the Precision Time Protocol (PTP / IEEE 1588) — message exchange, time math, clock adjustment, and the servo loop that disciplines a slave oscillator to a master clock.

Built with React, TypeScript, Vite, D3, and KaTeX.

## Development

```bash
npm install
npm run dev      # start the dev server
npm test         # run unit tests
npm run build    # production build to dist/
```

## Deployment

Pushes to `main` are built and published to GitHub Pages automatically via
[`.github/workflows/deploy.yml`](.github/workflows/deploy.yml).
