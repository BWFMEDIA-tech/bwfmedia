import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ publicFrom: vi.fn(), sign: vi.fn(), admin: { storage: { from: vi.fn() } } }));
vi.mock('@tanstack/react-start', () => ({ createServerFn: () => {
  const builder = { middleware: () => builder, inputValidator: () => builder, handler: (h: unknown) => h };
  return builder;
} }));
vi.mock('@/integrations/supabase/auth-middleware', () => ({ requireSupabaseAuth: {} }));
vi.mock('./public-db.server', () => ({ createPublicDb: () => ({ from: mocks.publicFrom }) }));
vi.mock('@/integrations/supabase/client.server', () => ({ supabaseAdmin: mocks.admin }));
vi.mock('./storage/sign-media.server', () => ({ signApprovedMedia: mocks.sign }));
import { signPublicVideoPaths, signVideoPaths } from './video-sign.functions';
const own = '11111111-1111-4111-8111-111111111111';
const pub = `${own}/public.mp4`, draft = `${own}/draft.mp4`;
function query(rows: object[]) { return { select: () => ({ in: async () => ({ data: rows }) }) }; }
const publicCall = signPublicVideoPaths as unknown as (args: { data: { paths: string[] } }) => Promise<{results:Record<string,string|null>}>;
const privateCall = signVideoPaths as unknown as (args: { data: {paths:string[]}, context: {userId:string,supabase:{from:typeof mocks.publicFrom}} }) => Promise<{results:Record<string,string|null>}>;
beforeEach(() => {
  vi.clearAllMocks();
  mocks.sign.mockImplementation(async ({ references }: {references:string[]}) => Object.fromEntries(references.map(p => [p,`signed:${p}`])));
});
describe('video signing authorization', () => {
  it('public signing uses anonymous-policy results and denies draft references', async () => {
    mocks.publicFrom.mockImplementation(() => query([{ storage_path: pub, thumbnail_path: null }]));
    expect((await publicCall({data:{paths:[pub,draft]}})).results).toEqual({[pub]:`signed:${pub}`,[draft]:null});
    expect(mocks.publicFrom).toHaveBeenCalledWith('videos');
  });
  it('unrelated signed-in viewers cannot sign hidden videos', async () => {
    const from = vi.fn(() => query([]));
    expect((await privateCall({data:{paths:[draft]},context:{userId:'viewer',supabase:{from}}})).results[draft]).toBeNull();
    expect(mocks.sign).not.toHaveBeenCalled();
  });
  it('owners retain private upload preview access', async () => {
    const from = vi.fn();
    expect((await privateCall({data:{paths:[draft]},context:{userId:own,supabase:{from}}})).results[draft]).toBe(`signed:${draft}`);
  });
  it('admins can sign exact references allowed by their authenticated row policies', async () => {
    const from = vi.fn(() => query([{storage_path:draft,thumbnail_path:null}]));
    expect((await privateCall({data:{paths:[draft]},context:{userId:'admin',supabase:{from}}})).results[draft]).toBe(`signed:${draft}`);
  });
});
