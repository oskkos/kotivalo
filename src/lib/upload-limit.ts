// The largest file the app accepts. Shared by the browser, which prepares a
// file to fit (resize-image.ts), and the server, which refuses a larger one
// (src/server/files/upload.ts); here so the browser needs no server module.

/** Uploads above this are refused (receipts are resized in the browser). */
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024
