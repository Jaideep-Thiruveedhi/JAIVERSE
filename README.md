# JΛIVERSE

An interactive portfolio universe for Jaideep Sai Thiruveedhi. This is an original visual direction built around glossy 3D jelly characters, a purple-led palette, and small moments of interaction.

**Live portfolio:** [jaiverse.onrender.com](https://jaiverse.onrender.com)

## Run locally

```bash
npm install
npm run dev
```

For a production build:

```bash
npm run build
npm run preview
```

## Built with

- Vite and TypeScript
- Three.js for a shared, shader-deformed 3D jelly scene
- Native browser APIs for scroll tracking, reveal timing, and pointer interaction
- CSS for responsive layout, transitions, project illustrations, and reduced-motion fallbacks

The 3D scene uses one WebGL renderer for all on-page characters. It updates only the characters in or near the viewport and lowers its pixel ratio and render rate on smaller screens. `prefers-reduced-motion` hides the animated scene and removes reveal delays.

## Work links

The project cards link to the public [FORMLEE](https://github.com/Jaideep-Thiruveedhi/FORMLEE), [EnvGuard](https://github.com/Jaideep-Thiruveedhi/EnvGaurd), [ChitWise Pro](https://github.com/Jaideep-Thiruveedhi/Chitwise), and [VisitorLens](https://github.com/Jaideep-Thiruveedhi/VisitorLens) repositories, plus the [AgriSense team write-up](https://www.linkedin.com/feed/update/urn:li:activity:7504138629599129600/). VisitorLens also links to its [live demo](https://visitorlens-demo.onrender.com).

**VisitorLens:** I developed VisitorLens, an end-to-end machine learning project that groups 12,330 online shopping sessions into seven behavioural segments using a `log1p → StandardScaler → KMeans` pipeline. The Streamlit dashboard is the analysis interface for the model: it lets users explore segment profiles, compare behaviour across groups, examine segment-level purchase rates, and assign a session to its nearest centroid. The app serves frozen, validated artifacts read-only rather than retraining at runtime.

The cards follow each source's scope and status. FORMLEE's generic local demo workflow is documented as validated; its JEE Main adapter is beta and is not verified on the live portal. EnvGuard's AI analysis can use a labelled offline demo fallback; automatic fixes target its bundled demo fixture only. Its listed hosted link could not be verified. ChitWise Pro's screenshot section is still a placeholder, and local setup requires MongoDB. AgriSense is presented as a Top 6 team prototype with no public repository or live demo linked. Visuals include original illustration, approved project marks, and product screenshots where available. The timeline links to public LinkedIn write-ups for the ASCENT first-place team result and the HACK CORE finalist result.

## Notes

- The site is a static front end; the contact button opens LinkedIn.
- Font families load from Google Fonts when online and fall back to system sans-serif fonts when offline.
