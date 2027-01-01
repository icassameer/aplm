import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, MapPin, Phone, Plus, Trash2 } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import { useAuth } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import RCLookupPage from "@/pages/rc-lookup";

type Kind = "EVENT" | "SUBSCRIPTION" | "FOLLOW_UP" | "INSURANCE" | "HOLIDAY";

interface CalendarItem {
  id: string;
  kind: Kind;
  date: string; // YYYY-MM-DD
  time?: string | null;
  title: string;
  location?: string | null;
  notes?: string | null;
  canEdit?: boolean;
  phone?: string | null;
  phoneFromLead?: boolean;
  service?: string | null;
  vehicle?: string | null;
  owner?: string | null;
  insurer?: string | null;
  agencyName?: string;
}

const KINDS: Record<Kind, { label: string; color: string }> = {
  EVENT: { label: "Events", color: "bg-[#5D66B3]" },
  SUBSCRIPTION: { label: "Subscriptions ending", color: "bg-[#8A3A7C]" },
  FOLLOW_UP: { label: "Lead follow-ups", color: "bg-[#2F7D4B]" },
  INSURANCE: { label: "Insurance expiry", color: "bg-[#B4472E]" },
  HOLIDAY: { label: "Holidays", color: "bg-[#1F7A6D]" },
};

const PANEL = "rounded-[20px] bg-[#FFEDE3] text-[#2B1A10] dark:bg-[#2A201A] dark:text-[#F6E7DC]";
const ADD_BUTTON = "h-9 w-14 shrink-0 rounded-full bg-[#8F4A00] text-white flex items-center justify-center hover:bg-[#733B00] transition-colors";
const SOFT_TEXT = "text-[#75563F] dark:text-[#CDB3A0]";
const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8F4A00] dark:focus-visible:ring-[#F0A35E]";
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// Dates are handled as YYYY-MM-DD strings at UTC midnight, so no time zone can shift a day
const toKey = (d: Date) => d.toISOString().slice(0, 10);
const fromKey = (key: string) => new Date(`${key}T00:00:00Z`);
const addDays = (key: string, n: number) => toKey(new Date(fromKey(key).getTime() + n * 86400000));
const todayKey = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const format = (key: string, options: Intl.DateTimeFormatOptions) =>
  fromKey(key).toLocaleDateString("en-IN", { ...options, timeZone: "UTC" });
const formatTime = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "am" : "pm"}`;
};

const emptyForm = (date: string) => ({ id: "", title: "", eventDate: date, eventTime: "", location: "", notes: "" });

export default function CalendarPage() {
  const [location] = useLocation();
  const { user } = useAuth();
  const showRc = location === "/rc-lookup";
  // Tele Callers have no RC Lookup; Master Admin has it as a separate menu item
  if (user?.role === "TELE_CALLER" || user?.role === "MASTER_ADMIN") return <CalendarView />;
  const tab = (href: string, label: string, active: boolean) => (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${FOCUS} ${active ? "bg-[#8F4A00] text-white" : "text-foreground hover:bg-muted"}`}
      data-testid={`tab-${href.slice(1)}`}
    >
      {label}
    </Link>
  );

  return (
    <div>
      <nav className="flex gap-2 px-3 pt-3 sm:px-6 sm:pt-5 max-w-7xl mx-auto" aria-label="Calendar views">
        {tab("/calendar", "Calendar", !showRc)}
        {tab("/rc-lookup", "RC Lookup", showRc)}
      </nav>
      {showRc ? <RCLookupPage /> : <CalendarView />}
    </div>
  );
}

function CalendarView() {
  const { user } = useAuth();
  const isMaster = user?.role === "MASTER_ADMIN";
  const kinds = (Object.keys(KINDS) as Kind[]).filter((k) => k !== (isMaster ? "FOLLOW_UP" : "SUBSCRIPTION"));
  const { apiFetch } = useApi();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const today = todayKey();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [showEarlier, setShowEarlier] = useState(false);
  const [form, setForm] = useState<ReturnType<typeof emptyForm> | null>(null);
  const [detail, setDetail] = useState<CalendarItem | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const first = `${month}-01`;
  const gridStart = addDays(first, -fromKey(first).getUTCDay());
  const [year, mon] = month.split("-").map(Number);
  const last = toKey(new Date(Date.UTC(year, mon, 0)));
  const weeks = Math.ceil((fromKey(first).getUTCDay() + Number(last.slice(8))) / 7);
  const days = Array.from({ length: weeks * 7 }, (_, i) => addDays(gridStart, i));
  const gridEnd = days[days.length - 1];

  const { data, isLoading, error, refetch } = useQuery<CalendarItem[]>({
    queryKey: ["/api/calendar", gridStart, gridEnd],
    queryFn: () => apiFetch(`/api/calendar?from=${gridStart}&to=${gridEnd}`),
  });
  const items = data || [];
  const byDay = items.reduce<Record<string, CalendarItem[]>>((acc, item) => {
    (acc[item.date] ||= []).push(item);
    return acc;
  }, {});

  const isCurrentMonth = month === today.slice(0, 7);
  const monthItems = items.filter((i) => i.date.startsWith(month));
  const earlierCount = isCurrentMonth ? monthItems.filter((i) => i.date < today).length : 0;
  const listed = selectedDay
    ? byDay[selectedDay] || []
    : monthItems.filter((i) => !isCurrentMonth || showEarlier || i.date >= today);
  const listedDays = Array.from(new Set(listed.map((i) => i.date)));

  const goToMonth = (offset: number) => {
    setMonth(toKey(new Date(Date.UTC(year, mon - 1 + offset, 1))).slice(0, 7));
    setSelectedDay(null);
    setShowEarlier(false);
  };
  const goToToday = () => { setMonth(today.slice(0, 7)); setSelectedDay(null); setShowEarlier(false); };
  const openNew = () => {
    setConfirmDelete(false);
    setForm(emptyForm(selectedDay || (isCurrentMonth ? today : first)));
  };
  const openItem = (item: CalendarItem) => {
    if (item.kind === "EVENT" && item.canEdit) {
      setConfirmDelete(false);
      setForm({
        id: item.id, title: item.title, eventDate: item.date, eventTime: item.time || "",
        location: item.location || "", notes: item.notes || "",
      });
    } else {
      setDetail(item);
    }
  };

  const finish = (message: string) => {
    queryClient.invalidateQueries({ queryKey: ["/api/calendar"] });
    setForm(null);
    toast({ title: message });
  };
  const save = useMutation({
    mutationFn: ({ id, ...body }: ReturnType<typeof emptyForm>) =>
      apiFetch(id ? `/api/calendar/events/${id}` : "/api/calendar/events", { method: id ? "PATCH" : "POST", body: JSON.stringify(body) }),
    onSuccess: (_data, sent) => finish(sent.id ? "Event updated" : "Event added"),
    onError: (e: Error) => toast({ title: "Event not saved", description: e.message, variant: "destructive" }),
  });
  const remove = useMutation({
    mutationFn: (id: string) => apiFetch(`/api/calendar/events/${id}`, { method: "DELETE" }),
    onSuccess: () => finish("Event deleted"),
    onError: (e: Error) => toast({ title: "Event not deleted", description: e.message, variant: "destructive" }),
  });

  const monthTitle = format(first, { month: "long", year: "numeric" });

  return (
    <div className="p-3 sm:p-6 max-w-7xl mx-auto space-y-3">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] items-start">
        {/* Month grid */}
        <section className={`${PANEL} p-2 sm:p-4`} aria-label="Month">
          <div className="flex items-center gap-1 px-2 pb-3 pt-1">
            <h1 className="text-lg font-semibold flex-1 min-w-0 truncate" data-testid="text-calendar-month">{monthTitle}</h1>
            {!isCurrentMonth && (
              <button onClick={goToToday} className={`px-3 h-9 rounded-full text-sm font-medium hover:bg-black/5 dark:hover:bg-white/10 ${FOCUS}`} data-testid="button-calendar-today">Today</button>
            )}
            <button onClick={() => goToMonth(-1)} aria-label="Previous month" className={`h-9 w-9 rounded-full flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 ${FOCUS}`} data-testid="button-prev-month">
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button onClick={() => goToMonth(1)} aria-label="Next month" className={`h-9 w-9 mr-1 rounded-full flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 ${FOCUS}`} data-testid="button-next-month">
              <ChevronRight className="w-5 h-5" />
            </button>
            <button onClick={openNew} aria-label="Add event" className={`${ADD_BUTTON} ${FOCUS}`} data-testid="button-add-event">
              <Plus className="w-5 h-5" />
            </button>
          </div>

          <div className="grid grid-cols-7">
            {WEEKDAYS.map((d) => (
              <div key={d} className={`text-center text-xs font-medium pb-2 ${SOFT_TEXT}`}>
                <span className="sm:hidden" aria-hidden="true">{d[0]}</span>
                <span className="sr-only sm:not-sr-only">{d}</span>
              </div>
            ))}
            {days.map((day, i) => {
              const dayItems = byDay[day] || [];
              const shown = dayItems.length > 3 ? 2 : 3;
              const outside = !day.startsWith(month);
              return (
                <button
                  key={day}
                  onClick={() => setSelectedDay(selectedDay === day ? null : day)}
                  aria-pressed={selectedDay === day}
                  aria-label={`${format(day, { weekday: "long", day: "numeric", month: "long" })}, ${dayItems.length} item${dayItems.length === 1 ? "" : "s"}`}
                  className={`min-w-0 h-[84px] sm:h-[104px] px-0.5 sm:px-1 pt-1 flex flex-col items-stretch gap-0.5 overflow-hidden border-t border-[#F5D3BD] dark:border-[#46362B] ${i % 7 ? "border-l" : ""} ${FOCUS} focus-visible:ring-inset ${selectedDay === day ? "bg-[#FBD9C3] dark:bg-[#46362B]" : "hover:bg-[#FCE2D2] dark:hover:bg-[#352921]"}`}
                  data-testid={`day-${day}`}
                >
                  <span className={`mx-auto shrink-0 h-6 min-w-6 px-1 rounded-full text-sm leading-6 text-center tabular-nums ${day === today ? "bg-[#8F4A00] text-white font-semibold" : outside ? SOFT_TEXT : "font-medium"}`}>
                    {Number(day.slice(8))}
                  </span>
                  {dayItems.slice(0, shown).map((item) => (
                    <span key={item.id} className={`block shrink-0 truncate rounded px-1 text-left text-[10px] sm:text-[11px] leading-4 text-white ${KINDS[item.kind].color} ${outside ? "opacity-75" : ""}`}>
                      {item.title}
                    </span>
                  ))}
                  {dayItems.length > shown && (
                    <span className={`text-[10px] sm:text-[11px] leading-4 text-left px-1 ${SOFT_TEXT}`}>+{dayItems.length - shown} more</span>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* Subject list */}
        <section className={`${PANEL} p-3 sm:p-4 lg:max-h-[720px] lg:overflow-y-auto`} aria-label="Subjects">
          <div className="flex items-center gap-2 px-1 pb-3">
            <h2 className="text-lg font-semibold flex-1 min-w-0 truncate" data-testid="text-agenda-title">
              {selectedDay ? format(selectedDay, { weekday: "short", day: "numeric", month: "long" }) : monthTitle}
            </h2>
            {selectedDay && (
              <button onClick={() => setSelectedDay(null)} className={`px-3 h-9 rounded-full text-sm font-medium hover:bg-black/5 dark:hover:bg-white/10 ${FOCUS}`} data-testid="button-whole-month">
                Whole month
              </button>
            )}
            <button onClick={openNew} aria-label="Add event" className={`${ADD_BUTTON} ${FOCUS}`} data-testid="button-add-event-list">
              <Plus className="w-5 h-5" />
            </button>
          </div>

          {!selectedDay && earlierCount > 0 && (
            <button onClick={() => setShowEarlier(!showEarlier)} className={`mb-3 px-1 text-sm font-medium underline underline-offset-4 ${SOFT_TEXT} ${FOCUS}`} data-testid="button-show-earlier">
              {showEarlier ? "Hide earlier days" : `Show ${earlierCount} from earlier this month`}
            </button>
          )}

          {isLoading ? (
            <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-12 w-full rounded-xl" />)}</div>
          ) : error ? (
            <div className="px-1 py-6 text-sm">
              <p>The calendar could not be loaded. {(error as Error).message}</p>
              <Button variant="outline" size="sm" className="mt-3" onClick={() => refetch()}>Try again</Button>
            </div>
          ) : listedDays.length === 0 ? (
            <p className={`px-1 py-6 text-sm ${SOFT_TEXT}`}>
              {selectedDay ? "Nothing on this day." : "Nothing coming up this month."} Use + to add an event.
            </p>
          ) : (
            <ol className="space-y-4">
              {listedDays.map((day) => (
                <li key={day} className="flex gap-3">
                  <div className={`w-11 h-11 shrink-0 rounded-full flex flex-col items-center justify-center leading-none ${day === today ? "bg-[#8F4A00] text-white" : ""}`}>
                    <span className={`text-[11px] ${day === today ? "" : SOFT_TEXT}`}>{format(day, { weekday: "short" })}</span>
                    <span className="text-base font-medium mt-0.5 tabular-nums">{Number(day.slice(8))}</span>
                  </div>
                  <div className="flex-1 min-w-0 space-y-1.5">
                    {listed.filter((i) => i.date === day).map((item) => {
                      const line = [item.time && formatTime(item.time), item.location].filter(Boolean).join(" at ")
                        || [item.service || item.vehicle, item.owner || item.phone].filter(Boolean).join(", ")
                        || item.agencyName;
                      return (
                        <button
                          key={item.id}
                          onClick={() => openItem(item)}
                          className={`w-full text-left rounded-xl px-3 py-2.5 text-white hover:brightness-110 transition ${KINDS[item.kind].color} ${FOCUS} focus-visible:ring-offset-2`}
                          data-testid={`agenda-${item.id}`}
                        >
                          <span className="block text-sm font-medium break-words">{item.title}</span>
                          {line && <span className="block text-[13px] mt-0.5 break-words">{line}</span>}
                        </button>
                      );
                    })}
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      <ul className="flex flex-wrap gap-x-5 gap-y-1 px-2 text-sm text-foreground/70">
        {kinds.map((k) => (
          <li key={k} className="flex items-center gap-2"><span className={`w-3 h-3 rounded-sm ${KINDS[k].color}`} />{KINDS[k].label}</li>
        ))}
      </ul>

      {/* Add or edit event */}
      <Dialog open={!!form} onOpenChange={(open) => !open && setForm(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{form?.id ? "Edit event" : "Add event"}</DialogTitle>
            <DialogDescription>{isMaster ? "Only you can see this event. Agencies cannot." : "Everyone in your agency can see this event."}</DialogDescription>
          </DialogHeader>
          {form && (
            <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(form); }}>
              <div className="space-y-1.5">
                <Label htmlFor="event-title">Subject</Label>
                <Input id="event-title" value={form.title} maxLength={150} required autoFocus onChange={(e) => setForm({ ...form, title: e.target.value })} data-testid="input-event-title" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="event-date">Date</Label>
                  <Input id="event-date" type="date" value={form.eventDate} required onChange={(e) => setForm({ ...form, eventDate: e.target.value })} data-testid="input-event-date" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="event-time">Time (optional)</Label>
                  <Input id="event-time" type="time" value={form.eventTime} onChange={(e) => setForm({ ...form, eventTime: e.target.value })} data-testid="input-event-time" />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="event-place">Place (optional)</Label>
                <Input id="event-place" value={form.location} maxLength={200} onChange={(e) => setForm({ ...form, location: e.target.value })} data-testid="input-event-place" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="event-notes">Notes (optional)</Label>
                <Textarea id="event-notes" value={form.notes} maxLength={1000} onChange={(e) => setForm({ ...form, notes: e.target.value })} data-testid="input-event-notes" />
              </div>
              <div className="flex items-center gap-2">
                {form.id && (
                  <Button type="button" variant={confirmDelete ? "destructive" : "outline"} disabled={remove.isPending}
                    onClick={() => (confirmDelete ? remove.mutate(form.id) : setConfirmDelete(true))} data-testid="button-delete-event">
                    <Trash2 className="w-4 h-4 mr-1" /> {confirmDelete ? "Confirm delete" : "Delete"}
                  </Button>
                )}
                <Button type="submit" className="ml-auto" disabled={save.isPending} data-testid="button-save-event">
                  {save.isPending ? "Saving..." : form.id ? "Save changes" : "Add event"}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Follow-up, insurance, holiday or someone else's event */}
      <Dialog open={!!detail} onOpenChange={(open) => !open && setDetail(null)}>
        <DialogContent>
          {detail && (
            <>
              <DialogHeader>
                <DialogTitle className="pr-6 break-words">{detail.title}</DialogTitle>
                <DialogDescription>
                  {format(detail.date, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
                  {detail.time ? `, ${formatTime(detail.time)}` : ""}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-2 text-sm break-words">
                {detail.location && <p className="flex gap-2"><MapPin className="w-4 h-4 mt-0.5 shrink-0" />{detail.location}</p>}
                {detail.agencyName && <p>Agency: {detail.agencyName}</p>}
                {detail.owner && <p>Owner: {detail.owner}</p>}
                {detail.phone ? (
                  <p>Contact: <a href={`tel:${detail.phone}`} className="inline-flex items-center gap-1 font-medium underline underline-offset-4"><Phone className="w-4 h-4" />{detail.phone}</a>{detail.phoneFromLead && " (from Leads)"}</p>
                ) : detail.kind === "INSURANCE" && !isMaster && <p>Contact: Not available</p>}
                {detail.vehicle && <p>Vehicle: {detail.vehicle}</p>}
                {detail.insurer && <p>Insurer: {detail.insurer}</p>}
                {detail.service && <p>Service: {detail.service}</p>}
                {detail.notes && <p className="whitespace-pre-wrap">{detail.notes}</p>}
              </div>
              {detail.kind === "SUBSCRIPTION" && <Button asChild><Link href="/agencies">Open Agencies</Link></Button>}
              {detail.kind === "FOLLOW_UP" && <Button asChild><Link href="/leads">Open Leads</Link></Button>}
              {detail.kind === "INSURANCE" && user?.role !== "TELE_CALLER" && <Button asChild><Link href="/rc-lookup">Open RC Lookup</Link></Button>}
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
