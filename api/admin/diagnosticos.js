import { handleAdmin } from '../_lib/admin.js';

export function GET(request) {
  return handleAdmin(request, { fetch: globalThis.fetch, env: process.env });
}
