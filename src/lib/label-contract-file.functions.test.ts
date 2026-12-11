import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ sign: vi.fn(), header: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    const builder = {
      middleware: () => builder,
      inputValidator: () => builder,
      handler: (fn: unknown) => fn,
    };
    return builder;
  },
}));
vi.mock("@tanstack/react-start/server", () => ({ setResponseHeader: mocks.header }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: { storage: { from: () => ({ createSignedUrl: mocks.sign }) } },
}));

import { getLabelContractFileUrl } from "./label-command.functions";

type Row = { label_id: string; artist_id: string | null; file_path: string; file_name: string };
const contract: Row = {
  label_id: "label-one", artist_id: "named-artist",
  file_path: "label-one/contract-one/agreement.pdf", file_name: "agreement.pdf",
};

function database(row: Row | null, role: string | null) {
  return { from: (table: string) => {
    const chain = {
      select: () => chain,
      eq: () => chain,
      maybeSingle: async () => ({ data: table === "label_contracts" ? row : role ? { role } : null, error: null }),
    };
    return chain;
  } };
}

const run = getLabelContractFileUrl as unknown as (input: {
  data: { id: string };
  context: { userId: string; supabase: ReturnType<typeof database> };
}) => Promise<{ url: string }>;

beforeEach(() => {
  vi.clearAllMocks();
  mocks.sign.mockResolvedValue({ data: { signedUrl: "https://files.example.test/private.pdf?token=temporary" }, error: null });
});

describe("private label contract signer", () => {
  it.each(["owner", "manager", "anr"])("preserves authorized %s access with a five-minute inline link", async (role) => {
    await expect(run({ data: { id: "contract-one" }, context: { userId: "team-member", supabase: database(contract, role) } }))
      .resolves.toEqual({ url: "https://files.example.test/private.pdf?token=temporary" });
    expect(mocks.sign).toHaveBeenCalledWith(contract.file_path, 300);
    expect(mocks.header).toHaveBeenCalledWith("Cache-Control", "private, no-store");
  });
  it("preserves the named artist's access without a team seat", async () => {
    await run({ data: { id: "contract-one" }, context: { userId: "named-artist", supabase: database(contract, null) } });
    expect(mocks.sign).toHaveBeenCalledWith(contract.file_path, 300);
  });
  it.each([{ user: "new-user", role: null }, { user: "finance-member", role: "finance" }, { user: "platform-admin-without-label-access", role: null }])(
    "denies $user before privileged signing", async ({ user, role }) => {
      await expect(run({ data: { id: "contract-one" }, context: { userId: user, supabase: database(contract, role) } }))
        .rejects.toThrow("permission");
      expect(mocks.sign).not.toHaveBeenCalled();
    },
  );
  it("denies inaccessible or deleted contract rows", async () => {
    await expect(run({ data: { id: "contract-one" }, context: { userId: "new-user", supabase: database(null, null) } }))
      .rejects.toThrow("No file attached");
    expect(mocks.sign).not.toHaveBeenCalled();
  });
});