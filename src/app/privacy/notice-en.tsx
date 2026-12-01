import styles from '../public-info.module.css';

/** English rendering of the privacy notice. The Korean page is the authoritative text; keep the two in step when either changes. */
export function PrivacyNoticeEn() {
  return (
    <>
      <h1>Privacy and<br className={styles.mobileBreak} /> Data Use</h1>
      <p className={styles.updated}>Last updated: October 9, 2026 · translated from the Korean notice, which prevails</p>
      <p className={styles.documentLead}>
        Orbis Tertius is a site for writing fiction and publishing it.
        This page explains what data the storage, backup and AI features currently in place handle.
        Google Drive backup and AI conversations run only once their connections are set up.
      </p>

      <section aria-labelledby="storage-title">
        <h2 id="storage-title">Manuscripts and accounts</h2>
        <p>
          The studio is the workspace of a signed-in, permitted author. Sign-in and account authentication use Supabase.
          Manuscripts, work settings, memos, personal notes that belong to no work together with their folders, tags, work links and note AI conversations, footnotes, attached images and restore history are used for writing.
          Work is kept in the browser’s on-device storage and synchronised with the signed-in author’s Supabase workspace.
          Original attachments are kept in private storage.
        </p>
        <p>
          Google sign-in is available when it has been enabled. Supabase authenticates the basic Google account information
          (email and profile), and linking it to an existing author account gives the same manuscripts and permissions.
          If the email address differs, the author must sign in to the existing account and approve the Google link directly.
          This sign-in neither requests Google Drive access nor connects Drive backup.
        </p>
        <p>
          Editions and public settings published to the library can be read by visitors who are not signed in.
          Personal notes and original attachments are private; linking them to a work neither publishes them nor sends them to AI. Choosing a PDF in note import sends that PDF in groups of pages to Gemini on Vertex AI to read its text; the server does not store the PDF. In a note’s AI conversation the agent finds and reads the notes and work documents a request needs and sends them to the chosen provider as described under AI conversations below.
          AI questions in the studio and notes send the selected text or current paragraph, the recent conversation, the question and the chosen preset instead of the whole document, and add no other material on their own.
          Publishing is based on the edition the author chooses; edits in the studio are not published automatically.
          When downloads are allowed in book export, the PDF, EPUB and HTML files made from the chosen documents, with their names, formats, sizes and registration times, are stored in Supabase and offered to anonymous visitors.
          The files are refreshed when the author replaces them, and downloads stop when a format is withdrawn or the work is unpublished. Registered files are not included in the manuscript backup ZIP.
        </p>
        <p>
          The name or pen name and the draft introduction in the profile are stored in the workspace and in full backups.
          Only what the author publishes with the publish button is stored separately as public data and shown to visitors.
          Editing the draft or restoring a backup does not change the public profile, and withdrawing it keeps the draft.
          The signed-in account’s real name, email and photo are never shown in the profile automatically.
        </p>
      </section>

      <section aria-labelledby="drive-title">
        <h2 id="drive-title">Google Drive backup</h2>
        <p>
          Connecting a Google account is optional and is used to keep a separate copy of the manuscripts stored in the cloud.
          The only permission requested is <code>drive.file</code>.
          Orbis Tertius lists, creates, reads and updates the backup folder and files it created itself,
          and never searches the general documents or photos in Google Drive.
        </p>
        <p>
          A backup ZIP holds the server workspace of the one configured author, up to the 50 most recent server restore points,
          and the attached images that content refers to. Edits that exist only on a device and have not been synchronised are not included.
          The server reads the uploaded ZIP back to check it and, if it succeeds, updates a record file with the last backup time, version and similar details.
        </p>
        <p>
          The Google connection token and client secret are kept in server environment variables.
          The backup code adds no sharing permissions to files and applies no separate app encryption to the ZIP contents.
          Backups use the storage of the connected Google account.
        </p>
        <p>
          Access for Orbis Tertius can be revoked under the Google account’s app connections.
          After that, new Drive backups can no longer be made, but files already created are not deleted automatically.
          There is no automatic deletion or retention clean-up, so existing backups must be managed directly in Google Drive.
        </p>
        <p className={styles.reference}>
          See also: <a href="https://developers.google.com/workspace/drive/api/guides/api-specific-auth">Google Drive permissions</a>,{' '}
          <a href="https://myaccount.google.com/connections">Google account connections</a>,{' '}
          <a href="https://developers.google.com/terms/api-services-user-data-policy">Google API Services User Data Policy</a>
        </p>
      </section>

      <section aria-labelledby="ai-title">
        <h2 id="ai-title">Optional AI conversations</h2>
        <p>
          The AI conversation beside a document or note is an agent that finds, reads and works on material in the open document’s work or note workspace. It only reads other works and note workspaces.
          It sends to the model chosen on Vertex AI the question, the system prompt and skills, the list of documents in scope (titles and summaries, point of view, in-story time and tags), the names of other works and note workspaces, the open document’s title and text, material pointed to with @, the AI question history carried from that document, the manuscripts it read (including other works and notes the agent looked up), past conversations, working memories, the wiki contents and material roles, and the wiki pages it read. When the agent researches the web, the research queries and results are sent to Gemini. Meaning search sends passages split from the documents in scope, and the search terms, to a Vertex embedding model, and stores the passages’ positions and vectors (not the text) in a private table. When the agent reads the text in an attached image, that image is sent to Gemini.
          Run on its own applies document changes within the allowed scope automatically; run with review compares them before they are applied.
          Sessions, input snapshots, tool results, working copies, memories, wiki pages and material roles are stored in private Supabase tables and in Vercel Workflow run data.
          They can be exported to and imported from a separate AI data JSON file and are not included in the manuscript ZIP or the Drive ZIP.
          Deleting an AI conversation removes its record, input snapshots, working copies and memories from the app database. Wiki pages remain apart from conversations and are deleted from the wiki view of the AI conversation. Deleting sources, forgetting memories or deleting conversations does not remove copies in Vercel Workflow run data or in backups.
          Authentication is done on the server with short-lived Vertex AI tokens, and tokens are never put in run arguments or in AI data exports.
        </p>
        <p>
          AI is called only when the author sends a question. An AI question at the cursor sends to the model chosen on Vertex AI (Gemini or Claude)
          the question, the system prompt, the current document’s title and kind, the selected text or current paragraph, and the earlier conversation.
          Earlier questions and answers are sent too, so content discussed earlier may be transmitted.
        </p>
        <p>
          Backup files in Google Drive and Google connection details are never sent to AI providers.
          Selected material is taken from the workspace stored on the server.
          Providers’ data retention and use follow their own policies, which should be checked before asking.
        </p>
        <p>
          Completed AI questions and answers (including per-document AI conversations from before November 16, 2026) are stored per document on the device, synchronised with the author’s Supabase workspace and included in full backups.
          They are not included in published editions. Earlier records may remain in restore history and existing backups.
        </p>
        <p>
          The author chooses whether to apply an AI answer. AI never publishes a work.
          The server uses Vertex AI authentication from the Google Cloud project.
          The model list and default model ID from AI settings are encrypted and kept for up to 30 days in an HttpOnly cookie for this browser and domain.
          The quick model choice in the conversation stores only the ID in per-account device settings. The list and choices are not included in manuscripts, conversation records or backups and can be reset to the default model.
          API keys are never entered in the browser.
        </p>
        <p>
          System prompts and presets are stored in the workspace, synchronised to devices and the cloud, and included in full backups.
          They apply to every work in the same account and are sent to the chosen AI provider from the next question.
          They are not included in published editions. Earlier browser instructions can be loaded and saved by hand.
          Model choice is kept apart from presets, in the current browser and domain only.
        </p>
      </section>

      <section aria-labelledby="visits-title">
        <h2 id="visits-title">Visit statistics</h2>
        <p>
          Visits to the home, library, reading, world guide and about pages are counted with Vercel Web Analytics.
          It uses no cookies and collects the address opened, the referring path, region, device and browser type, and time.
          Visitors are told apart by a hash made from the request, and that distinction is discarded after 24 hours.
          The studio, the sign-in page and browsers signed in to the studio send no visits.
        </p>
        <p>
          Opening a reading page adds one to that work’s views for the day. The server keeps only counts per work and date and stores no value that tells visitors apart.
          To avoid counting again on the same day, this browser notes only the date per work. Browsers signed in to the studio are not counted, and only the author sees view counts.
        </p>
      </section>

      <section aria-labelledby="manage-title">
        <h2 id="manage-title">Retention and your own management</h2>
        <p>
          Notes and documents can be moved to the account trash and restored, and are never deleted automatically.
          Deleting permanently removes the trash item and unused attachment entries, and keeps the state before deletion in this browser’s restore history.
          The actual bytes of attachments and editions already published are not erased by permanent deletion.
          Restore history and files already exported or Drive backups
          may still hold earlier content. Clearing the browser’s site data affects only that device’s storage.
          Cloud manuscripts, restore history and external backups must each be managed separately.
        </p>
        <p>
          Feature questions and bug reports are taken in the <a href="https://github.com/inf1si/Kosmos/issues">Orbis Tertius GitHub repository</a>.
          Do not attach passwords, authentication keys, backup files or private manuscripts to public posts.
        </p>
      </section>
    </>
  );
}
