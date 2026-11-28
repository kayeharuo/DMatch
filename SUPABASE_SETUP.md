# D-Match deployment setup

1. Open the **dmatch** project in the **katsu** Supabase organization.
2. In **SQL Editor**, run [`supabase/schema.sql`](supabase/schema.sql). It creates the schema, RLS policies, Cebu hospitals, and specializations.
3. In **Authentication → Users**, create the administrator user. Copy its UUID and run:

   ```sql
   insert into public.admin_profiles (user_id) values ('YOUR_AUTH_USER_UUID');
   ```

4. Open **Project Settings → API**. Put the Project URL and **publishable key** in [`js/config.js`](js/config.js). Never put a secret/service-role key in browser code.
5. Add demonstration doctors by running [`supabase/seed_demo_doctors.sql`](supabase/seed_demo_doctors.sql) in the Supabase SQL Editor. It inserts 56 clearly fictional profiles and three schedules per doctor. It can be run again safely without duplicating them.
6. Serve the folder through a local/deployed web server. This means using an `http://localhost` address rather than opening an HTML file directly with a `file:///` address.

## Run D-Match locally

1. Open **Terminal → New Terminal**.
2. From the repository root (the folder containing `index.html` and `local-server.js`), run:

   ```powershell
   node local-server.js
   ```

3. Wait until the terminal displays `D-Match patient site: http://localhost:5500/`.
4. Open the patient website at <http://localhost:5500/>.
5. Open the separate admin website at <http://localhost:5500/html/admin.html>.
6. Keep that terminal open while using the website. To stop the server, return to the terminal and press **Ctrl+C**.

The included local server uses Node.js only and installs no additional packages. If `node` is not recognized, install the current Node.js LTS release and reopen VS Code.

If you see `EADDRINUSE`, something is already using port 5500. First try opening <http://localhost:5500/>—D-Match may already be running. Otherwise, start it on another port:

```powershell
$env:PORT=5501; node local-server.js
```

Then open <http://localhost:5501/>. You only need one server process running.

Address suggestions use the key-free Photon geocoder with OpenStreetMap data. Requests are debounced and cached, results are Cebu-filtered, and attribution is displayed. The public Photon demo service permits reasonable project use but provides no availability guarantee; use a hosted provider or self-host Photon for a high-traffic deployment.

Patient details are held only in page memory and disappear on refresh. The database stores directory records only.

## GitHub Pages

Publish the repository's `main` branch from **/(root)** in **Settings → Pages**. The root `index.html` is the entry page. See [README.md](README.md) for deployment steps and instructor access URLs. GitHub Pages hosts the frontend; Supabase must remain available separately for directory data and admin login.
