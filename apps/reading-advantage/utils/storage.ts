import { Storage } from '@google-cloud/storage';

/**
 * Shared Cloud Storage client for the `reading-advantage` project.
 * It authenticates with Application Default Credentials, which resolve to
 * the Cloud Run runtime service account. No key document is read or parsed.
 */
const storage = new Storage({ projectId: 'reading-advantage' });

export default storage;
