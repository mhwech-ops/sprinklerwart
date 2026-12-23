# Sprinklerwart – digitales Kontrollbuch

Web-App (PWA) für die wöchentliche Kontrolle und die monatliche Funktionskontrolle einer Sprinkleranlage.
Läuft komplett im Browser, auch ohne Internet. **Keine Daten verlassen das Gerät** (Speicher: IndexedDB).

**Download Android-App:** [neueste APK](https://github.com/mhwech-ops/sprinklerwart/releases/latest/download/Sprinklerwart.apk)
· [alle Versionen](https://github.com/mhwech-ops/sprinklerwart/releases)

## Starten

```bash
npm install      # einmalig
npm run dev      # Entwicklung: http://localhost:5173
npm run build    # Produktions-Build in ./dist
npm run preview  # Build lokal testen: http://localhost:4173
npm test         # Unit-Tests (Vitest)
```

## Aufs Handy installieren

Die App muss über **HTTPS** erreichbar sein (sonst kein Offline-Modus/keine Installation).
Den Ordner `dist/` auf einen beliebigen statischen Webspace hochladen (z.B. Netlify Drop, GitHub Pages, eigener Webserver).

- **Android (Chrome):** Seite öffnen → Menü ⋮ → *App installieren* / *Zum Startbildschirm hinzufügen*.
- **iPhone (Safari):** Seite öffnen → Teilen-Symbol → *Zum Home-Bildschirm*.

Nach dem ersten Öffnen funktioniert die App ohne Internet.

> Zum Testen im lokalen WLAN: `npm run dev -- --host` und am Handy die angezeigte IP öffnen
> (Installation/Offline geht dort nur eingeschränkt, da kein HTTPS).

## Android-App (APK)

Bei jedem Push auf `main` baut `.github/workflows/android.yml` die Android-App (Capacitor) und legt sie als
**Release** ab: Repository → *Releases* → neueste Version → `Sprinklerwart.apk`.

Installieren: APK auf dem Handy herunterladen, öffnen, «Installation aus unbekannten Quellen» für den Browser/Dateimanager erlauben.
Neue Versionen installieren sich als Update über die alte – die gespeicherten Kontrollen bleiben erhalten
(fester Signatur-Schlüssel, im Repo nur verschlüsselt als `android/app/sprinklerwart.keystore.enc`;
der Build entschlüsselt ihn mit dem Actions-Secret `KEYSTORE_PASS`).

In der App öffnen PDF/CSV/JSON-Exporte das Android-Teilen-Menü (Mail, Drive, Dateien …).

Lokal bauen (braucht Node 24, JDK 21, Android SDK): `npm run build && npx cap sync android && cd android && ./gradlew assembleRelease`

## Browser-Version auf Netlify

Live: https://cosmic-youtiao-38a6ee.netlify.app
Aktualisieren: `npm run build`, dann bei Netlify im Projekt unter *Deploys* den Ordner `dist/` in das Feld ziehen.
Hinweis: Browser-Version und Android-App speichern getrennt. Daten bei Bedarf per JSON-Sicherung übertragen.

## Veröffentlichung im Browser (GitHub Pages, optional)

Manuell startbar über *Actions → Deploy to GitHub Pages*. Braucht ein öffentliches Repo oder GitHub Pro. Einmalig nötig: im Repository unter **Settings → Pages → Source** «GitHub Actions» wählen.
Adresse danach: `https://mhwech-ops.github.io/sprinklerwart/`

## Erste Schritte

1. **Einstellungen** öffnen: Objekt, Sprinklerwart, Telefonnummern (Feuerwehr/Alarmzentrale, Fachfirma, Vorgesetzter), Timer.
2. **Anlagen verwalten**: Anlagen anlegen, je Anlage Bereich, Sollwerte und Schieberliste prüfen – massgebend sind die Werte an der Anlage / im Kontrollbuch.
3. Regelmässig im **Verlauf** eine **JSON-Sicherung** exportieren (Daten liegen nur auf diesem Gerät).

## Funktionen

- **Mehrere Anlagen** (z.B. Sprinkler 1 – Ladenlokal, Sprinkler 2 – Aussenbereich, Sprinkler 3 – Parkhaus):
  jede mit eigenen Sollwerten, Schiebern und eigenem Verlauf. Auswahl auf der Startseite, Verwaltung unter *Anlagen verwalten*.
  Daten aus früheren Versionen werden beim Update automatisch «Sprinkler 1» zugeordnet.
  Pro Anlage einstellbar: **Glykol-System ja/nein** – bei «Nein» entfallen Glykolstand (wöchentlich) und Glykol-Bestätigung (monatlich).

- **Nachtragen:** Beim Erfassen kann Datum/Uhrzeit gewählt werden (Standard: jetzt). Abweichendes Datum wird als «Nachgetragen am …» vermerkt.
- **Kontrollen nachträglich bearbeiten:** Datum/Uhrzeit, Anlage, Name, Messwerte, Prüfpunkte, Bemerkung, Unterschrift. Status wird neu berechnet, jede Änderung wird protokolliert (Detailansicht + PDF).
- Startseite: letzte Kontrolle mit Status, nächste Fälligkeit, Badge «Fällig!» (wöchentlich > 7 Tage, monatlich > 31 Tage)
- Wöchentliche Kontrolle: 5 Schritte, Sofortprüfung der Drücke, NACH > VOR, Glykol-Warnung, Unterschrift
- Monatliche Funktionskontrolle: 13 Schritte A–C, Zeitpunkt-Warnung (Fr ab 12:00 / Wochenende),
  Feuerwehr-Pflicht mit Uhrzeit, 10-Min.-Timer immer sichtbar (orange + Vibration ab 3 Min., rot + Ton ab 1 Min., Alarm bei 0),
  Timer-Neustarts protokolliert, Abschluss nur wenn alle Pflichtpunkte erfüllt («Noch offen: …»).
  Laufende Kontrolle wird zwischengespeichert (übersteht Neuladen). Abbruch wird protokolliert.
- Lager-Check mit Foto, Ort, Bemerkung
- Kontrollbuch-Vorlage «Kontrollen durch den Sprinklerwart» abgedeckt:
  - wöchentlich Pkt. 1–4 inkl. Wasserstand Vorrats-/Zwischenbehälter (pro Anlage ausblendbar)
  - monatlich Pkt. 1, 2, 5, 6, 7 (Lagernutzung/bauliche Gegebenheiten, Lagerhöhen/Abstände)
  - jährliche Kontrolle: Probealarm zur öffentlichen Feuermeldestelle
  - Meldungen (Ausserbetriebsetzung, Inbetriebsetzung, Auslösung) und Abnahme/Kontrollen/Wartung
  - Kontrollbuch-Seite als PDF (Monat, je Anlage eine A4-Seite im Layout der Vorlage)
- Fotos pro Anlage mit nummerierten Komponenten (bei jeder Kontrolle über «Fotos» abrufbar)
- Hilfe «Wenn etwas nicht stimmt» mit Anruf-Buttons, 7 goldene Regeln
- Verlauf mit Filter, Detailansicht, Druckdiagramm mit Sollband
- Export: Kontrollblatt-PDF, Monatsbericht-PDF, CSV (Excel), JSON-Backup + Wiederherstellen

## Technik

Vite · React · TypeScript · Tailwind CSS · Dexie (IndexedDB) · jsPDF · lucide-react · vite-plugin-pwa · Vitest

Kernlogik (getestet): `src/lib/validation.ts` (Sollwerte), `src/lib/monthly.ts` (Pflichtschritte), `src/lib/weekly.ts`, `src/lib/timer.ts`, `src/lib/db.ts` (Anlagen, Migration, Sicherung).
