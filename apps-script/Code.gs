/**
 * Shelf Price Capture — TMBG
 * Google Apps Script web app: store staff photograph tile price tickets,
 * photos are saved to the store's Drive folder for the shelf price audit.
 *
 * SETUP (once):
 *  1. Edit the PIN in setPin() below, then run setPin() from the editor
 *     (this also triggers the Drive permission prompt — approve it).
 *  2. Deploy > New deployment > Web app
 *       Execute as: Me (tim@tmbg.au)
 *       Who has access: Anyone
 *  3. Open the web app URL on each iPad > Share > Add to Home Screen
 *     (or push the URL to the iPads as an MDM web clip).
 */

// Drive folders: "Shelf Price Audit - Dec 2026" > Geisha / DTW
const FOLDERS = {
  GEISHA: '1Verc-hKaZbHzOhl0uTUu_FVNxAFWimSv',
  DTW: '1VBJy7cvbgzdcn9-4t8kooAxRRkkDlfD5'
};
const TZ = 'Australia/Brisbane';

function setPin() {
  PropertiesService.getScriptProperties().setProperty('PIN', '2580'); // <-- change me
  // Touch both folders so the Drive permission prompt appears now, not on first upload.
  Object.keys(FOLDERS).forEach(k => Logger.log(k + ': ' + DriveApp.getFolderById(FOLDERS[k]).getName()));
}

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Shelf Price Capture')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/**
 * Endpoint for the hosted page (GitHub Pages), which can use the live camera.
 * Body: {"action":"verify"|"uploadPhoto","payload":{...}} sent as text/plain (no CORS preflight).
 */
function doPost(e) {
  let out;
  try {
    const req = JSON.parse(e.postData.contents);
    const p = req.payload || {};
    if (req.action === 'verify') out = { result: verify(p.pin, p.store) };
    else if (req.action === 'uploadPhoto') out = { result: uploadPhoto(p) };
    else throw new Error('Unknown action');
  } catch (err) {
    out = { error: (err && err.message) || String(err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function checkPin_(pin) {
  const want = PropertiesService.getScriptProperties().getProperty('PIN');
  if (!want) throw new Error('App not set up: run setPin() in the script editor.');
  if (String(pin || '') !== want) throw new Error('Wrong PIN');
}

/** Called from the setup screen to validate the PIN before capturing. */
function verify(pin, store) {
  checkPin_(pin);
  if (!FOLDERS[store]) throw new Error('Unknown store');
  const folder = DriveApp.getFolderById(FOLDERS[store]);
  return { ok: true, folder: folder.getName(), count: countFiles_(folder) };
}

/**
 * Save one photo. Idempotent on p.uid so a retried upload never creates a duplicate.
 * p = { pin, store, uid, data(base64 jpeg), staff, flags[], quality{}, mode, w, h, takenAt }
 */
function uploadPhoto(p) {
  checkPin_(p.pin);
  const folder = DriveApp.getFolderById(FOLDERS[p.store]);
  if (!folder) throw new Error('Unknown store');
  const uid = String(p.uid || '').replace(/[^a-z0-9]/gi, '').slice(0, 12);
  if (!uid) throw new Error('Missing photo id');

  // Already uploaded (retry after a dropped response)?
  const existing = folder.searchFiles('title contains "' + uid + '" and trashed = false');
  if (existing.hasNext()) {
    const f = existing.next();
    return { id: f.getId(), name: f.getName(), duplicate: true };
  }

  const taken = p.takenAt ? new Date(p.takenAt) : new Date();
  const stamp = Utilities.formatDate(taken, TZ, 'yyyyMMdd-HHmmss');
  const flags = (p.flags || []).map(s => String(s).replace(/[^A-Z0-9]/gi, '').toUpperCase()).filter(Boolean);
  const name = [p.store, stamp, uid].concat(flags).join('_') + '.jpg';

  const blob = Utilities.newBlob(Utilities.base64Decode(p.data), 'image/jpeg', name);
  const file = folder.createFile(blob);
  file.setDescription(JSON.stringify({
    store: p.store,
    staff: p.staff || '',
    flags: flags,
    takenAt: Utilities.formatDate(taken, TZ, "yyyy-MM-dd'T'HH:mm:ss"),
    mode: p.mode || '',
    size: (p.w || '') + 'x' + (p.h || ''),
    quality: p.quality || {}
  }));
  return { id: file.getId(), name: name };
}

function countFiles_(folder) {
  let n = 0;
  const it = folder.getFilesByType(MimeType.JPEG);
  while (it.hasNext()) { it.next(); n++; }
  return n;
}
