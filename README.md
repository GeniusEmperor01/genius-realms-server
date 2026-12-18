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

## Add a playable Unity Web game

1. In Unity Hub, make sure the matching Unity Editor installation has **Web Build Support** installed.
2. Open the project. In Unity 6, use **File → Build Profiles → Web**, switch platform to Web, and build. Keep the complete build output together; do not move or rename files inside it.
3. Test the build locally using a web server. Unity Web builds should not be tested by opening the generated HTML file directly from disk.
4. Host the complete Web build on an HTML5 game host such as itch.io. On itch.io, create a project with **Kind of project: HTML**, upload a ZIP whose root contains Unity's generated `index.html`, then set the embed option to **Embed in page**.
5. Copy the URL from the generated embed iframe's `src` attribute.
6. Open `/admin.html` on Genius Realms. Add a project under **Game development**, paste the public project page URL in the project link field, and paste the iframe `src` into **Playable Unity Web Game Embed URL**.
7. Export or copy the updated JSON and commit it to `public/data/portfolio.json`. The game card opens an interactive player inside the portfolio, with fullscreen support.

Keep Web builds lean: visitors must download the game before playing. Unity's Web build has browser and performance limitations compared with a native desktop build. See the [Unity Web platform documentation](https://docs.unity.com/en-us/engine/6000.7/manual/platform-specific/webgl/intro/gettingstarted) and [itch.io HTML5 upload guide](https://itch.io/docs/creators/html5).

## Important hosting note

GitHub Pages hosts static files. It does not run the Express server or connect to MongoDB. This version uses \`public/data/portfolio.json\` as the public content source. The content desk is a local JSON editor: it intentionally does not store a GitHub access token or database credential in the public browser. Changes become public after the JSON (and any new model file) is committed.

## Local preview

Run a local static server from the public directory:

\`\`\`bash
cd public
python -m http.server 8000
\`\`\`

Then open \`http://localhost:8000\`.
