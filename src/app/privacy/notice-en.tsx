import styles from '../public-info.module.css';

/** English version of the privacy notice. The Korean page is the authoritative text; keep the two in step when either changes. */
export function PrivacyNoticeEn() {
  return (
    <>
      <h1>Privacy and<br className={styles.mobileBreak} /> Data Use</h1>
      <p className={styles.updated}>Last updated October 9, 2026. This is a translation; if it differs from the Korean notice, the Korean notice applies.</p>
      <p className={styles.documentLead}>
        Orbis Tertius is a personal site for writing fiction and publishing it.
        This page explains what data its storage, backup and AI features handle today.
        Google Drive backup and AI chat run only after they have been set up.
      </p>

      <section aria-labelledby="storage-title">
        <h2 id="storage-title">Manuscripts and accounts</h2>
        <p>
          The studio is a private workspace for the approved author, who signs in through Supabase.
          It holds manuscripts, work settings, memos, footnotes, attached images, restore history and personal notes
          (with their folders, tags, links to works and AI chats).
          Everything is saved in the browser first and then synced to the author’s Supabase workspace.
          Original attachments are kept in private storage.
        </p>
        <p>
          If Google sign-in is turned on, Supabase verifies the basic Google account details (email and profile).
          Linking Google to the existing author account gives access to the same manuscripts and permissions.
          If the email addresses differ, the author has to sign in to the existing account first and approve the link.
          Signing in with Google does not grant access to Google Drive or turn on Drive backup.
        </p>
        <p>
          Anyone can read the editions and lore published to the library without signing in.
          Personal notes and original attachments stay private. Linking them to a work does not publish them or send them to an AI model.
        </p>
        <p>
          Importing a PDF into notes sends its pages, a few at a time, to Gemini on Vertex AI to read the text. The PDF itself is not stored on the server.
          In a note’s AI chat, the agent finds and reads the notes and documents a request needs and sends them to the chosen model, as described under AI chat below.
          Quick AI questions in the studio and notes send only the selected text or current paragraph, the recent conversation, the question and the chosen preset. Nothing else is added.
        </p>
        <p>
          Only the edition the author chooses to publish goes public. Edits in the studio are never published automatically.
          When the author allows book downloads, the PDF, EPUB and HTML files, with their names, formats, sizes and upload times, are stored in Supabase and offered to anyone.
          Replacing a file updates the download. Withdrawing a format or unpublishing the work stops it. These files are not part of the manuscript backup ZIP.
        </p>
        <p>
          The author’s name or pen name and draft bio are saved in the workspace and in full backups.
          Only what the author publishes is copied to a separate public record and shown to visitors.
          Editing the draft or restoring a backup does not change the public bio, and withdrawing the bio keeps the draft.
          The account’s real name, email and photo are never shown automatically.
        </p>
      </section>

      <section aria-labelledby="drive-title">
        <h2 id="drive-title">Google Drive backup</h2>
        <p>
          Connecting a Google account is optional. It keeps a separate copy of the manuscripts stored in the cloud.
          The only permission requested is <code>drive.file</code>, which lets Orbis Tertius list, create, read and update the backup folder and files it made itself.
          It never searches other documents or photos in Google Drive.
        </p>
        <p>
          Each backup ZIP contains the author’s server workspace, up to 50 recent server restore points and the images they reference.
          Changes that exist only on a device and have not synced yet are not included.
          After uploading, the server reads the ZIP back to check it. If the check passes, it updates a record of the last backup time and version.
        </p>
        <p>
          The Google connection token and client secret are kept in server environment variables.
          The backup code never adds sharing permissions to the files, and the app adds no encryption of its own to the ZIP.
          They count toward the connected Google account’s storage.
        </p>
        <p>
          Access can be revoked at any time from the Google account’s connected apps.
          New backups stop after that, but existing files are not deleted.
          Old backups are never cleaned up automatically, so manage them directly in Google Drive.
        </p>
        <p className={styles.reference}>
          See also: <a href="https://developers.google.com/workspace/drive/api/guides/api-specific-auth">Google Drive permissions</a>,{' '}
          <a href="https://myaccount.google.com/connections">your Google account’s connected apps</a>,{' '}
          <a href="https://developers.google.com/terms/api-services-user-data-policy">Google API Services User Data Policy</a>
        </p>
      </section>

      <section aria-labelledby="ai-title">
        <h2 id="ai-title">Optional AI chat</h2>
        <p>
          The AI chat next to a document or note is an agent that looks up, reads and edits material in that document’s work or note space. It can read other works and note spaces but not change them.
        </p>
        <p>
          It sends the following to the model chosen on Vertex AI: the question; the system prompt and skills; the list of documents in scope (titles, summaries, point of view, in-story time and tags); the names of other works and note spaces; the open document’s title and text; anything mentioned with @; earlier quick AI questions on that document; any manuscripts or notes the agent reads; past chats and saved memories; and the wiki index, source roles and any wiki pages it reads.
        </p>
        <p>
          If the agent searches the web, the search queries and results go to Gemini.
          Meaning search sends passages from documents in scope, along with the search terms, to a Vertex embedding model, and stores each passage’s position and vector (not its text) in a private table.
          If the agent reads text in an attached image, that image is sent to Gemini.
        </p>
        <p>
          In automatic runs, the agent applies changes within the allowed scope by itself. In review runs, the author compares changes before applying them.
          Sessions, input snapshots, tool results, working copies, memories, wiki pages and source roles are stored in private Supabase tables and in Vercel Workflow run data.
          They can be exported to a separate AI data JSON file and imported again. They are not part of the manuscript ZIP or the Drive backup.
        </p>
        <p>
          Deleting an AI chat removes its history, input snapshots, working copies and memories from the app database.
          Wiki pages are kept separately and are deleted from the chat’s wiki view.
          Deleting sources, forgetting memories or deleting chats does not remove copies already in Vercel Workflow run data or in backups.
          The server signs in to Vertex AI with short-lived tokens, which are never included in run inputs or AI data exports.
        </p>
        <p>
          AI is called only when the author sends a question. A quick question at the cursor sends the question, the system prompt, the document’s title and type, the selected text or current paragraph, and the earlier conversation to the chosen model (Gemini or Claude) on Vertex AI.
          Because earlier questions and answers are included, anything discussed before may be sent again.
        </p>
        <p>
          Google Drive backups and Google connection details are never sent to AI providers.
          Material for the AI is taken from the workspace stored on the server.
          Each provider’s own policies govern how it keeps and uses data, so check them before asking.
        </p>
        <p>
          Completed quick questions and answers, including per-document AI chats from before November 16, 2026, are saved with each document on the device, synced to the author’s Supabase workspace and included in full backups.
          They are never published. Older history may remain in restore points and existing backups.
        </p>
        <p>
          The author decides whether to use an AI answer, and AI never publishes anything.
          The server authenticates to Vertex AI through the site’s Google Cloud project.
          The model list and default model from AI settings are encrypted and kept for up to 30 days in an HttpOnly cookie for this browser and domain.
          The quick model picker stores only a model ID in this device’s settings for the account.
          These settings are not stored with manuscripts, chat history or backups, and resetting returns to the default model.
          The browser never asks for an API key.
        </p>
        <p>
          System prompts and presets are saved in the workspace, synced across devices and included in full backups.
          They apply to every work in the account and are sent to the chosen AI provider from the next question onward.
          They are never published. Instructions saved in an older browser can be loaded and saved manually.
          The model choice is separate from presets and stays in the current browser and domain.
        </p>
      </section>

      <section aria-labelledby="visits-title">
        <h2 id="visits-title">Visit statistics</h2>
        <p>
          Visits to the home, library, reading, lore and about pages are counted with Vercel Web Analytics.
          It uses no cookies. It records the page address, where the visit came from, region, device and browser type, and time.
          Visitors are told apart by a hash of the request, which is discarded after 24 hours.
          The studio, the sign-in page and any browser signed in to the studio are not counted.
        </p>
        <p>
          Opening a work’s reading page adds one view for that day. The server keeps only a count per work per day and nothing that identifies visitors.
          To avoid counting the same browser twice in a day, it remembers only the date for each work.
          Browsers signed in to the studio are not counted, and only the author can see view counts.
        </p>
      </section>

      <section aria-labelledby="manage-title">
        <h2 id="manage-title">Retention and deletion</h2>
        <p>
          Deleted notes and documents go to the account trash, where they can be restored. Nothing in the trash is removed automatically.
          Deleting permanently removes the item and any unused attachment entries, and saves the previous state to this browser’s restore history.
          Permanent deletion does not erase the attachment files themselves or editions that were already published.
          Restore history, exported files and Drive backups may still contain earlier content.
          Clearing the browser’s site data only affects storage on that device.
          Cloud manuscripts, restore history and external backups each have to be managed separately.
        </p>
        <p>
          Questions and bug reports go to the <a href="https://github.com/inf1si/Kosmos/issues">Orbis Tertius GitHub repository</a>.
          Please don’t attach passwords, keys, backup files or private manuscripts to public posts.
        </p>
      </section>
    </>
  );
}
