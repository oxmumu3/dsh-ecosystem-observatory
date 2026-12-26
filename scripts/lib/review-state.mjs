import { required } from './features.mjs';

export function incompleteStage({ doc, flash, selected, pro, audit, facts }) {
  if (!doc) return 'document';
  if (!flash) return 'flash';
  if (selected && !pro) return 'pro';
  if (pro && !audit) return 'audit';
  if (required(flash, pro, audit) && !facts) return 'facts';
  return null;
}
export function withheld(id) {
  return { id, method: 'pending', tasks: [], source: 'catalog', confidence: 'low',
    reason: '尚未完成复核', scores: [], evidence: [], evidenceLines: [] };
}
export function validationReason(e) {
  if (e instanceof SyntaxError) return 'json';
  return ['evidence','pair','format','unsupported personal track','Invalid functional evidence'].includes(e.message)
    ? e.message.replaceAll(' ', '-') : 'invalid';
}
// Also embedded in the offline HTML. A missed build must not freeze a green indicator.
// Dates describe calendar days in Shanghai. The API exposes first stale day for clients.
export function deliveryState(meta, counts, review, today = new Date(Date.now()+8*3600000).toISOString().slice(0,10)) {
  const shift = (day,n) => new Date(Date.parse(day)+86400000*n).toISOString().slice(0,10);
  const end=meta.downloads_window.end, snapshot=meta.snapshot_date;
  const stale_from=[shift(snapshot,2),shift(end,4),shift(meta.plugins_updated || snapshot,4)].sort()[0];
  const pending=counts.pending||0;
  return { snapshot_date:snapshot, catalog_date:meta.plugins_updated, download_end:end, stale_from,
    as_of:today, stale:today>=stale_from, mode:pending?'partial':'complete',
    total:counts.total, reviewed:counts.total-pending, pending, missing:review?.missing||{},
    last_complete:pending ? review?.last_complete||null : snapshot,
    last_complete_revision:pending ? review?.last_complete_revision||null : null };
}
