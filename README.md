# My Personal Gallery

## Website identity
- **Website name:** My Personal Gallery
- **Browser/page title:** My Personal Gallery
- **Tagline:** Your personal photo and video collection


A responsive personal photo/video gallery with a premium black-and-gold design with persistent light/dark mode, Supabase Auth, Supabase Storage, albums, search, filters, private/public media, fullscreen viewing, and admin upload/delete controls.

## Important quality note

- This build uploads photos and videos unchanged to preserve the exact uploaded file data. It does not currently reduce file sizes.
- True lossless compression may reduce some files, but it cannot guarantee a smaller result for every file. Lossy photo/video compression can reduce size but may change quality. It is not technically possible to guarantee both smaller files and zero quality loss for every upload.
- Since files are uploaded unchanged, the cloud copy is the same file the user selected.

## 1. Create Supabase project

1. Create a free project at https://supabase.com/.
2. In Project Settings > API, copy the Project URL and the publishable/anon key.
3. Open `config.js` and replace the two `PASTE_...` values. Never use a `service_role` or secret key in frontend code.
4. In Storage, create a bucket named `gallery-media`. Set it to **Private**. The app creates short-lived signed URLs. Storage policies allow visitors to view only files whose database row is marked public; the signed-in owner can view their own private files.
5. Set the bucket's file size limit to a value supported by your plan. Supabase Free plan limits can change; check your dashboard before relying on a particular maximum.

## 2. Create database and policies

1. In Supabase Dashboard > SQL Editor, create a new query.
2. Paste all contents of `supabase.sql` and run it.
3. Confirm the `media` table exists and the storage policies were created.

## 3. Create the admin account

1. In Supabase Dashboard > Authentication > Users, add your own user with email and password.
2. Disable public sign-ups in Authentication settings. Do not put a public sign-up form on this site.
3. Sign in on the website using that admin account.

The SQL policies allow authenticated users to upload to their own folder. Keep public sign-ups disabled so visitors cannot create accounts and upload.

## 4. Deploy free

### GitHub Pages
1. Create a GitHub repository.
2. Upload `index.html`, `styles.css`, `config.js`, `app.js`, and `supabase.sql` (README is optional).
3. Open repository Settings > Pages.
4. Choose Deploy from a branch, select `main` and `/root`, then Save.
5. Open the Pages URL after deployment.

### Vercel
1. Import the GitHub repository into Vercel.
2. Framework preset: Other; Build command: leave empty; Output directory: `.`.
3. Deploy. This is a static frontend; the Supabase project provides auth, database and storage.

## 5. Current features and limitations

- Public gallery displays rows marked public.
- Admin login uses Supabase email/password authentication.
- Admin can upload multiple images/videos, set album and visibility, and delete media.
- Search, type filters, album filter, sort, fullscreen viewer, responsive layout, and persistent light/dark toggle are included. Theme choice is saved in the browser on the same device.
- This build has no server-side transcoding or video compression. Signed URLs are used with a private storage bucket.
- Supabase Free storage and bandwidth are limited. Monitor usage in the Supabase dashboard. Large video hosting can consume bandwidth quickly.

## Troubleshooting

- “Connect Supabase first”: `config.js` still contains placeholders or the Supabase JS CDN failed to load.
- Login fails: confirm the user exists in Supabase Auth and email/password are correct.
- Upload fails: check bucket name, bucket file-size limit, SQL policies, and browser console.
- Gallery empty: confirm the SQL ran successfully and public items have `visibility = 'public'`.
