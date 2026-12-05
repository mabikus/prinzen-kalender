import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, Check, ListFilter } from "lucide-react";
import { I, Orte, ProgrammKarte, TerminBadges, TerminZeile } from "@/components/termin";
import { ListenSkelett } from "@/components/termin-skelett";
import { jetztZwischengespeichert } from "@/lib/daten";
import { ladeAnsicht } from "@/lib/vertraulich";
import { filterListe } from "@/lib/labels";
import type { Termin } from "@/lib/types";
import { datumKurz, datumLang, MONATE, zeitplan, zeitText } from "@/lib/zeit";

export default function Startseite({ searchParams }: PageProps<"/">) {
  return (
    <Suspense fallback={<ListenSkelett />}>
      <Agenda searchParams={searchParams} />
    </Suspense>
  );
}

async function Agenda({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const sp = await searchParams;
  const mitVergangenen = sp.vergangen === "1";

  // Zwischengespeichert, damit der Tab vorgeladen ist (Änderungen in der Verwaltung erneuern sofort)
  const [{ termine: alle, gruppen }, jetzt] = await Promise.all([ladeAnsicht(), jetztZwischengespeichert()]);
  const filterAuswahl = filterListe(gruppen);
  const aktiv = filterAuswahl.find((f) => f.key === sp.f) ?? filterAuswahl[0];
  const filter = aktiv.key;
  const plan = zeitplan(alle);
  const nachId = new Map(alle.map((t) => [t.id, t]));

  const istVergangen = (t: Termin) => {
    if (t.datum !== jetzt.datum) return t.datum < jetzt.datum;
    const ende = plan.get(t.id)?.ende;
    return ende != null && ende < jetzt.minuten;
  };

  const gefiltert = alle.filter(aktiv.passt);
  const vergangenAnzahl = gefiltert.filter(istVergangen).length;
  const sichtbar = mitVergangenen ? gefiltert : gefiltert.filter((t) => !istVergangen(t));
  const naechster = gefiltert.find((t) => !istVergangen(t));
  const naechsterStart = naechster ? plan.get(naechster.id)?.start : null;

  // Gruppieren: Monat -> Tag
  const monate = new Map<string, Map<string, Termin[]>>();
  for (const t of sichtbar) {
    const m = t.datum.slice(0, 7);
    if (!monate.has(m)) monate.set(m, new Map());
    const tage = monate.get(m)!;
    if (!tage.has(t.datum)) tage.set(t.datum, []);
    tage.get(t.datum)!.push(t);
  }

  const link = (f: string, vergangen = mitVergangenen) => {
    const p = new URLSearchParams();
    if (f !== "alle") p.set("f", f);
    if (vergangen) p.set("vergangen", "1");
    const s = p.toString();
    return s ? `/?${s}` : "/";
  };

  return (
    <div className="space-y-6">
      {/* Filter ganz oben als eigene Karte mit rotem Streifen – fällt auf, ohne mit dem roten Kopf zu konkurrieren */}
      <section aria-labelledby="filter-titel" className="rounded-lg border border-linie border-l-[5px] border-l-marke-700 bg-panel py-3.5 shadow-[0_6px_18px_-10px_rgba(31,26,23,0.35)]">
        <h2 id="filter-titel" className="flex items-center gap-1.5 px-4 pb-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-marke-700">
          <I icon={ListFilter} className="size-4" />
          Termine anzeigen für
        </h2>
        <div className="relative">
          <nav aria-label="Filter" className="overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <ul className="flex gap-2 whitespace-nowrap pr-6">
              {filterAuswahl.map(({ key: f, label, beschreibung }) => (
                <li key={f}>
                  <Link
                    href={link(f)}
                    title={beschreibung}
                    aria-current={f === filter ? "true" : undefined}
                    className={`inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-[15px] font-semibold transition ${
                      f === filter
                        ? "bg-marke-700 text-white ring-1 ring-inset ring-marke-700 shadow-[0_4px_12px_-4px_rgba(155,18,25,0.55)]"
                        : "bg-papier text-tinte ring-1 ring-inset ring-linie hover:text-marke-700"
                    }`}
                  >
                    {f === filter ? <I icon={Check} className="size-4" /> : null}
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          {/* Zeigt an, dass es seitlich weitergeht */}
          <span aria-hidden className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-panel to-transparent" />
        </div>
      </section>

      {naechster && (
        <section className="overflow-hidden rounded-lg border border-linie bg-panel shadow-[0_1px_3px_rgba(31,26,23,0.06)]">
          {/* Bewusst ruhig: der rote Blickfang ist der Filter darüber */}
          <p className="border-b border-linie px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-grau">
            Als Nächstes{filter !== "alle" ? ` · ${aktiv.label}` : ""}
            {naechster.datum === jetzt.datum ? <span className="text-marke-700"> · heute</span> : null}
          </p>
          <Link
            href={`/termin/${encodeURIComponent(naechster.id)}`}
            scroll={false}
            prefetch
            className="group grid grid-cols-[auto_1fr] gap-x-4 gap-y-3 p-4 hover:bg-papier sm:grid-cols-[auto_1fr_auto] sm:gap-x-5 sm:p-5"
          >
            {naechsterStart != null ? (
              <div className="row-span-1 shrink-0 border-r border-linie pr-4 text-center sm:row-span-2 sm:pr-5">
                <div className="font-serif text-[34px] font-semibold tabular-nums leading-none text-marke-700 sm:text-4xl">
                  {zeitText(naechsterStart)}
                </div>
                <div className="mt-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-grau">
                  {naechster.treffzeit ? "Treffen" : "Beginn"}
                </div>
              </div>
            ) : (
              <div />
            )}
            <div className="min-w-0 self-center">
              <p className="text-[15px] font-semibold text-marke-700">{datumLang(naechster.datum)}</p>
            </div>
            <span className="hidden self-start sm:row-span-2 sm:block">
              <I icon={ArrowRight} className="mt-2 size-5 text-grau group-hover:text-marke-700" />
            </span>
            <div className="col-span-2 min-w-0 space-y-2 sm:col-span-1 sm:col-start-2">
              <h2 className="font-serif text-[24px] font-semibold leading-tight group-hover:text-marke-700 sm:text-[28px]">
                {naechster.tagesprogramm ? `${naechster.tagesprogramm}: ` : ""}
                {naechster.titel}
              </h2>
              <Orte t={naechster} />
              <TerminBadges t={naechster} gruppen={gruppen} />
            </div>
          </Link>
        </section>
      )}


      {vergangenAnzahl > 0 && (
        <p className="text-sm">
          <Link href={link(filter, !mitVergangenen)} className="text-marke-700 underline underline-offset-2">
            {mitVergangenen
              ? "Vergangene Termine ausblenden"
              : `${vergangenAnzahl} vergangene Termine anzeigen`}
          </Link>
        </p>
      )}

      {sichtbar.length === 0 && <p className="py-10 text-center text-grau">Keine Termine.</p>}

      {[...monate].map(([monat, tage]) => {
        const [jahr, m] = monat.split("-").map(Number);
        return (
          <section key={monat} className="space-y-4">
            <h2 className="flex items-baseline gap-3 pt-2.5">
              <span className="font-serif lining-nums text-2xl font-semibold text-marke-800">{MONATE[m - 1]}</span>
              <span className="text-sm text-grau">{jahr}</span>
              <span className="h-px flex-1 self-center bg-linie" aria-hidden />
            </h2>
            {[...tage].map(([datum, termine]) => (
              <div key={datum} id={datum} className="scroll-mt-20 space-y-2">
                {/* Tageskopf bleibt beim Scrollen oben stehen, bis der nächste Tag ihn wegschiebt (wie iOS) */}
                <h3 className="sticky top-[calc(59px+env(safe-area-inset-top))] z-10 -mx-4 bg-papier/95 px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-grau backdrop-blur">
                  <span className={datum === jetzt.datum ? "text-marke-700" : ""}>
                    {datumKurz(datum)}
                    {datum === jetzt.datum && " · heute"}
                  </span>
                  {[...new Set(termine.map((t) => t.tagesprogramm))]
                    .filter((p): p is string => !!p && termine.filter((t) => t.tagesprogramm === p).length < ZUSAMMENKLAPPEN_AB)
                    .map((p) => (
                      <span
                        key={p}
                        className="ml-2 text-marke-700"
                      >
                        · {p}
                      </span>
                    ))}
                </h3>
                <div className="space-y-2">
                  {bloecke(termine).map((b) =>
                    b.programm ? (
                      <ProgrammKarte
                        key={`${datum}-${b.programm}`}
                        name={b.programm}
                        termine={b.termine}
                        plan={plan}
                        gruppen={gruppen}
                        nachId={nachId}
                        vergangen={istVergangen}
                        offen={datum === jetzt.datum}
                      />
                    ) : (
                      b.termine.map((t) => (
                        <TerminZeile
                          key={t.id}
                          t={t}
                          z={plan.get(t.id)}
                          gruppen={gruppen}
                          vorher={t.anschluss_an ? nachId.get(t.anschluss_an) : undefined}
                          vergangen={istVergangen(t)}
                        />
                      ))
                    ),
                  )}
                </div>
              </div>
            ))}
          </section>
        );
      })}
    </div>
  );
}

/** Ab so vielen Programmpunkten wird ein Tagesprogramm zusammengeklappt. */
const ZUSAMMENKLAPPEN_AB = 3;

/** Teilt die Termine eines Tages in Einzeltermine und Tagesprogramme. */
function bloecke(termine: Termin[]): { programm: string | null; termine: Termin[] }[] {
  const anzahl = new Map<string, number>();
  for (const t of termine) if (t.tagesprogramm) anzahl.set(t.tagesprogramm, (anzahl.get(t.tagesprogramm) ?? 0) + 1);

  const ergebnis: { programm: string | null; termine: Termin[] }[] = [];
  const programme = new Map<string, Termin[]>();
  for (const t of termine) {
    const p = t.tagesprogramm;
    if (p && (anzahl.get(p) ?? 0) >= ZUSAMMENKLAPPEN_AB) {
      if (!programme.has(p)) {
        programme.set(p, []);
        ergebnis.push({ programm: p, termine: programme.get(p)! });
      }
      programme.get(p)!.push(t);
    } else {
      ergebnis.push({ programm: null, termine: [t] });
    }
  }
  return ergebnis;
}
