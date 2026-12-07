import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { CalendarDays, CheckCircle2, Pencil, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/lib/auth-context";
import {
  getAdminMicDrop,
  saveMicDropSchedule,
  completeMicDropBooking,
} from "@/lib/mic-drop.functions";
import { formatMicDropDate, micDropStatus, micDropPackage } from "@/lib/mic-drop";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/mic-drop-bookings")({
  head: () => ({
    meta: [
      { title: "Mic Drop Bookings — Tunevio Administration" },
      {
        name: "description",
        content: "Manage administrator-set Mic Drop event schedules and artist bookings.",
      },
      { property: "og:title", content: "Mic Drop Bookings — Tunevio Administration" },
      { property: "og:description", content: "Private Mic Drop schedule and booking management." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminMicDrop,
});
function AdminMicDrop() {
  const auth = useAuth();
  const read = useServerFn(getAdminMicDrop);
  const save = useServerFn(saveMicDropSchedule);
  const complete = useServerFn(completeMicDropBooking);
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ["admin-mic-drop"],
    queryFn: () => read(),
    enabled: auth.roles.includes("admin"),
  });
  const [title, setTitle] = useState("Mic Drop");
  const [dateTime, setDateTime] = useState("");
  const [location, setLocation] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const resetForm = () => {
    setEditingId(null);
    setTitle("Mic Drop");
    setDateTime("");
    setLocation("");
  };
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["admin-mic-drop"] });
    void qc.invalidateQueries({ queryKey: ["my-mic-drop"] });
    void qc.invalidateQueries({ queryKey: ["public-mic-drop-schedule"] });
  };
  const schedule = useMutation({
    mutationFn: () => save({ data: { title, centralDateTime: dateTime, location, ...(editingId ? { eventId: editingId } : {}) } }),
    onSuccess: () => {
      toast.success(editingId ? "Mic Drop event updated" : "Mic Drop schedule saved");
      refresh();
      resetForm();
    },
    onError: (e) => toast.error(e.message),
  });
  const finish = useMutation({
    mutationFn: (bookingId: string) => complete({ data: { bookingId } }),
    onSuccess: () => {
      toast.success("Event completed");
      refresh();
    },
    onError: (e) => toast.error(e.message),
  });
  if (auth.loading || auth.rolesLoading)
    return (
      <p className="p-8" role="status">
        Checking access…
      </p>
    );
  if (!auth.roles.includes("admin"))
    return (
      <p className="p-8" role="alert">
        Administrator access required.
      </p>
    );
  return (
    <main className="mx-auto max-w-5xl space-y-8 p-4 sm:p-8">
      <header>
        <Link to="/admin/bookings" className="text-sm text-primary">
          Bookings
        </Link>
        <h1 className="mt-3 text-3xl font-bold">Mic Drop Bookings</h1>
      </header>
      <section>
        <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold">
          <CalendarDays className="text-primary" />
          {editingId ? "Edit event schedule" : "Preset event schedule"}
        </h2>
        <form
          className="grid gap-4 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            schedule.mutate();
          }}
        >
          <label className="text-sm">
            Event name
            <Input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-2"
            />
          </label>
          <label className="text-sm">
            Date & time · Central Time
            <Input
              required
              type="datetime-local"
              value={dateTime}
              onChange={(e) => setDateTime(e.target.value)}
              className="mt-2"
            />
          </label>
          <label className="text-sm">
            Location
            <Input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="mt-2"
            />
          </label>
          <div className="flex flex-wrap gap-2 self-end">
            <Button type="submit" disabled={schedule.isPending}>
              {schedule.isPending ? "Saving…" : editingId ? "Save changes" : "Save event schedule"}
            </Button>
            {editingId && <Button type="button" variant="outline" onClick={resetForm} disabled={schedule.isPending}><X className="h-4 w-4" />Cancel</Button>}
          </div>
        </form>
        {editingId && <p className="mt-3 text-sm text-muted-foreground">Existing bookings retain their original confirmed date and time. Contact booked artists if the event is rescheduled.</p>}
      </section>
      <section>
        <h2 className="mb-4 text-lg font-semibold">Scheduled events</h2>
        {query.data?.events.map((e) => (
          <div key={e.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-3">
            <div>
            <h3 className="font-semibold">{e.title}</h3>
            <p className="text-sm text-muted-foreground">
              {formatMicDropDate(e.starts_at)} · {e.status}
            </p>
            {e.location && <p className="text-sm text-muted-foreground">{e.location}</p>}
            </div>
            {e.status === "scheduled" && <Button variant="outline" size="sm" disabled={schedule.isPending} aria-label={`Edit ${e.title}`} onClick={() => {
              setEditingId(e.id);
              setTitle(e.title);
              setLocation(e.location ?? "");
              setDateTime(new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(e.starts_at)).replace(" ", "T"));
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}><Pencil className="h-4 w-4" />Edit</Button>}
          </div>
        ))}
        {query.data?.events.length === 0 && (
          <p className="text-muted-foreground">No Mic Drop event scheduled.</p>
        )}
      </section>
      <section>
        <h2 className="mb-4 text-lg font-semibold">Artist bookings</h2>
        {query.isError && (
          <p role="alert" className="text-destructive">
            Could not load bookings.
          </p>
        )}
        <div className="divide-y divide-border">
          {query.data?.bookings.map((b) => (
            <article key={b.id} className="flex flex-wrap justify-between gap-4 py-4">
              <div>
                <h3 className="font-semibold">
                  {b.full_name} · {b.mic_drop_song_title}
                </h3>
                <p className="text-sm text-muted-foreground">
                  {micDropPackage(b.package_id ?? "").label} · {b.event_starts_at ? formatMicDropDate(b.event_starts_at) : `${b.preferred_date} · ${b.preferred_time.replace("America/Chicago", "Central Time")}`}
                </p>
                <p className="mt-1 text-sm text-primary">
                  {micDropStatus(b.status)}
                  {b.mic_drop_environment === "sandbox" ? " (test)" : ""}
                </p>
              </div>
              {b.status === "confirmed" && (
                <Button
                  variant="outline"
                  disabled={finish.isPending}
                  onClick={() => finish.mutate(b.id)}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Mark event completed
                </Button>
              )}
            </article>
          ))}
        </div>
        {query.data?.bookings.length === 0 && (
          <p className="text-muted-foreground">No artist bookings yet.</p>
        )}
      </section>
    </main>
  );
}
