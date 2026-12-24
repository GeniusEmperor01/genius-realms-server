# Genius Realms

**The creative portfolio of Omojasola Solomon.**

Genius Realms is a personal portfolio showcasing work across 3D art, game development, animation, video editing and visual effects. The site is designed as a cinematic, dark editorial experience with restrained gold accents and interactive media.

## Live website

- **Portfolio:** https://geniusemperor01.github.io/genius-realms-server/
- **Portfolio source:** `public/`
- **Unity game demo:** https://geniusemperor01.github.io/genius-realms-server/public/game.html

The root URL redirects visitors to `public/index.html`. GitHub Pages deployment is automated through GitHub Actions.

## What's included

### Portfolio and project showcase
- Filterable work categories for game development, 3D art, animation and video/VFX.
- Featured showreel and embedded project media.
- A layered project carousel with previous/next navigation.
- The four Blender wipe videos in the 3D Art category play sequentially as each video finishes.
- YouTube and Google Drive project links can open in the project viewer.

### Interactive 3D lab
- Three.js viewer for GLB models.
- Orbit, zoom and pan controls.
- Solid material and wireframe viewing modes.
- Current sample models are stored in `public/3D Models/`.

### Visual details
- Headset footage layered behind the hero section.
- Subtle gold cursor glow on devices with a mouse or trackpad.
- Scroll and entrance motion effects, with reduced-motion support.
- Responsive layouts for desktop and mobile.

### Unity hovercraft racing
- A dedicated game page at `public/game.html`.
- Unity WebGL build loaded from `public/data/BUILD/`.
- Responsive 16:9 game stage with fullscreen and restart controls.

## Repository structure

```text
.
├── .github/
│   └── workflows/
│       └── deploy-pages.yml
├── public/
│   ├── data/
│   │   ├── portfolio.json
│   │   └── BUILD/             # Unity WebGL build
│   ├── 3D Models/             # GLB portfolio models
│   ├── models/                # Additional model assets
│   ├── admin.html              # Content desk
│   ├── game.html               # Unity game page
│   ├── index.html              # Main portfolio
│   ├── script.js
│   └── style.css
├── server.js                   # Optional Express/MongoDB backend
├── package.json
└── README.md
```

## Updating portfolio content

Project information is stored in **`public/data/portfolio.json`**.

1. Open the live portfolio's **Content desk** at `/public/admin.html` (or open `public/admin.html` locally).
2. Add or edit a project, including its title, category, description and media URL.
3. Use the desk's **Download updated JSON** or **Copy JSON** action.
4. Replace `public/data/portfolio.json` with the updated file and commit the change to `main`.

For YouTube projects, paste the normal video URL. For Google Drive, use a shareable file link and set access to **Anyone with the link**. Some Drive files may restrict embedding.

## Adding a 3D model

1. Export the model from Blender as **glTF Binary (.glb)**.
2. Add the `.glb` file to `public/3D Models/` or another folder inside `public/`.
3. In the Content desk, add a model and enter its path relative to `public/`. For example: `3D Models/robot-character.glb`.
4. Download or copy the updated JSON, replace `public/data/portfolio.json`, and commit both the JSON and model file.

The viewer supports orbiting, zooming, panning, solid shading and wireframe inspection.

## Updating the Unity WebGL build

The game page loads the Unity build from `public/data/BUILD/index.html`.

1. In Unity, open **Player Settings → Publishing Settings** for the Web platform.
2. Set **Compression Format** to **Disabled** for GitHub Pages hosting.
3. Build the project.
4. Replace the contents of `public/data/BUILD/` with the complete new build.
5. Commit the build files to `main` and test the deployed game page.

**Why disable compression?** GitHub Pages does not allow this repository to configure custom response headers such as `Content-Encoding: br`. Brotli-compressed `.br` builds can therefore fail to load. With compression disabled, Unity should generate uncompressed files such as:

- `Build/BUILD.data`
- `Build/BUILD.framework.js`
- `Build/BUILD.wasm`

Keep Unity's generated filenames and folder structure intact. Test through the deployed HTTPS URL rather than opening the HTML file directly from disk.

## Deployment

The workflow at `.github/workflows/deploy-pages.yml` deploys the site when relevant files change on the `main` branch.

To enable it in GitHub:

1. Open **Settings → Pages** in the repository.
2. Set the build and deployment source to **GitHub Actions**.
3. Push changes to `main`, or run the workflow manually from the **Actions** tab.

The workflow publishes the root redirect and the contents of `public/`.

## Local development

### Preview the static website

Python is sufficient for a local preview:

```bash
cd public
python -m http.server 8000
```

Open http://localhost:8000.

### Run the optional Express backend

The repository also contains an Express 5 and MongoDB backend. GitHub Pages does **not** run this server, and the static portfolio does not require it to display the portfolio content.

To run the backend locally:

```bash
npm install
```

Create a `.env` file in the repository root with the backend configuration:

```env
PORT=3000
MONGODB_URI=your_mongodb_connection_string
ADMIN_PASSWORD=choose_a_strong_password
```

Then start the server:

```bash
npm start
```

The server listens on the configured port (3000 by default). Keep database credentials and admin passwords out of committed files and browser-side code.

## Leaderboard status

A persistent, shared racing leaderboard requires the game to submit race results to a hosted API backed by a database. GitHub Pages alone cannot store scores or run server-side code. The Express/MongoDB backend is present in this repository, but a complete leaderboard flow still needs the leaderboard API and Unity submission/retrieval integration to be implemented and deployed.

The intended ranking is **fastest lap time**.

## Technology

- HTML, CSS and JavaScript
- Three.js for interactive GLB model viewing
- Unity WebGL for the hovercraft racing demo
- GitHub Pages and GitHub Actions for static hosting and deployment
- Node.js, Express and MongoDB for the optional backend

---

© Genius Realms. Built by Omojasola Solomon.
