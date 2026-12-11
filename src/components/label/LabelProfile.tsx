import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { ExternalLink } from "lucide-react";
import { updateLabel } from "@/lib/labels.functions";
import type { LabelContext } from "@/lib/label-command.functions";
import { EmptyState, LabelCard, SectionHeader } from "./command-shell";

export function LabelProfile({ context }: { context: LabelContext }) {
  const qc = useQueryClient();
  const runUpdate = useServerFn(updateLabel);
  const [name, setName] = useState(context.label.name ?? "");
  const [website, setWebsite] = useState(context.label.website ?? "");
  const [logo, setLogo] = useState(context.label.logo_url ?? "");
  const [bio, setBio] = useState(context.label.bio ?? "");

  const save = useMutation({
    mutationFn: () =>
      runUpdate({
        data: {
          id: context.label.id,
          name: name.trim(),
          bio: bio.trim() || null,
          website: website.trim() || null,
          logo_url: logo.trim() || null,
        },
      }),
    onSuccess: () => {
      toast.success("Label profile updated");
      qc.invalidateQueries({ queryKey: ["label-context", context.label.id] });
    },
    onError: (e: any) => toast.error(e?.message ?? "Could not save the label profile"),
  });

  if (!context.can.editLabel) {
    return <EmptyState text="Only an owner or manager can change the label profile." />;
  }

  return (
    <div>
      <SectionHeader
        title="Label Profile"
        subtitle="How your label appears to artists, partners and the public."
        action={
          <Link
            to="/labels/$labelId/showcases"
            params={{ labelId: context.label.id }}
            className="inline-flex items-center gap-2 rounded-xl border border-white/12 px-4 py-2.5 text-xs font-semibold text-bone/75 hover:border-brand-cyan/40 hover:text-bone"
          >
            <ExternalLink className="h-3.5 w-3.5" /> Public label page
          </Link>
        }
      />

      <LabelCard title="Profile details">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-xs text-bone/50">
            Label name
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-white/10 bg-black/50 px-3 py-2.5 text-sm text-bone outline-none focus:border-brand-cyan"
            />
          </label>
          <label className="text-xs text-bone/50">
            Website
            <input
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="https://…"
              className="mt-1 w-full rounded-xl border border-white/10 bg-black/50 px-3 py-2.5 text-sm text-bone outline-none focus:border-brand-cyan"
            />
          </label>
          <label className="text-xs text-bone/50 sm:col-span-2">
            Logo image URL
            <input
              value={logo}
              onChange={(e) => setLogo(e.target.value)}
              className="mt-1 w-full rounded-xl border border-white/10 bg-black/50 px-3 py-2.5 text-sm text-bone outline-none focus:border-brand-cyan"
            />
          </label>
          <label className="text-xs text-bone/50 sm:col-span-2">
            Bio
            <textarea
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              rows={4}
              className="mt-1 w-full rounded-xl border border-white/10 bg-black/50 px-3 py-2.5 text-sm text-bone outline-none focus:border-brand-cyan"
            />
          </label>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => save.mutate()}
            disabled={save.isPending || !name.trim()}
            className="rounded-xl bg-brand-blue px-4 py-2.5 text-xs font-bold text-bone transition hover:brightness-125 disabled:opacity-40"
          >
            {save.isPending ? "Saving…" : "Save changes"}
          </button>
          <span className="text-[11px] text-bone/35">
            Slug: {context.label.slug ?? "not set"} · Owner seat: {context.role ?? "—"}
          </span>
        </div>
      </LabelCard>
    </div>
  );
}
