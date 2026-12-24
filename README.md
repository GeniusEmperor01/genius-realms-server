# Genius Realms Portfolio

A static, GitHub Pages-ready portfolio for Omojasola Solomon. The public website is served from \`public/\`; existing Express/MongoDB backend files remain in the repository and are not required for the public site.

## Website

Expected project URL:

\`https://geniusemperor01.github.io/genius-realms-server/\`

The Pages source should be **GitHub Actions** in Settings → Pages. The workflow in \`.github/workflows/deploy-pages.yml\` publishes the contents of \`public/\` whenever files in that folder change on \`main\`.

## Add a video project

1. Open the portfolio and choose **Content desk** at \`/admin.html\`.
2. Enter a title, category, YouTube or Google Drive link, and description. Add a custom thumbnail URL if needed.
3. Choose **Download updated JSON** or **Copy JSON**.
4. Replace \`public/data/portfolio.json\` in GitHub with the updated JSON and commit.

YouTube links and Google Drive file links are embedded in the project viewer. For Google Drive, set file permissions so anyone with the link can view. Some Drive files may disallow embedding; the original link remains available.

## Add a 3D model

1. Export the model from Blender as **glTF Binary (.glb)**.
2. Upload the .glb file into \`public/models/\` in GitHub. The sample model remains at \`public/3D Models/School Desk.glb\`.
3. Open \`/admin.html\`, add a model, and set its path relative to \`public/\`, for example \`models/robot-character.glb\`.
4. Download or copy the updated JSON and replace \`public/data/portfolio.json\` in GitHub.

The website loads GLB files into a Three.js viewer with orbit, zoom and pan controls. Visitors can switch between shaded materials (**Solid**) and a gold mesh **Wireframe** view.

## Play the Unity hovercraft racing game

The portfolio includes a playable game project under **Game development**. Its project entry is stored in `public/data/portfolio.json` and opens the local Unity build at `public/data/BUILD/index.html` inside the site's wide game viewer.

Keep the complete Unity build together in `public/data/BUILD/`. Do not rename the generated loader, data, framework, or WebAssembly files.

### GitHub Pages compression requirement

GitHub Pages does not let this repository configure arbitrary response headers such as `Content-Encoding: br`. The current build uses Brotli-compressed `.br` files, so GitHub Pages will not serve it correctly as-is.

For this hosting setup, rebuild the Unity Web build with **Compression Format: Disabled** in Player Settings → Publishing Settings. The output should contain uncompressed files such as:

- `Build/BUILD.data`
- `Build/BUILD.framework.js`
- `Build/BUILD.wasm`

Unity's generated `index.html` should reference those filenames (without the `.br` suffix). Replace the contents of `public/data/BUILD/` with that complete new build, then commit. Test through the deployed HTTPS Pages URL, not by opening the HTML file directly from disk.

### Leaderboard

The public site is deployed as static GitHub Pages content. A persistent global leaderboard needs a separately hosted API and database, plus a Unity-side submission call when a race finishes. The existing Express/MongoDB code is not run by GitHub Pages; it must be deployed as a backend before the leaderboard can store and retrieve scores.

## Important hosting note

GitHub Pages hosts static files. It does not run the Express server or connect to MongoDB. This version uses \`public/data/portfolio.json\` as the public content source. The content desk is a local JSON editor: it intentionally does not store a GitHub access token or database credential in the public browser. Changes become public after the JSON (and any new model file) is committed.

## Local preview

Run a local static server from the public directory:

\`\`\`bash
cd public
python -m http.server 8000
\`\`\`

Then open \`http://localhost:8000\`.
