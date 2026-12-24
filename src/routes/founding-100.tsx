import { createFileRoute, Link } from "@tanstack/react-router";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { FoundingBadge, FoundingCrest, useFounding100 } from "@/components/founding/FoundingBadge";
import { FoundingApply, useMyFoundingApplication } from "@/components/founding/FoundingApply";
import { buildFoundingSlots, formatFoundingNumber, foundingRemaining, FOUNDING_TOTAL, FOUNDING_MEMBER_TYPES, FOUNDING_TYPE_LABEL, isFoundingMemberType } from "@/lib/founding-100";

const TITLE = "Tunevio Founding 100 — The First 100 Members | TUNEVIO";
const DESCRIPTION = "Meet the Tunevio Founding 100: the first 100 approved artists, listeners, DJs, hosts and labels, each with a permanent number. Apply while numbers remain.";

export const Route = createFileRoute("/founding-100")({
  component: FoundingPage,
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://tunevio.com/founding-100" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://tunevio.com/founding-100" }],
  }),
});

function FoundingPage() {
  const { list, isPending, isError } = useFounding100();
  const mine = useMyFoundingApplication();
  const remaining = foundingRemaining(list);
  const slots = buildFoundingSlots(list);
  const myNumber = mine.data?.status === "approved" ? mine.data.membership_number : null;
  const myType = isFoundingMemberType(mine.data?.member_type) ? mine.data.member_type : "artist";

  return (
    <main className="mx-auto w-full max-w-6xl px-4 pb-16 sm:px-6">
      <section className="founding-hero flex flex-col items-center gap-4 px-2 pb-8 pt-8 text-center sm:pt-12">
        <ul aria-label="Founding 100 badges" className="grid w-full max-w-5xl grid-cols-6 gap-x-3 gap-y-4 sm:grid-cols-5 sm:gap-5">
          {FOUNDING_MEMBER_TYPES.map((type, index) => (
            <li key={type} className={`col-span-2 min-w-0 sm:col-span-1 ${index === 3 ? "col-start-2 sm:col-start-auto" : index === 4 ? "col-start-4 sm:col-start-auto" : ""}`}>
              <FoundingCrest expandable number={type === myType ? myNumber : null} memberType={type} className="mx-auto w-full max-w-48" />
              <p className="mt-2 text-sm font-semibold text-brand-silver">{FOUNDING_TYPE_LABEL[type]}</p>
            </li>
          ))}
        </ul>
        <h1 className="founding-title text-4xl sm:text-6xl">Tunevio <span className="text-brand-cyan">Founding 100</span></h1>
        <p className="max-w-xl text-sm text-muted-foreground sm:text-base">The first 100 artists, listeners, DJs, hosts and labels building the future of independent music. Every member holds a permanent number that is never issued again.</p>
        <p role="status" className="rounded-full border border-border px-5 py-2 text-sm font-bold tracking-widest">
          {isPending ? "LOADING…" : isError ? "COUNT UNAVAILABLE" : <>FOUNDING MEMBERS: <span className="text-brand-cyan">{list.members.length}/{FOUNDING_TOTAL}</span></>}
        </p>
        {!isPending && !isError && <p className="text-xs text-muted-foreground">{remaining} {remaining === 1 ? "number" : "numbers"} remaining</p>}
        <Button asChild size="lg"><a href="#apply">Apply for Founding 100</a></Button>
      </section>

      <section aria-labelledby="f100-members" className="mt-4">
        <h2 id="f100-members" className="mb-4 text-lg font-bold tracking-wide">Founding Members</h2>
        {isError ? <p role="alert" className="text-sm text-destructive">The Founding 100 could not be loaded. Refresh to try again.</p>
          : isPending ? <p role="status" className="text-sm text-muted-foreground">Loading founding members…</p>
          : list.members.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">No founding members have been approved yet. The first number is still open.</p>
          ) : (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {list.members.map((m) => (
                <li key={m.number} className="rounded-xl border border-border bg-card p-4 text-center">
                  <Link to="/artist/$id" params={{ id: m.publicId }} className="group block">
                    <Avatar className="mx-auto h-20 w-20 ring-2 ring-brand-cyan/60 sm:h-24 sm:w-24">
                      <AvatarImage src={m.avatarUrl ?? undefined} alt={m.name} className="object-cover" />
                      <AvatarFallback>{m.name.slice(0, 2).toUpperCase()}</AvatarFallback>
                    </Avatar>
                    <p className="mt-3 text-xs font-bold tracking-widest text-brand-cyan">{formatFoundingNumber(m.number)}</p>
                    <p className="mt-1 flex items-center justify-center gap-1.5 font-semibold group-hover:text-primary">
                      <span className="truncate">{m.name}</span>
                      <FoundingBadge userId={m.artistId} size="sm" />
                    </p>
                    <p className="truncate text-xs text-muted-foreground">{FOUNDING_TYPE_LABEL[m.memberType]}{m.genre ? ` · ${m.genre}` : ""}</p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
      </section>

      {!isPending && !isError && (
        <section aria-labelledby="f100-slots" className="mt-10">
          <h2 id="f100-slots" className="mb-1 text-lg font-bold tracking-wide">All 100 numbers</h2>
          <p className="mb-4 text-xs text-muted-foreground">Lit numbers are held by a founding member. Crossed-out numbers are retired. The rest are open.</p>
          <ol className="grid grid-cols-5 gap-1.5 sm:grid-cols-10">
            {slots.map((s) => (
              <li key={s.number}>
                {s.state === "member" ? (
                  <Link to="/artist/$id" params={{ id: s.member.publicId }} className="founding-slot" data-state="member" aria-label={`${formatFoundingNumber(s.number)}: ${s.member.name}`} title={s.member.name}>
                    {String(s.number).padStart(3, "0")}
                  </Link>
                ) : (
                  <span className="founding-slot" data-state={s.state} aria-label={`${formatFoundingNumber(s.number)}: ${s.state === "retired" ? "retired" : "available"}`}>
                    {String(s.number).padStart(3, "0")}
                  </span>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}

      <section id="apply" aria-labelledby="f100-apply" className="mx-auto mt-12 max-w-xl scroll-mt-24 rounded-2xl border border-border bg-card p-5 sm:p-8">
        <h2 id="f100-apply" className="founding-title mb-1 text-center text-2xl">Founding 100 Application</h2>
        <p className="mb-5 text-center text-sm text-muted-foreground">Only a Tunevio administrator can approve a membership. Your badge appears after approval.</p>
        <FoundingApply remaining={remaining} />
      </section>
    </main>
  );
}
