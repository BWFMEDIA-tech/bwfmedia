import { describe, expect, it } from 'vitest';
import { visibleVideoRows } from './video-shelf';
const rows = [{id:'public',user_id:'other',is_published:true},{id:'own-draft',user_id:'owner',is_published:false},{id:'other-draft',user_id:'other',is_published:false}];
describe('video shelf transitions', () => {
  it('keeps drafts off Discover even before a refreshed query finishes', () => expect(visibleVideoRows(rows,'Discover','owner').map(r=>r.id)).toEqual(['public']));
  it('keeps drafts off saved public shelves', () => expect(visibleVideoRows(rows,'My List','owner').map(r=>r.id)).toEqual(['public']));
  it('preserves owner draft access in My Videos', () => expect(visibleVideoRows(rows,'My Videos','owner').map(r=>r.id)).toEqual(['own-draft']));
});