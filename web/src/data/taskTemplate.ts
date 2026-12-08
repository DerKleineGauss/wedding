import type { TemplateTopic } from "@/lib/tasks";

/**
 * Vorlage für typische Hochzeitsaufgaben. weeks = Wochen vor dem ersten Hochzeitstag (negativ = danach, null = ohne Datum).
 * Wird im Board über "Vorlage" ausgewählt und importiert; Themen werden per Name wiederverwendet, vorhandene Titel übersprungen.
 */
export const TASK_TEMPLATE: TemplateTopic[] = [
  {
    topic: "Unsere Ausstattung",
    description: "Ringe, Kleidung, Styling",
    tasks: [
      { title: "Brautkleid aussuchen und bestellen", weeks: 40, checklist: ["Brautmodengeschäfte auswählen", "Termine vereinbaren", "Kleid bestellen", "Änderungstermine planen"] },
      { title: "Anzug aussuchen", weeks: 24 },
      { title: "Eheringe aussuchen und bestellen", weeks: 20, checklist: ["Juweliere vergleichen", "Größe messen lassen", "Gravur festlegen"] },
      { title: "Schuhe und Accessoires", weeks: 12 },
      { title: "Probetermin Friseur und Make-up", weeks: 10 },
      { title: "Letzte Anprobe Kleid und Anzug", weeks: 2 },
      { title: "Ringe abholen", weeks: 2 },
    ],
  },
  {
    topic: "Location Trauung",
    tasks: [
      { title: "Ort der Trauung festlegen", weeks: 48 },
      { title: "Besichtigung mit Ablauf vor Ort", weeks: 12 },
      { title: "Plan B bei Regen", weeks: 8 },
    ],
  },
  {
    topic: "Location Party",
    tasks: [
      { title: "Ablauf und Raumplan mit dem Rugenhof abstimmen", weeks: 16 },
      { title: "Technik klären", weeks: 12, checklist: ["Strom", "Musikanlage", "Licht", "Mikrofon für Reden"] },
      { title: "Tischplan und Bestuhlung", weeks: 4 },
      { title: "Auf- und Abbau organisieren", weeks: 4 },
    ],
  },
  {
    topic: "Essen & Trinken",
    description: "Catering, Alkohol, weitere Mahlzeiten, Einkauf",
    tasks: [
      { title: "Caterer anfragen und Angebote vergleichen", weeks: 36, checklist: ["Angebot 1", "Angebot 2", "Angebot 3"] },
      { title: "Probeessen", weeks: 20 },
      { title: "Menü festlegen", weeks: 12, description: "Vegetarisch, vegan, Kinder, Allergien berücksichtigen" },
      { title: "Hochzeitstorte bestellen", weeks: 12 },
      { title: "Getränke planen und bestellen", weeks: 8, checklist: ["Mengen schätzen", "Lieferung oder Abholung", "Kühlung", "Leergut-Rückgabe"] },
      { title: "Weitere Mahlzeiten planen", weeks: 8, description: "Frühstück, Mittag, Abendessen an den Tagen vor und nach der Hochzeit" },
      { title: "Einkaufsliste und Einkauf", weeks: 1 },
    ],
  },
  {
    topic: "Gäste",
    description: "Unterkunft, Liste, wer hilft, Bedürfnisse",
    tasks: [
      { title: "Gästeliste erstellen", weeks: 52 },
      { title: "Zusagen nachhalten", weeks: 10 },
      { title: "Unterkünfte zuteilen und freigeben", weeks: 8 },
      { title: "Essenswünsche und Allergien sammeln", weeks: 8 },
      { title: "Helfer fragen und einteilen", weeks: 8 },
      { title: "Trauzeugen briefen", weeks: 6 },
    ],
  },
  {
    topic: "Programm & Zeitplan",
    tasks: [
      { title: "Grober Ablauf der drei Tage", weeks: 30 },
      { title: "Detaillierter Zeitplan Hochzeitstag", weeks: 6 },
      { title: "Zeitplan an Helfer und Dienstleister verteilen", weeks: 2 },
    ],
  },
  {
    topic: "Dekoration",
    tasks: [
      { title: "Farbkonzept und Stil festlegen", weeks: 30 },
      { title: "Blumen anfragen", weeks: 16, description: "Brautstrauß, Anstecker, Tisch- und Kirchenschmuck" },
      { title: "Deko besorgen und basteln", weeks: 8 },
      { title: "Tischdeko probeweise aufbauen", weeks: 6 },
      { title: "Aufbauplan Deko", weeks: 2 },
    ],
  },
  {
    topic: "Standesamt",
    tasks: [
      { title: "Termin beim Standesamt reservieren", weeks: 26 },
      { title: "Unterlagen besorgen", weeks: 16, checklist: ["Geburtsurkunden (beglaubigt)", "Aufenthaltsbescheinigungen", "Ausweise"] },
      { title: "Eheschließung anmelden", weeks: 12 },
      { title: "Namensfrage klären", weeks: 12 },
      { title: "Trauzeugen beim Standesamt angeben", weeks: 4 },
    ],
  },
  {
    topic: "Messe",
    description: "Musik, Ablauf etc.",
    tasks: [
      { title: "Kirche und Pfarrer/in anfragen", weeks: 48 },
      { title: "Traugespräch", weeks: 12 },
      { title: "Musik für die Messe", weeks: 12, checklist: ["Organist/in", "Chor oder Sänger/in", "Lieder auswählen"] },
      { title: "Ablauf, Lesungen und Fürbitten festlegen", weeks: 10 },
      { title: "Liedheft gestalten und drucken", weeks: 4 },
    ],
  },
  {
    topic: "Sonstiges",
    tasks: [
      { title: "Budget aufstellen", weeks: 52 },
      { title: "Notfallkörbchen packen", weeks: 1 },
    ],
  },
  {
    topic: "Papeterie",
    description: "Save-the-Date, Einladungen, Menükarten, Platzkarten, Tischplan, Dankeskarten",
    tasks: [
      { title: "Design der Papeterie festlegen", weeks: 44, description: "Handlettering, Farben, Schrift. Einheitlich für alle Karten." },
      { title: "Save-the-Date verschicken", weeks: 40 },
      { title: "Einladungen gestalten und drucken", weeks: 28 },
      { title: "Einladungen verschicken", weeks: 24 },
      { title: "Menükarten und Platzkarten", weeks: 3 },
      { title: "Tischplan gestalten und drucken", weeks: 2 },
    ],
  },
  {
    topic: "Fotos & Video",
    description: "Fotograf, Fotobox, Fotos der Gäste einsammeln",
    tasks: [
      { title: "Fotograf buchen", weeks: 40, checklist: ["Portfolios vergleichen", "Angebote einholen", "Vertrag unterschreiben"] },
      { title: "Videograf entscheiden", weeks: 36 },
      { title: "Fotobox organisieren", weeks: 16 },
      { title: "Shotlist und Gruppenfotos planen", weeks: 4 },
      { title: "Fotos der Gäste einsammeln", weeks: -2, description: "Upload auf der Website" },
    ],
  },
  {
    topic: "Musik & Unterhaltung",
    description: "Party: DJ oder Band, Eröffnungstanz, Spiele, Reden. Musik für die Messe siehe dort.",
    tasks: [
      { title: "DJ oder Band buchen", weeks: 36 },
      { title: "Eröffnungstanz auswählen und üben", weeks: 12 },
      { title: "Playlist und No-Go-Liste", weeks: 6 },
      { title: "Reden und Spiele koordinieren", weeks: 6 },
    ],
  },
  {
    topic: "Transport & Logistik",
    description: "Shuttles zwischen Trauung, Feier und Unterkunft, Parken, Hin- und Rücktransport",
    tasks: [
      { title: "Wege zwischen Trauung, Feier und Unterkunft klären", weeks: 20 },
      { title: "Shuttle organisieren", weeks: 12 },
      { title: "Parkmöglichkeiten klären", weeks: 8 },
      { title: "Transport von Deko, Getränken und Technik planen", weeks: 4 },
    ],
  },
  {
    topic: "Kinder",
    description: "Betreuung, Kindertisch, Beschäftigung",
    tasks: [
      { title: "Klären, wie viele Kinder kommen", weeks: 12 },
      { title: "Kinderbetreuung organisieren", weeks: 10 },
      { title: "Kindertisch und Beschäftigung", weeks: 4 },
    ],
  },
  {
    topic: "Website & Kommunikation",
    description: "Diese Website, Info-Mails, Gästegruppe",
    tasks: [
      { title: "Hochzeitswebsite fertigstellen", weeks: 30 },
      { title: "Infos zu Anreise und Ablauf auf die Website", weeks: 16 },
      { title: "Info-Mail an alle Gäste", weeks: 4 },
    ],
  },
  {
    topic: "Nach der Hochzeit",
    description: "Dankeskarten, Geliehenes zurückgeben, Namensänderung, Fotos teilen",
    tasks: [
      { title: "Geliehenes zurückgeben", weeks: -1 },
      { title: "Fotos auf der Website teilen", weeks: -6 },
      { title: "Dankeskarten verschicken", weeks: -6 },
      { title: "Namensänderung bei Ämtern, Bank, Versicherungen", weeks: -8 },
    ],
  },
  {
    topic: "Flitterwochen",
    tasks: [
      { title: "Ziel und Zeitraum festlegen", weeks: 30 },
      { title: "Reise buchen", weeks: 24 },
      { title: "Reisedokumente prüfen", weeks: 12, description: "Gültigkeit der Pässe, ggf. Visum. Bei Namensänderung auf den Namen im Pass achten." },
    ],
  },
];
