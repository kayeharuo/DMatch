# D-Match

D-Match is a doctor directory for finding doctors, specialties, hospitals, and clinic schedules in Cebu. It includes a patient website and an administrator page for managing directory records.

## Access 

The deployed website address will be provided with the project submission. Replace `YOUR_SITE_URL` below with that address, including any deployment subdirectory.

| Page | Deployed URL |
| --- | --- |
| Patient home | `YOUR_SITE_URL/` |
| Find a doctor | `YOUR_SITE_URL/html/find-doctor.html` |
| Administrator sign in | `YOUR_SITE_URL/html/admin.html` |

For example, if the submitted website is `https://example.com`, the admin page is `https://example.com/html/admin.html`.

**Instructor admin credentials will be provided privately with the submission.** Open the admin URL and sign in using that email and password. Passwords should not be committed to this repository or included in a publicly hosted README.

After signing in, administrators can add, edit, and delete doctors, specializations, hospitals, and clinic schedules. Changes affect the shared directory; use fictional records during evaluation.

## Run locally

From the repository root (the folder containing `d-match`), run:

```powershell
python -m http.server 5500 --bind 127.0.0.1 --directory d-match
```

- Patient home: <http://127.0.0.1:5500/>
- Find a doctor: <http://127.0.0.1:5500/html/find-doctor.html>
- Admin: <http://127.0.0.1:5500/html/admin.html>

Keep the terminal open while using the website. Press **Ctrl+C** to stop the server. If port 5500 is already in use, check whether the website is already running or choose another port.

## Prepare instructor admin access

The project owner should complete these steps in the Supabase project configured in [`d-match/js/config.js`](d-match/js/config.js):

1. Create a dedicated instructor account in **Authentication → Users**, using an email and initial password to share privately.
2. Copy that account's user UUID.
3. Run this in the Supabase SQL Editor, replacing the placeholder with the copied UUID:

   ```sql
   INSERT INTO public.admin_profiles (user_id)
   VALUES ('INSTRUCTOR_AUTH_USER_UUID')
   ON CONFLICT (user_id) DO NOTHING;
   ```

4. Test the instructor account at `/html/admin.html` before submission.

Creating an Authentication user alone does not grant admin access. The matching `admin_profiles` entry is also required. The admin login is an application account, separate from the owner's Supabase dashboard login.

## Deployment

Publish the contents of the **`d-match` folder** as the website root using a static website host. Preserve the `html`, `js`, `css`, and `assets` paths. This README assumes that deployment structure.

Before submitting:

- Replace the URL placeholders in this README with the deployed website address.
- Confirm the Supabase project is available and `js/config.js` contains its correct URL and publishable key.
- Check that the patient directory loads and the instructor account can sign in.
- Submit both the patient and admin links, and provide the instructor credentials privately.

Database schema and sample-data setup are documented in [`d-match/SUPABASE_SETUP.md`](d-match/SUPABASE_SETUP.md).

## Troubleshooting

- **Connection refused at localhost:** start the local server and keep its terminal open.
- **Failed to fetch / ERR_NAME_NOT_RESOLVED:** check the configured Supabase project URL and whether the project is available.
- **Account is not authorized as an administrator:** confirm the signed-in user's UUID exists in `public.admin_profiles`.
- **Forgotten admin credentials:** the project owner can identify the account in Supabase Authentication and arrange a password reset. Existing passwords cannot be retrieved.
