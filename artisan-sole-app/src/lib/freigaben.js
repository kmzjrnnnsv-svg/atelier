/**
 * Was schon offen ist und was noch wartet.
 *
 * Ein Schalter an einer Stelle, keine Bedingung an dreißig. Wer den Bereich
 * öffnen will, setzt hier `true` und rollt aus — es muss nichts gesucht und
 * nichts rückgebaut werden.
 */

/**
 * Der Firmenbereich (Anmeldung, Übersicht, Kampagnen, Profil).
 *
 * Steht auf `false`: Die Erklärseiten bleiben erreichbar — sie sollen ja
 * Interesse wecken —, aber wer sich anmeldet, sieht einen Hinweis statt eines
 * halb betreuten Bereichs. Eine Sammelbestellung anzunehmen, die niemand
 * ausführen kann, kostet mehr Vertrauen als ein ehrliches „bald".
 *
 * Verwaltungsrollen kommen weiterhin durch. Sonst könnte niemand prüfen, was
 * er da freischaltet.
 */
export const FIRMENBEREICH_OFFEN = false

/**
 * Der ganze Laden.
 *
 * Steht auf `false`: Wer artisansole.com aufruft, sieht nur „Coming soon".
 * Erreichbar bleiben, was erreichbar bleiben muss:
 *
 *   • Impressum, Datenschutz, AGB (/legal/…) — das Impressum muss auch auf
 *     einer geschlossenen Seite einen Klick entfernt sein.
 *   • Anmeldung und Verwaltung (/login, /cms, /verwaltung), damit weiter
 *     gepflegt werden kann.
 *   • Angemeldete Verwaltungsrollen (admin, curator) sehen den Laden wie
 *     immer — sonst könnte niemand prüfen, was er da gleich öffnet.
 *   • Wer einmal mit ?vorschau=atelier kommt, sieht den Laden auf diesem
 *     Gerät ebenfalls (zum Herzeigen, ohne Konto). ?vorschau=aus beendet es.
 *
 * Zum Öffnen hier `true` setzen und ausrollen.
 */
export const LADEN_OFFEN = false

export const VORSCHAU_SCHLUESSEL = 'atelier'
