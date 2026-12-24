# Repair the incomplete GitHub upload

The Vercel build failure is caused by an incomplete announcement update. At public GitHub commit `b98b6a2dbfc6a373d194ad938646977afa221c4a`, 20 new announcement files were absent and seven related files differed from the verified local update. In particular, the layout imported `@/components/store-announcement` but `src/components/store-announcement.tsx` did not exist in that commit. The owner contact files were present. The npm cache-dir warning is unrelated to this module-resolution error.

Use the combined `f2labs-announcements-contact-complete.zip`:

1. Extract the ZIP on your computer. Do not upload the ZIP file itself to GitHub.
2. Open the GitHub repository's top level (where `package.json` is), on the `main` branch.
3. Choose **Add file → Upload files**.
4. Drag the extracted **src**, **docs**, **scripts** and **supabase** folders into the upload area. Drag these four folders themselves, not their outer containing folder. Preserve nested folder structure; do not flatten all files into `src/components`.
5. Commit the upload to `main` using the GitHub page. These files replace the matching files and add the missing ones. The bundle includes the owner contact details already added.
6. Before checking Vercel, open `src/components/store-announcement.tsx` in GitHub and confirm it exists. Also confirm `src/components/announcement.tsx`, `src/lib/announcements-server.ts` and `src/components/admin/announcements-editor.tsx` exist in their shown paths.
7. Vercel should build the new GitHub commit automatically. If triggering a deployment manually, choose the latest `main` commit rather than redeploying the old failed commit, which still lacks the files.

There is no package installation, environment-variable change or database reapplication needed for this upload repair. The announcement migration has already been applied to the Owner-authorized shared Supabase project. No real campaign is enabled. This is the same locally verified implementation, with its dependencies collected into a single archive; do not delete the layout import to work around missing files.

The complete file list and checksum manifest are recorded locally in `tmp/announcement-upload-repair`. No Git commit/push, DNS change or deployment was performed by the assistant.
