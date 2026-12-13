# Changelog

Alle nennenswerten Änderungen an VereinO werden in dieser Datei dokumentiert.

Das Format basiert auf [Keep a Changelog](https://keepachangelog.com/de/1.1.0/)
und dieses Projekt folgt [Semantic Versioning](https://semver.org/lang/de/).

## [Unreleased]

## [6.5.1] - 2026-12-13

### Behoben

- Ein Buchungsreiter erscheint erst, wenn du eine Buchungsart auswählst, Daten einträgst oder einen Beleg anhängst. Leere Formulare belegen auch nach „Speichern und neu“ keinen Reiter und lösen beim Beenden keine Rückfrage aus.
- „KI-Buchung“ und „Batch-KI“ dunkeln den Hintergrund beim Öffnen genauso ab wie „Buchung erfassen“.

## [6.5.0] - 2026-12-13

### Hinzugefügt

- In Buchungen Klassik und Plus öffnet ein Klick auf den Seitentitel die Kontenauswahl. Der Titel zeigt „Alle Konten“ oder den Namen des ausgewählten Kontos in seiner Akzentfarbe.
- In Buchungen Plus lassen sich mehrere Buchungen direkt über „Batch zuweisen“ im Filtermenü bearbeiten.
- Buchungsvorschläge aus PDF- und Bildbelegen im KI-Chat öffnen jetzt die bekannte Belegprüfung mit Dokumentvorschau und bearbeitbaren Feldern. Ein Klick auf eine markierte Fundstelle führt zum passenden Feld.

### Geändert

- Im KI-Chat erhalten Fragen direkte Antworten. Berichtstexte und Mitgliedernachrichten sind ausdrücklichen Schreibaufträgen vorbehalten.
- Anhänge erscheinen als Stapel neben der gesendeten Nachricht. Beim Überfahren fächern sie nach links auf und zeigen die Dateinamen. Der Chat folgt neuen Antworten, bis du selbst nach oben scrollst.
- „Neuer Chat“ trägt das KI-Design. Das Maskottchen und überflüssige Trennlinien in der leeren Belegansicht entfallen.
- Aktive Filter haben in Klassik eine eigene Zeile und können umbrechen. In Plus bleibt die Suche bei wenig Platz neben dem Titel.

### Behoben

- Der Sortierpfeil neben „Datum“ bleibt in Buchungen Plus sichtbar. Bei der gemeinsamen Tag-Zuweisung zählt die Rückmeldung nur tatsächlich geänderte Buchungen.
- Die Belegprüfung markiert auch eindeutig zuordenbare Rechnungsdaten in getrennten PDF-Spalten. Die Rahmen lassen mehr Platz zum Text.
- Die KI-Beleganalyse lädt die Stammdatenfunktion direkt beim Start, damit ein zwischenzeitlicher Build den Buchungsvorschlag nicht durch eine fehlende Moduldatei unterbricht.

## [6.4.0] - 2026-12-09

### Hinzugefügt

- Der Excel-Export des Buchungsjournals enthält ein eigenes Blatt „Anfangsbestände“. Im PDF stehen die Anfangsbestände vor der Belegtabelle. Beide zeigen je Konto den Stichtag, den Betrag und die Teilbeträge für Zweckbindungen und Budgets. Die Anfangsbestände erscheinen ab ihrem Stichtag auch in späteren Zeiträumen. Die Buchungssummen werden weiterhin aus den Buchungen berechnet.

### Geändert

- In Buchungen Klassik und Plus stehen die Anfangsbestände als kompakte Kachel bei den Kennzahlen. Ein Klick öffnet die Aufteilung nach Konten und Zuordnungen.

## [6.3.0] - 2026-12-09

### Geändert

- In Buchungen Klassik und Plus zeigen Einnahmen, Ausgaben, Saldo, Gesamtbestand und Sphären beim Überfahren die Beträge je Zahlungskonto, Zweckbindung und freiem Anteil. Der Gesamtbestand berücksichtigt auch zweckgebundene Anfangsbestände.
- Die Infoleiste zeigt Anfangsbestände ab ihrem Stichtag auch in späteren Monaten. Im Einnahmen-Hover fließt der zweckgebundene Teil in den Zeitraum seines Stichtags ein.
- In „Erste Schritte“ führen die nummerierten Schaltflächen direkt zum jeweiligen Schritt. Im Schritt „Konten“ hat jeder Anfangsbestand einen eigenen Rahmen.
- Unter „Einstellungen → Verein → Konten“ steht der Kontotyp in Klammern hinter dem Namen. Unter dem Anfangsbestand sind die zugeordneten Zweckbindungen und Budgets mit ihren Teilbeträgen sichtbar.

## [6.2.1] - 2026-12-09

### Geändert

- Die Zweckbindungsübersicht zeigt zugewiesene, verwendete und verfügbare Mittel. Der zugeordnete Anfangsbestand ist in den zugewiesenen Mitteln enthalten. Seine Höhe ist in den Details nachvollziehbar.
- Im Rechtsklick-Menü der Navigation lassen sich Module durch Ziehen oder mit den Pfeilen neu anordnen. Die Reihenfolge gilt für Seitenleiste und oberes Menü der jeweiligen Organisation.
- In beiden Buchungsansichten fasst eine einklappbare Übersicht die Anfangsbestände der Konten zusammen. Aufgeklappt zeigt sie pro Konto den Stichtag, den Betrag und die zugeordneten Budgets und Zweckbindungen. Teilbeträge lassen sich dort nachträglich zuordnen. Sie fließen in die verfügbaren Mittel ein und werden getrennt von Einnahmen und Ausgaben ausgewiesen.
- Bei der Buchungserfassung gliedern Tausenderpunkte die Beträge schon während der Eingabe. In der klassischen Ansicht behält die Leiste beim Öffnen eines Buchungstabs ihre Höhe.

### Behoben

- In Buchungen Plus aktualisiert sich die Anfangsbestandsübersicht zusammen mit den gefilterten Buchungen. Dadurch bleibt die Liste beim Laden an ihrer Position.

## [6.1.3] - 2026-12-08

### Behoben

- Die Wellen auf „KI“, „KI-Buchung“ und „Batch-KI“ bleiben beim Verlassen mit der Maus an ihrer aktuellen Position stehen. Beim nächsten Überfahren bewegen sie sich von dort aus weiter. Während einer KI-Verarbeitung laufen sie weiter.

## [6.1.2] - 2026-12-08

### Geändert

- Die Schaltflächen „KI“, „KI-Buchung“ und „Batch-KI“ greifen die Akzentfarbe des Themes auf. Ihre Wellen bewegen sich beim Überfahren mit der Maus und während der KI-Verarbeitung. Die Einstellung für reduzierte Bewegung wird berücksichtigt.
- Das Monatsdiagramm im Dashboard öffnet beim neuesten Monat. Hilfslinien in den Reports erleichtern die Zuordnung von Balken und Linien zum jeweiligen Monat.
- Auf der Mitgliederseite entfallen überflüssige Trennlinien und der Streifen unter der letzten Tabellenzeile. Die Vorstandstabelle hat mehr Abstand zur Überschrift.

### Behoben

- Der KI-Chat beantwortet Fragen zu Tags und Kategorien direkt im Gespräch. Einen PDF-Export erstellt er auf ausdrücklichen Wunsch. Doppelte Ausgaben für denselben Export werden zusammengeführt. Ein kompakter Button mit PDF-Symbol öffnet den Speicherort.

## [6.1.1] - 2026-12-07

### Geändert

- Im Dialog „Update verfügbar“ entfällt die Schaltfläche „Nicht mehr anzeigen“.
- Zwei Hände in Herzform kennzeichnen den Bereich „Spenden“ in den Einstellungen.

## [6.1.0] - 2026-12-07

### Hinzugefügt

- Gemeinnützige Vereine können im KI-Chat aus einer Spendenmail oder eigenen Angaben einen Entwurf für eine Geld- oder Sachspendenbescheinigung vorbereiten. Der Assistent fragt fehlende Angaben ab. Der Entwurf lässt sich im Spendenformular prüfen, speichern und als PDF exportieren.

### Geändert

- Das Spendenformular fragt vor dem Verwerfen ungespeicherter Änderungen nach. Die Hilfetexte erklären die Auswahlfelder anhand von Beispielen aus dem Vereinsalltag.
- In schmalen Fenstern lassen sich Formular und Vorschau untereinander durchscrollen.

## [6.0.1] - 2026-11-30

### Hinzugefügt

- Die globale Suche in der Navigation (Strg+K) findet Buchungen über alle Jahre, Mitglieder, offene Rechnungen, Menüpunkte und Einstellungsbereiche. Suchtreffer öffnen direkt den passenden Datensatz. Farb-Theme und Hintergrundbild lassen sich im Suchfeld ändern.

### Geändert

- Im Kontodialog zeigt eine eigene Karte den Anfangsbestand und seinen Stichtag. Über „Anfangsbestand korrigieren“ lässt sich die Auswirkung einer Änderung in einem Dropdown prüfen, bevor das Konto gespeichert wird.
- In Buchungen Plus zeigt der Kalender den aktiven Zeitraum. Ein vollständiger Monat lässt sich mit einem einzigen Filterbadge entfernen.
- Die Buchungsaktionen stehen direkt in der Seitenleiste. Das Belegfenster hat mehr Abstand unter der Kopfzeile und einen Kamerabutton im Stil der übrigen Aktionen.

### Behoben

- Beim Bearbeiten der Buchungsdetails in Buchungen Plus bleiben die Zuordnungszeilen und die Scrollposition stabil. Der untere Rand von „Beleg hinzufügen“ bleibt beim Herunterscrollen sichtbar.

## [6.0.0] - 2026-11-30

### Hinzugefügt

- In der allgemeinen Budgetverwaltung kannst du unter Einstellungen → Jahresabschluss getrennte Arbeitsjahre aktivieren. Das Arbeitsjahr lässt sich direkt in der Navigation wählen; „Alle Jahre anzeigen“ öffnet die gesamte Historie. Die Auswahl wird je Organisation gespeichert.
- Buchungen, Budgets und Auswertungen berücksichtigen das gewählte Arbeitsjahr. Budgetpläne können aus dem Vorjahr als Vorlage übernommen werden; Beträge und Budgetreste werden dabei nicht übertragen.
- Bestände enthalten bei getrennten Arbeitsjahren den hinterlegten Anfangsbestand und nur Kontobewegungen des ausgewählten Jahres. Über „Kontobewegungen früherer Jahre einbeziehen“ im Jahresabschluss lässt sich die bisherige Fortführung einschalten.

### Geändert

- Das Arbeitsjahr-Dropdown öffnet direkt unter dem Widget in der Seitenleiste. Die Optionen verwenden Schalter im App-Design; Erklärungen erscheinen als dezente Hinweise.

### Behoben

- In Buchungen Plus bleibt die Batch-Aktion außerhalb der Seitenleiste als kompakter „+ Batch“-Button vollständig sichtbar und auf gleicher Höhe mit den anderen Buchungsaktionen.
- Das Tutorial in der klassischen Buchungsansicht berücksichtigt die feste Kopfzeile und wird am oberen Rand nicht mehr abgeschnitten.

## [5.8.0] - 2026-11-29

### Hinzugefügt

- Im Einrichtungsassistenten kannst du den KI-Anbieter und den API-Schlüssel einrichten oder diesen Schritt überspringen. Über die Schaltfläche neben „Verwaltung“ in den Einstellungen lässt sich der Assistent später erneut öffnen.
- Das VereinO-Logo neben „Einstellungen“ öffnet Entwicklerkontakt, GitHub-Repository, Website und Changelog. Im Changelog ist die E-Mail-Adresse direkt anklickbar.

### Geändert

- In der Tag-Auswahl erscheint jeder Tag einmal. Verfügbare Tags sind dezent eingefärbt, ausgewählte zeigen ihre volle Farbe. Über das Plus kannst du einen Tag eingeben und beim Tippen passende vorhandene Tags auswählen.
- „Mitglied anlegen“ verwendet die Formulargestaltung der Buchungserfassung. In „Rechnung erfassen“ findest du die Kamera bei der Dateiauswahl.
- KI-Chat und Dashboard laden Vereinsdaten gezielt für die jeweilige Frage. Vereinsregeln stehen von Beginn an zur Verfügung. Der Assistent kann Buchungs-Tags nach ihrer Verwendung auswerten und Kategorien oder Sphären getrennt von Budgets abrufen.

### Behoben

- Wiederholt die KI bereits erledigte Abfragen, erkennt VereinO auch den Wechsel zwischen zwei solchen Abfragen. Bleibt die Modellantwort leer, können abgerufene Stammdaten, offene Beiträge und Finanzsummen direkt angezeigt werden.
- Im Beitragsstatus bleibt die Scrollleiste innerhalb der abgerundeten Dialogecken. Beim Anlegen einer Spendenbescheinigung sind die Infosymbole schon vor dem ersten Mauszeigerkontakt zentriert.

## [5.7.0] - 2026-11-26

### Hinzugefügt

- Mit „Kamera“ kannst du einen Beleg als Anhang fotografieren oder direkt in „Rechnung erfassen“ für die KI-Auswertung aufnehmen. VereinO erkennt die Papierkanten lokal und nimmt den Beleg automatisch auf, wenn er ruhig und scharf im Bild liegt. Vor der Übernahme als JPEG kannst du das Foto prüfen oder wiederholen. Manuelles Auslösen ist ebenfalls möglich.
- Mit „Horizontal spiegeln“ lässt sich spiegelverkehrte Schrift korrigieren. Für besser lesbare Belege kombiniert VereinO passende Bilder einer kurzen Aufnahmeserie. Die Vorschau zeigt das JPEG, das als Anhang oder zur Rechnungserkennung übernommen wird.
- Die Belegkamera fordert bei geeigneten Webcams eine höhere Auflösung und kontinuierlichen Autofokus an. Sie schärft weiche Schriftkanten nach der Aufnahme leicht nach.
- „Rechnung erfassen“ markiert Brutto, Netto und Umsatzsteuer auch anhand lokal erkannter Summenzeilen. Ein Klick auf den markierten Betrag öffnet das zugehörige Feld zur Prüfung.

## [5.6.3] - 2026-11-26

### Geändert

- Unter „Buchungen“ zeigt die Seitenleiste neben „Kontostand“ die Summe aller Zahlkonten, auch wenn nur die ersten drei Konten sichtbar sind. Eine dünne, kontrastreiche Linie trennt die Summe von den Einzelbeträgen.

## [5.6.2] - 2026-11-26

### Geändert

- Im KI-Verlauf kannst du zwischen allen Aufgaben, offenen Buchungsvorschlägen und gebuchten Vorschlägen wechseln. Die Einträge sind nach Datum gruppiert und auch in schmalen Fenstern erreichbar.
- In der ausgeklappten Seitenleiste steht „Buchung erstellen“ über den beiden Aktionen „KI-Buchung“ und „Batch-KI“. Eingeklappt sind die drei Aktionen über Symbole erreichbar.
- In den Einstellungen der Buchungstabelle kannst du Spalten in derselben Liste ein- und ausblenden oder verschieben. Die Vorschau zeigt die gewählte Anordnung mit zwei Beispielbuchungen.

## [5.6.1] - 2026-11-23

### Geändert

- Unter Einstellungen → Darstellung → Navigation lässt sich die schwebende Befehlshilfe einschalten. Die Schaltfläche „Alt · Befehle“ und die Übersicht der globalen Tastaturbefehle sind standardmäßig ausgeblendet. Tastenkürzel wie Alt+N funktionieren weiterhin.

## [5.6.0] - 2026-11-22

### Behoben

- Stornos gleichen das ursprüngliche Zahlungskonto aus. Bei Transfers werden Quell- und Zielkonto getauscht, bei internen Umbuchungen die Vorzeichen der Zuordnungen umgekehrt. Beim Öffnen korrigiert VereinO eindeutig zuordenbare historische Stornos.
- Bestätigte KI-Beitragszahlungen speichern Beleg und Beitragszuordnung gemeinsam. Eine wiederholte Freigabe erzeugt keinen zweiten Beleg. Eigenständige Teilzahlungen in gleicher Höhe bleiben möglich.
- Änderungen an Buchungen übernehmen Belegdaten, Tags und Aufteilungen gemeinsam. Ungültige Zuordnungen lassen die gesamte Buchung im vorherigen Zustand. Auch Sammeländerungen berücksichtigen vorhandene Teilbeträge.
- Journal, Tages- und Monatsauswertung sowie PDF-Berichte berücksichtigen die gewählten Filter und geteilte Zuordnungen konsistent. Beim Budgetverbrauch zählt der zugeordnete Anteil. Beim Bearbeiten einer Bruttobuchung bleibt der Umsatzsteuersatz erhalten.
- Der KI-Chat verwendet nach dem Schließen eines ungespeicherten Anbieterentwurfs weiter die gespeicherte Konfiguration. Mittwald berücksichtigt bei längeren PDFs auch die späteren Seiten innerhalb des Scanlimits.

### Geändert

- Das Journal lädt Budget- und Zweckbindungszuordnungen für eine ganze Seite gemeinsam. Die mobile Einreichung speichert Belege und Anhänge zusammen in IndexedDB und übernimmt vorhandene lokale Einreichungen.

### Sicherheit

- VereinO speichert KI-Zugangsschlüssel mit dem sicheren Schlüsselspeicher des Betriebssystems. Ist dieser nicht verfügbar, gilt der Schlüssel nur für die laufende Sitzung. Vorhandene Klartextwerte werden beim Öffnen des Vereins migriert. Bereits weitergegebene Sicherungen können den alten Schlüssel enthalten.

## [5.5.0] - 2026-11-18

### Hinzugefügt

- Claude (Anthropic) steht für Beleganalyse, Texte und den KI-Agenten zur Auswahl. Das automatische Profil nutzt Sonnet 5.5 für Belege und Haiku 5.5 für Texte. Für anspruchsvolle Aufgaben lässt sich Opus 5.5 wählen.
- Die KI-Einstellungen zeigen das Modell für jede Aufgabe an. Der Verbindungstest gleicht die Auswahl bei OpenAI, Claude und Mittwald mit den für den jeweiligen API-Schlüssel verfügbaren Modellen ab. VereinO speichert Schlüssel und Modellauswahl je Anbieter.

### Geändert

- Bei OpenAI verwendet das automatische Profil GPT‑6.1 Terra für Belege und GPT‑6 Luna für Texte und den KI-Agenten. Luna steht auch für schnelle Belegstapel zur Verfügung. Das Qualitätsprofil verwendet GPT‑6.2 Sol.
- Bei Mittwald übernimmt Qwen 3.6 weiterhin die Standardzuordnung. Für schwierige Belege und gründliche Agentenaufgaben verwendet das Qualitätsprofil Qwen 3.8. Bei digitalen PDFs berücksichtigt VereinO neben der Texterkennung durch GLM-OCR auch den eingebetteten PDF-Text, damit Betragszeilen zuverlässiger erfasst werden.

## [5.4.0] - 2026-11-18

### Hinzugefügt

- Zahlungskonten haben einen optionalen Anfangsbestand mit Stichtag. Eine bereits als Buchung erfasste Eröffnung lässt sich beim Bearbeiten des Kontos übernehmen. Bestehende Datenbanken starten ohne hinterlegten Anfangsbestand bei 0 €.
- Der Setup-Guide fragt nach den genutzten Konten. Bar und Bank stehen zur Auswahl, eigene Konten lassen sich mit Anfangsbestand und Stichtag ergänzen.
- Die Finanzübersicht im Report zeigt den aktuellen Gesamtbestand und die einzelnen Kontostände über den Einnahmen, Ausgaben und dem Saldo des gewählten Zeitraums. Im Dashboard lässt sich der Anfangsbestand am Bestandsverlauf nachvollziehen.
- In den klassischen Buchungen öffnet ein Rechtsklick auf den Tabellenkopf die Spaltenauswahl. Mehrere Spalten lassen sich direkt ein- oder ausblenden. Die Spalte „Art“ lässt sich auch über mehrere Ergebnisseiten hinweg sortieren.
- Buchungen Plus bietet im Filter eine Jahresauswahl. Beide Buchungsansichten zeigen den Saldo der Buchungen im gewählten Zeitraum und den Kontostand einschließlich Anfangsbestand.

### Geändert

- Neue manuelle Buchungen starten mit leerer Kontowahl, auch nach „Speichern & neu“. Bei Umbuchungen werden Quell- und Zielkonto ausdrücklich gewählt. Entwürfe behalten ihre Auswahl.

## [5.3.1] - 2026-11-18

### Hinzugefügt

- Ein Rechtsklick auf eine Mitgliedergruppe öffnet in der Mitgliederansicht und in der Seitenleiste ein kompaktes Menü zum Umbenennen oder Löschen. Das Löschen erfordert eine Bestätigung und erhält alle Mitglieder.

## [5.3.0] - 2026-11-18

### Hinzugefügt

- Die Seitenleiste zeigt unter Mitglieder die Gruppen mit Mitgliederzahl. Ein Klick öffnet die gefilterte Mitgliederliste.
- Gemeinsame Schriftgrößen für Überschriften, Tabellen und Hinweise vereinheitlichen die Darstellung in allen Modulen.
- Bei eingerichteter KI lässt sich im Einladungsdialog neben „Nachricht“ aus Stichpunkten ein bearbeitbarer E-Mail-Text formulieren.
- Mitglieder lassen sich über mehrere Seiten auswählen, per BCC einladen und einer oder mehreren Gruppen zuordnen. Ein Klick auf ein Gruppenbadge unter dem Vorstand zeigt die zugehörigen Mitglieder. Erneutes Anklicken hebt den Gruppenfilter auf. Änderungen der Gruppenzugehörigkeit erscheinen im Mitgliederverlauf.
- Mitglieder: Historien-Icon beim Bearbeiten öffnet einen Änderungsverlauf mit Zeitpunkt sowie alten und neuen Feldwerten. Neue und gespeicherte Änderungen werden ab jetzt protokolliert, auch bei Importen.
- Das Modul Mitglieder steht auch in der allgemeinen Budgetverwaltung zur Verfügung und lässt sich unter Darstellung ausblenden.

- Neue Darstellungsgröße „Kompakt“ als Voreinstellung: kleinere Schrift und engere vertikale Abstände in Ansichten, Tabellen und Dialogen. Unter Einstellungen → Darstellung stellt „Standard“ die bisherigen Größen wieder her; die Auswahl gilt geräteweit auch für zusätzliche Fenster.
- Bei einem verfügbaren Update wird die Versionsnummer in der Seitenleiste hervorgehoben. Im Changelog öffnet „Update verfügbar“ neben dem Schließen-Button den Update-Dialog.

## [5.2.2] - 2026-11-17

### Behoben

- Modal-Header schließen im Changelog und weiteren älteren Dialogen bündig mit dem Rahmen ab, auch beim Scrollen und in schmalen Fenstern. Die Innenabstände der Inhalte bleiben erhalten.

## [5.2.1] - 2026-11-17

### Behoben

- Anhangsvorschauen funktionieren auch nach dem Wiederöffnen geparkter Entwürfe und beim Wechsel zwischen Buchungsreitern.
- Bei schmalen, hohen Fenstern nutzt die Belegvorschau den freien Platz oberhalb des Buchungsformulars, wenn seitlich kein ausreichend großer Bereich verfügbar ist.

## [5.2.0] - 2026-11-17

### Hinzugefügt

- Optionale Buchungsaktionen über den Einstellungen in der Seitenleiste: Buchung erstellen, KI-Buchung und Batch-KI bleiben ein- und ausgeklappt erreichbar. Die Flyouts öffnen neben der Seitenleiste.
- Bild- und PDF-Anhänge erscheinen bei ausreichend Platz als große, rahmenlose Lightbox neben dem Buchungsformular. Ein Klick auf den Dateinamen wechselt die Vorschau oder öffnet sie erneut; eine weiche, wellenförmige Entfaltung führt vom Anhang zur Vorschau. A4-PDFs passen in die verfügbare Fensterhöhe.

### Geändert

- Die Seitenleiste klappt ihre Unterbereiche weich auf und zu. Tabler-Icons, eine kleine KI-Markierung und einzeln gerundete Hover-Flächen vereinheitlichen die Buchungsaktionen. Reduzierte Bewegung wird berücksichtigt.

### Behoben

- Rechtsklick auf „Buchungen“ öffnet wieder die Auswahl zwischen Klassisch und Plus. Die seitenspezifischen Aktionen für Buchungen und Bankimport haben Vorrang vor der Modulauswahl, sowohl im Seitenmenü als auch im oberen Menü.
- Die klassische Buchungstabelle nutzt die volle Breite ihres Rahmens. Seitensteuerung und Tabellenwerkzeuge behalten ihren Innenabstand.
- Die Lightbox bleibt beim Wechsel der Anhänge ruhig: kein vorzeitiges Aufblitzen von Bildern, PDFs oder Ladehinweisen; Dateiauswahl und Schließen-Button bleiben sichtbar an derselben Position. Ein erneuter Klick auf den bereits sichtbaren Anhang startet keine weitere Animation.
- Die Hover-Rahmen der Anhangsaktionen im klassischen Buchungsmodal werden nicht mehr abgeschnitten.

## [5.1.0] - 2026-11-17

### Hinzugefügt

- Der Mitgliederimport ist mit der lokalen Datenbank verbunden: Dateivorschau, Feldzuordnung und Übernahme unterstützen die Pflege bestehender und neuer Mitglieder.
- Dezente Animationen begleiten den KI-Schalter im Bankimport, den Wechsel zwischen Ansicht und Bearbeitung der Buchungsdetails sowie die erfolgreiche Speicherung. Die Systemeinstellung zur Reduzierung von Bewegung wird berücksichtigt.

### Geändert

- Berichte und Diagramme laden und verarbeiten gemeinsame Monatsdaten nur einmal. PDF-Exporte und KI-Kontextaufbereitung verwenden gemeinsame Abläufe.
- Wiederholte Datenbankabfragen, Berechnungen und Typdefinitionen wurden zusammengeführt; ungenutzte Komponenten und Codepfade entfernt. Die automatischen Prüfungen wurden erweitert.

### Behoben

- Fehlendes Buchungsdatum und fehlende Kategorie werden direkt am Feld rot markiert. Beim Speicherversuch erscheint ein verständlicher Hinweis als Toast, ohne das Formular durch Zusatztext zu verschieben. Auch Strg+S berücksichtigt die Formularprüfung.
- Das Kalender-Icon sitzt mittig im Datumsfeld; das Plus bei den Tags verwendet ein zentriertes Symbol.
- Rechnungsfilter werden vor der Seiteneinteilung angewendet, sodass Treffer und Gesamtzahl zusammenpassen.
- Der Mitgliederimport berücksichtigt bereits angelegte zukünftige Beitragseinträge bei der Beitragsfortschreibung.
- Fehler beim lokalen Speichern von Belegeinreichungen werden sichtbar, ohne den ausgefüllten Formularzustand zu verlieren. JPEG-Anhänge behalten den passenden Dateityp.
- Mobile Dialogkopfzeilen und die Größenanpassung von Berichtsdiagrammen wurden korrigiert.

## [5.0.1] - 2026-11-16

### Behoben

- Die Bankimport-Tabelle nutzt bei schmalerem Inhaltsbereich kompaktere Spalten. Bei 1920 × 1200 Pixeln mit 150 Prozent Windows-Skalierung passt sie auch neben die ausgeklappte Seitenleiste ohne unnötigen horizontalen Scrollbalken.
- In der Sammelprüfung der KI-Vorschläge erscheint bei blockierten Vorschlägen nur der maßgebliche Prüfgrund, ohne zusätzliche doppelte Kurzfassung. Der Prüftext verwendet eine neutrale Textfarbe statt Gelb.

## [5.0.0] - 2026-11-16

### Hinzugefügt

- Ein Klick auf die Prozentanzeige in der PDF-Belegvorschau öffnet eine kompakte Zoomsteuerung mit Minus, Plus, Schieberegler und Zurücksetzen. Die Vergrößerung lässt sich zwischen 25 und 400 Prozent einstellen.
- Per Rechtsklick auf das Seiten- oder Topmenü lassen sich die sichtbaren Module direkt auswählen. Die Auswahl gilt für beide Menüvarianten und wird pro Organisation gespeichert; erforderliche Bereiche bleiben erreichbar.

### Behoben

- Die Zoomsteuerung erscheint über dem Belegfenster. Escape schließt zunächst die Steuerung und gibt den Fokus an die Prozentanzeige zurück.
- Vergrößerte PDF-Seiten bleiben bis zum linken Rand scrollbar und werden nicht durch die Vorschau zusammengeschoben.
- Die Modulauswahl bleibt am Fensterrand sichtbar und öffnet beim Rechtsklick kein zweites Kontextmenü.

## [4.17.0] - 2026-11-15

### Hinzugefügt

- Der KI-Import liest Excel- und CSV-Dateien ein und schlägt auf Wunsch Tags, Budgets und weitere Zuordnungen vor. Buchungen, mögliche Beziehungen und neue Stammdaten werden vor der gemeinsamen Übernahme geprüft und freigegeben.
- Importaufträge lassen sich speichern, später fortsetzen und per Rechtsklick entfernen. Drag & Drop und optionale Hinweise an die KI erleichtern die Dateiauswahl und Analyse.
- Excel-Importvorlagen unterstützen eigene Tabellenblätter für Konten, Tags, Kategorien, Budgets und Zweckbindungen. Neue Stammdaten und Verweise aus Buchungen werden vor der Übernahme geprüft.
- Eine Excel-Testdatei mit normalen Buchungen, Beziehungen und gezielten Prüffällen steht beim Release zum Download bereit.

### Geändert

- Die Importprüfung verwendet Statuskennzahlen als Filter, die gemeinsame Buchungssuche und einen überlagerten Detailbereich. Datumsfelder bieten den Kalender im App-Design; kleine Symbole kennzeichnen KI-Vorschläge und manuelle Änderungen.
- Abweichende Buchungs- und Budgetjahre können bewusst bestätigt werden, sofern keine verbindliche Budgetzeitraum-Sperre vorliegt.
- Zahlungskonten zeigen die Zahl zugeordneter Buchungen einschließlich Umbuchungen. Beim Versuch, ein verwendetes Konto zu löschen, erklärt ein Hinweis die Sperre und verweist auf das Archivieren.

### Behoben

- Geänderte Importzuordnungen werden erneut geprüft, sodass erledigte Korrekturhinweise verschwinden. Bestätigungen zu Budgetjahren werden nach relevanten Änderungen erneut erforderlich.
- Versehentliches Schließen des KI-Imports wird abgefangen. Ein Klick außerhalb der Buchungsdetails schließt zunächst den Detailbereich und erhält die Änderungen im Entwurf.
- Import- und Organisationsdialoge haben bündige, kompaktere Kopfzeilen. Fehlerhafte Umlaute im KI-Import sind korrigiert.
- Die klassische Buchungsansicht hat auch unten Abstand zum Fensterrand.

## [4.16.1] - 2026-11-14

### Geändert

- Die Abschnitte der Exportoptionen einschließlich Vorschau sind standardmäßig aufgeklappt und lassen sich weiterhin einzeln einklappen.

### Behoben

- Die Exportauswahl bleibt beim Scrollen bündig unter der Titelzeile. Durch die obere und seitlichen Lücken scheint kein Inhalt mehr durch.
- Die Exportbuttons bleiben auch am Ende des Scrollbereichs an derselben Position und springen nicht mehr nach oben.

## [4.16.0] - 2026-11-14

### Hinzugefügt

- Kontextuelle Einstiegshinweise erklären Buchungsansichten, Spalten, Plus-Filter, den Erfassungsworkflow und Bankimporte. Sie erscheinen einzeln, warten bei offenen Dialogen und lassen sich auf später verschieben oder dauerhaft ausblenden. Bestehende Organisationen erhalten beim Update keine automatische Einführung.
- Ein Rechtsklick auf „Buchungen“ oder „Bankimport“ in der Navigation öffnet „Hilfe zu dieser Seite“. Bei Buchungen lässt sich dort auch direkt zwischen Klassisch und Plus wechseln. Das Menü ist ebenfalls über Umschalt+F10 erreichbar.

### Geändert

- Einstellungsseiten verwenden gemeinsame Überschriften, Abschnitte und Abstände. Ihre Breite orientiert sich am Inhalt; umfangreiche Tabellen erhalten mehr Platz.
- Stammdaten- und weitere Dialoge sind kompakter gestaltet: klare Feldbeschriftungen, Bibliotheks-Icons, einheitliche Farbauswahl und übersichtliche Aktionsbereiche. Kleine Fenster sowie helle und dunkle Themes werden berücksichtigt.
- Kategorie-Symbole verwenden monochromatische Icons aus der quelloffenen Tabler-Bibliothek. Bisherige Emoji-Zuordnungen werden weiterhin erkannt.
- „Erste Schritte“ führt in vier Schritten durch Organisation, Buchungsansicht, Datensicherung und Abschluss. Optionale Starter-Tags werden bewusst ausgewählt; bestehende Workflow- und Tabelleneinstellungen bleiben erhalten.
- Die Farbschema-Auswahl zeigt beide Buchungsminiaturen sofort im gewählten Theme. Setup-Eingaben einschließlich Sicherungsordner werden erst beim Abschluss übernommen.

### Behoben

- Zahlungskonto-Zeilen zeigen keinen störenden Hover-Hintergrund mehr. Einstellungsschaltflächen geben auch mit unterschiedlichen Themes sichtbares Hover-Feedback.
- Eigene und zufällig gewählte Farben bleiben in der Farbauswahl erkennbar. Verschachtelte Farbdialoge behandeln Tastaturkürzel und Fokusrückgabe getrennt vom übergeordneten Formular.
- Ein fehlgeschlagenes Setup kann erneut gespeichert werden, ohne Starter-Tags doppelt anzulegen. Abbrechen verändert den zuvor gewählten Sicherungsordner nicht.
- Tutorial-Karten halten Abstand zum erklärten Bedienelement und wechseln bei Platzmangel die Seite. Ihre Position passt sich beim Scrollen und bei Größenänderungen an.

## [4.15.2] - 2026-11-14

### Geändert

- Der Windows-Installer führt mit VereinO-Branding durch Begrüßung, MIT-Lizenz, Installationsart und Zielordner. Automatische Updates verwenden weiterhin den bestehenden Update-Ablauf.
- GitHub und README kennzeichnen VereinO als Open Source unter der MIT-Lizenz. Der vollständige Lizenztext liegt im Repository und wird mit der Anwendung ausgeliefert.
- Installer-Grafiken und Plattform-Icons verwenden einheitlich das offizielle blaue VereinO-Logo.
- Der Windows-Installer und Deinstallationsassistent folgen dem hellen oder dunklen Windows-App-Modus und berücksichtigen Kontrastdesigns.
- Der MIT-Copyright-Hinweis verwendet „Nikolas Haefner“, damit der Lizenzdialog den Namen ohne Kodierungsfehler darstellt.

## [4.15.1] - 2026-11-13

### Hinzugefügt

- Im Agent-Kontext lässt sich pro Organisation festlegen, ob die KI Tags, Budgets, Zweckbindungen, Lieferanten und Kunden selbstständig anlegen darf. Tags, Lieferanten und Kunden sind standardmäßig aktiviert; Budgets und Zweckbindungen bleiben zunächst deaktiviert. Bestehende Einträge werden bevorzugt und gespeicherte Einstellungen bleiben erhalten.
- Belegfotos können in der leeren Rechnungserfassung mit Strg+V eingefügt werden, einschließlich nativer Windows-Bilder aus der Zwischenablage, etwa von Smartphone-Link.
- In Buchungen Plus zeigt ein Klick auf den Storno-Status Original und Gegenbuchung gemeinsam über alle Zeiträume hinweg. Der Filter „Original + Storno“ lässt sich entfernen; die Summen beziehen sich auf das angezeigte Paar.

### Geändert

- Stornobuchungen und stornierte Originalbuchungen werden in Buchungen Plus farblich unterschieden und zeigen die zugehörige Belegnummer in Liste und Details.
- Storno- und Tag-Löschdialoge verwenden das gemeinsame Modaldesign. Der Tag-Löschdialog nennt die verknüpften Buchungen und erklärt, dass nur der Tag und seine Zuordnungen entfernt werden.
- Erneute KI-Prüfungen beim Bankimport berücksichtigen aktuelle Stammdaten und ausdrücklich auch passende, bislang unbenutzte Tags. Freigegebene neue Stammdaten stehen in Buchungsentwürfen und Zuordnungen zur Verfügung.

### Behoben

- Schmale Kategorie- und Zahlwegspalten im klassischen Journal zeigen keine abgeschnittenen Auslassungspunkte mehr neben den Badges.
- Zufällig gewählte Farben für Budgets und Zweckbindungen sind direkt in der Farbauswahl sichtbar.
- Lange Beschreibungen im Storno-Tooltip umbrechen korrekt, ohne die Feldbezeichnung auf einzelne Buchstaben zusammenzudrücken.
- Die Storno-Bestätigung hält den Tastaturfokus im Dialog und gibt ihn beim Schließen an die auslösende Schaltfläche zurück.

## [4.14.0] - 2026-11-12

### Geändert

- Zahlkonten im Bankimport erscheinen als direkt auswählbare Karten. Ein einzelnes aktives Bankkonto wird automatisch vorausgewählt.
- Der Importdialog hebt die Dateiauswahl und das Startdatum für den nächsten Kontoauszug hervor. Die KI-Option steht als Schalter bei den Importaktionen in der Fußzeile.
- Die Kontoübersicht im Bankimport trennt Kontostatus, letzten Import und neuesten Umsatz. Das Umsatzdatum kennzeichnet einen veralteten Importstand rot und einen aktuellen grün; zusätzliche Hinweise stehen am Info-Symbol.
- Seitensuchen werden bei schmalen Fenstern zu einem Suchsymbol mit aufklappbarem Suchfeld. Suchtext und Tastaturbedienung bleiben beim Größenwechsel erhalten; Filter stehen separat daneben.

### Behoben

- Die Kopfzeile der Dauerbuchungen passt sich der verfügbaren Breite an, sodass Suche, Filter und Aktionen auf schmalen Bildschirmen nicht mehr überlaufen.

## [4.13.2] - 2026-11-12

### Geändert

- Schmale Fenster nutzen mehr Inhaltsbreite. Die obere Fensterleiste schließt mit den Fensterbuttons ab und ist zwölf Pixel niedriger.
- Die Bankimport-Tabelle richtet ihre Höhe nach den Einträgen. Die KI-Sammelprüfung zeigt Buchungsdaten, Auswahl und Übernahmeaktionen übersichtlicher.
- Speicherorte werden klar gegliedert angezeigt und lassen sich direkt im Explorer öffnen. Fehler bei Sicherungen und Speicherortwechseln erscheinen als Toast.
- „Ordner wählen“ kopiert Datenbank, Anhänge und lokale Sicherungen in einen leeren Zielordner und ordnet ihn dauerhaft ausschließlich der aktuellen Organisation zu. Die bisherige Kopie bleibt erhalten.

### Behoben

- Sicherungen auf langsamen oder nicht erreichbaren Netzlaufwerken laufen in einem getrennten Prozess mit Zeitlimit und Fortschrittsanzeige. Bei fehlgeschlagener Übertragung bleiben eine vollständige lokale Sicherung und ein Protokoll erhalten.
- KI-Muster, Regel-Einstellungen und Nutzungszähler werden pro Organisation gespeichert. Bisherige gemeinsame Muster bleiben erhalten, werden wegen ihrer unklaren Zuordnung aber nicht mehr verwendet; jede Organisation lernt neu.
- Speicherortwechsel schützen andere Organisationen und vorhandene Datenbanken vor Überschreiben. Bei Kopier- oder Konfigurationsfehlern bleibt der ursprüngliche Speicherort aktiv.
- Nicht gemeinnützige Organisationen zeigen „Mitglieder“ auch in den Reiterleisten-Optionen nicht mehr an.

### Entfernt

- Der globale Standard-Datenbank-Vergleich und seine Wechselaktionen wurden entfernt, da sie nicht zur getrennten Speicherung mehrerer Organisationen passen.

## [4.13.1] - 2026-11-11

### Geändert

- Neue KI-Buchungsvorschläge zeigen Bankbeleg und Entwurf übersichtlich nebeneinander. Buchungsart, Sphäre beziehungsweise Kategorie, Budgets, Zweckbindungen und Tags werden getrennt dargestellt; die Begründung und der nächste Schritt ins Buchungsformular sind klar hervorgehoben.
- Auch bei manuell aus einem Bankimport erfassten Buchungen stehen die importierten Originaldaten zum Vergleichen neben dem Formular. Auf schmalen Fenstern erscheint die Quellenansicht innerhalb des Formulars.
- Die Reiterauswahl für Buchungsentwürfe zeigt jeden Buchungstext nur einmal und begrenzt Einträge auf zwei Zeilen. Vollständige Texte bleiben als Tooltip verfügbar.
- Bankbelegdetails lassen sich durch Klick auf die Tabellenzeile öffnen und schließen. Die einzelnen Aktionsbuttons bleiben unabhängig bedienbar.

### Behoben

- Auswahllisten in Buchungsdialogen lassen sich wieder mit dem Mausrad scrollen, während Formular und Hintergrund geschützt bleiben.
- Die Vorschau verwendet die tatsächlichen Sphären- beziehungsweise Kategorienamen der Organisation und zeigt bei einem abweichenden vorgeschlagenen Zahlkonto nicht mehr den Namen des ursprünglichen Kontos an.

## [4.13.0] - 2026-11-11

### Hinzugefügt

- Beitragszahlungen werden einem Mitglied zugeordnet und automatisch auf offene und zukünftige Beitragsperioden verteilt. Vorauszahlungen, Teilzahlungen und unverrechnetes Guthaben werden berücksichtigt; die Zahlungshistorie zeigt die Verteilung und erlaubt das Lösen einer Zuordnung.
- Die KI im Bankimport erkennt Mitgliedsbeiträge und schlägt die Mitgliedszuordnung zusätzlich zur Buchung vor. Spenden, Erstattungen und Ausgaben bleiben davon getrennt.
- Budgets und Zweckbindungen lassen sich per Stern in der Seitenleiste anheften. Dort erscheinen auch Werte ohne Plan und überfällige Mitgliedsbeiträge; aufklappbare Bereiche merken sich ihren Zustand.

### Geändert

- Der Beitragsstatus zeigt vorausbezahlte Beträge, sechs Intervalle im Zeitstrahl und eine kompakte Buchungssuche zur Zahlungszuordnung.
- Die KI-Sammelprüfung trennt neue Buchungen und anschließende Beitragszuordnungen durch unterschiedliche Kacheln und verständliche Kontohinweise.
- Kostenerstattungen, E-Mail-Einladungen und zahlreiche Dialoge verwenden einheitliche Formularfelder sowie durchgängige Kopf- und Fußbereiche, auch in dunklen Themes. Das Öffnen des Mail-Programms wird als Toast bestätigt.

### Behoben

- Unpassende Buchungstreffer mit null Punkten werden nicht mehr an die KI weitergegeben. Unterschiedliche Bankreferenzen verhindern falsche Dublettenwarnungen allein aufgrund gleicher Beträge und Daten.
- Mitgliedsbeiträge können von einem anderen Absenderkonto und auf einem anderen Vereinskonto eingehen. Direkte Verknüpfungen zu bestehenden Buchungen auf einem anderen Vereinskonto werden mit einem konkreten Kontokonflikt zur Prüfung zurückgegeben.
- Vorausbezahlte Perioden, historische Beitragsintervalle und Teilzahlungen werden bei der Beitragsdarstellung und KI-Zuordnung berücksichtigt. Der Vorschläge-Button behält beim Öffnen seinen Text und seine Größe.

## [4.12.2] - 2026-11-09

### Geändert

- Die Bankimport-Kopfleiste orientiert sich an Verbindlichkeiten: Suche, Filter, Importhistorie und Aktionen stehen gemeinsam oben. Zahlkonto und Zeitraum liegen im Filtermenü; Statuskacheln nutzen die volle Breite.
- Buchungsentwürfe in der KI-Sammelprüfung verwenden kompakte Formularfelder sowie aufklappbare Module für Tags, Budgets, Zweckbindungen und Kommentare. Tags lassen sich als farbige Chips auswählen; Zuordnungsbeträge können auf mehrere Budgets verteilt werden.
- Die KI-Begründung erscheint als hervorgehobene Karte neben dem Entwurf und bleibt auf breiten Fenstern beim Scrollen sichtbar. Ein grüner Haken mit Tooltip kennzeichnet übernahmefähige Vorschläge.

### Entfernt

- Der zusätzliche Hinweis „Gesamter Verlauf“ neben dem Filter und der Zurücksetzen-Button im Buchungsfilter von Buchungen Plus entfallen. Aktive Filter lassen sich weiterhin über ihre Badges entfernen.

## [4.12.1] - 2026-11-09

### Geändert

- Die KI-Prüfung berücksichtigt typische Bankabschlussgebühren auch ohne Gegenpartei sowie unterschiedliche Abrechnungsmonate und wechselnde Gebührenbeträge.
- Unvollständige KI-Vorschläge werden einmal gezielt nachgeprüft. Verknüpfungen benötigen eine gültige Buchungs-ID aus den angebotenen Treffern; weiterhin ungültige Vorschläge bleiben zur manuellen Prüfung offen.

### Behoben

- KI-Buchungsentwürfe übernehmen verbindlich die Richtung des Bankimports: Eingänge bleiben Einnahmen, Ausgänge bleiben Ausgaben. Das gilt auch beim Öffnen älterer KI-Vorschläge.
- Der Verlauf während der KI-Prüfung erstreckt sich über die gesamte Bankbelegzeile statt über jede Tabellenzelle einzeln.

## [4.12.0] - 2026-11-08

### Hinzugefügt

- KI-Vorschläge für Bankimporte lassen sich gesammelt prüfen, bearbeiten und ausgewählt übernehmen. Erneute Prüfungen bereits analysierter Belege werden bestätigt; laufende Prüfungen zeigen ihren Fortschritt und verhindern parallele Starts.
- Die ausklappbare Seitenleiste zeigt Zahlungskonten mit Beständen, aktuelle Budgets und Zweckbindungen mit Restbeträgen, Zeiträumen und verbindlichen Sperren sowie den letzten Bankimport je Konto mit Fälligkeitsstatus.
- Die Versionsnummer in der Seitenleiste öffnet den Changelog.

### Geändert

- KI-Kommentare in Buchungsentwürfen sind standardmäßig aktiviert und können in den KI-Einstellungen ausgeschaltet werden. KI-Regeln steuern ihren Inhalt; technische Begründungen bleiben getrennt.
- Fragevorschläge und Rückfragen zu KI-Reports füllen zunächst das Eingabefeld. Frage und Zeitraum können vor dem Absenden angepasst werden. Die Eingabe steht unter dem Gesprächsverlauf; das KI-Icon zeigt laufende Anfragen an.
- Die Seitenleiste öffnet sich sanft, zeigt den Scrollbalken nur beim Darüberfahren und hält Einstellungen sowie Versionsinfo erreichbar. „Neuer Chat“ erscheint ohne zusätzliche Zeile neben der Überschrift.

### Behoben

- Optionale Budgets und Zweckbindungen werden nicht mit erforderlichen Kategorien verwechselt. KI-Vorgaben berücksichtigen die Organisationsform und verwenden bei allgemeinen Organisationen keine gemeinnützigen Sphären.
- Zweckbindungen sind auch in allgemeinen Organisationen als Modul sichtbar; Budgets benötigen dort keine Kategorie.
- Budget- und Zweckbindungs-Auswahllisten erscheinen korrekt über den Buchungsdetails. Änderungen an Zeitraum-Sperren und Stammdaten aktualisieren die Seitenleiste unmittelbar.

## [4.11.0] - 2026-11-07

### Hinzugefügt

- KI-Antworten zeigen Kennzahlen und interaktive Finanzdiagramme mit direkten Links zu den zugrunde liegenden Buchungen. Rückfragen behalten den Auswertungszeitraum bei.
- Erkannte Rechnungsfelder lassen sich ihren markierten Fundstellen im Bild oder PDF zuordnen.
- Buchungsentwürfe aus KI-Bankimporten zeigen die Originaldaten zum Vergleichen und heben passende Quellfelder hervor.

### Geändert

- Dashboard und KI-Chat verwenden denselben Agenten und Werkzeugkatalog für freie Fragen, Auswertungen und prüfbare Vorschläge. Aktive KI-Regeln werden auch an die grafische Auswertung weitergegeben.
- Modale verwenden gemeinsame, kompakte Kopfleisten und einheitliche Schließen-Schaltflächen. Die Kopfleiste bleibt beim Scrollen erreichbar.
- Geschäftspartner und zugehörige IBAN werden aus den Quelldaten in die zentrale Partneranlage übernommen.

### Behoben

- KI-Buchungsentwürfe können die erforderliche Kategorie und den ursprünglichen Bankbeleg korrekt übernehmen; fehlende Kategorie-Argumente werden nicht als fehlerhafte Vereinseinstellungen ausgegeben.
- Unvollständige Agent-Antworten nach Werkzeugaufrufen werden abschließend ausgewertet. Interne Denkblöcke werden ausgeblendet und identische Berichtszusammenfassungen nicht doppelt angezeigt.
- Der zusätzliche leere Scrollbereich im Dashboard wurde entfernt. Das Eingabefeld für KI-Hinweise verwendet normale Schriftstärke.

## [4.10.0] - 2026-11-04

### Hinzugefügt

- Die Rechnungserfassung zeigt Einnahme/Ausgabe und das eigene Zahlungskonto direkt an. Ohne Kontowahl ist keine Übernahme möglich; manuelle Kontowahlen bleiben bei erneutem KI-Auslesen erhalten.
- Rechnungsdateien lassen sich direkt in der Vorschau umbenennen. Die Dateiendung bleibt erhalten.
- Farbpaletten für Tags, Kategorien, Budgets, Zweckbindungen und Zahlungskonten bieten eine Zufallsfarbe per Shuffle-Button.

### Geändert

- KI-Prüfhinweise stehen als verständliche Liste in einem scrollbaren Info-Fenster, getrennt von Status und Laufzeit.
- Die Rechnungsnummer wird bei der Übernahme in Klammern an die Beschreibung angehängt, statt automatisch in den Kommentar geschrieben zu werden.
- KI-Vorgaben verwenden aktive Zahlungskonten und bei allgemeinen Organisationen Kategorien statt Vereinssphären.

### Behoben

- Widersprüche zwischen Netto, Umsatzsteuer und Brutto werden geprüft und direkt an den Betragsfeldern rot markiert.
- Unbekannte oder inaktive Stammdatenzuordnungen werden verworfen. Ein von der KI vorgeschlagenes Zahlungskonto braucht Belegevidenz oder eine ausdrückliche Nutzervorgabe.
- Rechnungssteller und Empfänger werden anhand der eigenen Organisation unterschieden; unklare normale Rechnungen werden mit Warnung als Ausgabe vorbelegt. Gutschriften behalten ihre Beträge und werden ausdrücklich zur Prüfung markiert.
- Die Kategorie wird nach dem KI-Auslesen korrekt in den Entwurf übernommen. Das Scrollrad funktioniert auch im Auswertungsfenster.

### Entfernt

- Die optionale Docling-Verarbeitung entfällt. Die integrierte lokale Texterkennung mit Tesseract bleibt verfügbar.

## [4.9.2] - 2026-10-30

### Behoben

- Die Dauerbuchungstabelle nutzt schmale Fenster besser aus: flexible Spalten und umbrechende Aktionen vermeiden unnötiges horizontales Scrollen.
- Der KI-Agent beginnt bei jedem App-Start mit einem leeren Chat. Innerhalb der laufenden Sitzung bleibt die Unterhaltung beim Seitenwechsel erhalten.

### Entfernt

- Einreichungen aus Navigation, Dashboards, Tastenkürzeln und Desktop-Schnittstellen entfernt. Vorhandene Einreichungen bleiben als historische Daten in der lokalen Datenbank erhalten; bereits übernommene Buchungen bleiben unverändert.

## [4.9.1] - 2026-10-22

### Geändert

- Die Saldo-Karte im Report zeigt die Teilbeträge je Zahlweg dezent unter dem Gesamtsaldo, passend zum gewählten Zeitraum und den aktiven Filtern.

### Behoben

- Einnahmen und Ausgaben sind in den Report-Diagrammen und Legenden im Monochrome-Theme durch Grün und Rot klar unterscheidbar.

## [4.9.0] - 2026-10-15

### Geändert

- Buchungen Plus zeigt Buchungsdetails mit klarer Hierarchie, Symbolen und farbigen Tags. Budgets, Zweckbindungen und Tags lassen sich beim Bearbeiten über kompakte Auswahlfenster zuordnen.
- Kalender und Filter öffnen bei Bedarf über die kompakte Werkzeugleiste. Die Buchungsliste erhält dadurch mehr Platz.
- Die Belegansicht bietet einen kompakten Kopfbereich, eine übersichtliche Dateiliste und eine größere Vorschau mit klar beschrifteten Aktionen.
- In schmalen Fenstern öffnen Buchungsdetails als kompaktes Panel rechts auf Höhe der ausgewählten Buchung. Die Aktionen stehen direkt unter dem Inhalt.

### Behoben

- Auch im Hochformat und in schmalen Fenstern scrollt nur die Buchungsliste; Suche, Filter, Tabellenkopf und Seitennavigation bleiben stehen.
- Beim Wechsel zwischen Ansicht und Bearbeitung bleiben die Abstände unter Tags und Zuordnungen stabil.

## [4.8.3] - 2026-10-11

### Behoben

- Bildbelege, zum Beispiel hochgeladene Logos und PNG-Dateien, werden in der Belegansicht der installierten App wieder korrekt angezeigt.

## [4.8.2] - 2026-10-08

### Geändert

- Die Fensteraktionen für Minimieren, Maximieren und Schließen sind in der App und im separaten Buchungsfenster vereinheitlicht, mit bündiger Position am oberen rechten Rand und besser lesbaren Symbolen.
- Bankimport, KI-Dialoge und kompakte Buchungsdialoge verwenden einheitliche Schließen-Buttons mit Hover- und Tastaturfokus-Effekt.

### Behoben

- Der Buchungsdialog passt seine Höhe dem Inhalt an. Im separaten Fenster bleibt die Speichern-Leiste am unteren Rand, auch bei wenig Inhalt.
- Speichern ist bei unvollständigen Angaben deutlich ausgegraut; ein fehlendes Buchungsdatum sperrt auch die weiteren Speicheraktionen.
- Die Fußzeile beim Bankimport hat wieder ausreichend Innenabstand für Hinweise und Aktionen.

### Entfernt

- Der zusätzliche Abbrechen-Button unten im Buchungsdialog entfällt. Schließen bleibt über das X und die Escape-Taste möglich.

## [4.8.1] - 2026-10-08

### Entfernt

- Der wirkungslose Standard/Kompakt-Schalter entfällt in Buchungen (klassisch).

### Behoben

- Die Tabellenkachel in Buchungen (klassisch) schließt sauber am unteren Fensterrand ab und wird nicht mehr abgeschnitten.

## [4.8.0] - 2026-10-08

### Behoben

- Ein zum großen Dialog erweitertes Buchungs-Flyout bleibt bei „Speichern & neu“ als Dialog geöffnet.
- Nach erfolgreichem Speichern öffnet sich die nächste Buchung auch dann, wenn die interne Benachrichtigung anderer Fenster verzögert ist oder fehlschlägt.

## [4.7.2] - 2026-10-08

### Geändert

- Im Buchungsdialog startet der Tastaturfokus nach Auswahl der Buchungsart beim Datum, auch nach „Speichern & neu“ und in schmalen Fenstern.

### Behoben

- Die Beschriftung „Datum“ überlappt bei leerem Datumsfeld nicht mehr mit dem Formatplatzhalter.

## [4.7.1] - 2026-10-07

### Geändert

- Die Buchungsliste in Buchungen Plus nutzt kompaktere Kopf- und Fußzeilen. Beim Scrollen laufen die Buchungen hinter den transparenten, weichgezeichneten Bereichen weiter; die erste und letzte Buchung bleiben vollständig erreichbar.
- Aktive Filter in Buchungen Plus übernehmen die Farben von Art, Sphäre, Kategorie, Tags, Budgets und Zweckbindungen mit passender kontrastreicher Textfarbe.

## [4.7.0] - 2026-10-07

### Geändert

- In Buchungen Plus stehen Zahlwege und Konten im Filterbereich als farbige Badges mit Symbol zur Auswahl. Der aktive Filter erscheint auch oberhalb der Liste in der hinterlegten Kontofarbe und lässt sich dort direkt entfernen.
- In der klassischen Buchungsansicht entfallen die Plus-Spalte und die aufklappbaren Detailzeilen. Die vollständigen Buchungsdetails öffnen sich weiterhin per Doppelklick.

### Behoben

- Bearbeitungsreiter werden nach erfolgreichem Speichern oder bestätigtem Verwerfen der Änderungen zuverlässig geschlossen. Gespeicherte Änderungen lösen beim erneuten Öffnen keine veraltete Verwerfen-Abfrage mehr aus; andere geparkte Bearbeitungen bleiben erhalten.
- Beim Löschen oder Stornieren aus dem Bearbeitungsfenster wird auch der zugehörige Bearbeitungsreiter entfernt.

## [4.6.6] - 2026-10-04

### Geändert

- Die monatliche Entwicklung im Dashboard und in Reports startet rechts bei den neuesten Monaten, auch nach einem Zeitraumwechsel. Ältere Monate bleiben manuell erreichbar.
- Das Dashboard bündelt offene Aufgaben mit Dringlichkeit, Beträgen und direkten Verweisen: Bankimport, Mitgliedsbeiträge, Verbindlichkeiten, Forderungen, Abos, Kostenerstattungen, Vorschüsse, Einreichungen, Entwürfe, Belegprüfung, Budgets, Zweckbindungen und Datensicherung. Aufgabendetails und Erinnerungen öffnen als Dropdown an ihrem Auslöser; Bereiche ohne offene Aufgaben stehen kompakt im Status-Dropdown neben den Erinnerungen. Bankimport-Erinnerungen sind pro Konto einstellbar.
- „Mitglied anschreiben“ nennt die aktuell offenen Beitragszeiträume mit Einzelbeträgen und Gesamtbetrag im erstellten Brief.

### Behoben

- Das Belegfenster lässt sich über einen eigenen Griff zuverlässig vergrößern und verkleinern, auch mit Pfeiltasten. Es bleibt nach dem Ziehen geöffnet.

## [4.6.5] - 2026-10-03

### Geändert

- Die Kennzahlen in Mitglieder und Verbindlichkeiten erscheinen kompakter; zusätzliche Hinweise sind beim Überfahren der Kacheln sichtbar.
- Die Vorschussübersicht und die eingebetteten Belegdetails in Buchungen Plus verwenden ein platzsparenderes Layout.
- Das Anhangsfenster lässt sich in Breite und Höhe verändern; die Vorschau passt sich an die verfügbare Fläche an.

### Behoben

- Das Anhangsfenster bleibt beim Vergrößern sowie beim Ziehen aus dem Fenster auf den Hintergrund geöffnet.
- Die Trennlinie zu den optionalen Feldern im Buchungsformular bleibt gerade.

## [4.6.3] - 2026-10-02

### Behoben

- Der KI-Verlauf bleibt in niedrigen Fenstern vollständig innerhalb der sichtbaren Fläche; alle Aufgaben sind auch in schmalen Fenstern erreichbar.
- Das Mitgliederformular unterbindet die Rückfederung des Inhalts am unteren Scrollanschlag.
- Budget- und Zweckbindungsfelder in der KI-Rechnungserfassung haben dieselbe Höhe wie die zugehörigen Betragsfelder.

## [4.6.2] - 2026-10-01

### Behoben

- Die Kachelrahmen im Mitgliederformular bleiben am unteren Scrollanschlag beim Überfahren der Eingabefelder stabil.

## [4.6.1] - 2026-10-01

### Behoben

- Das Mitgliederformular bietet mehr Platz für Datumsfelder und bleibt auch beim Verkleinern des Fensters vollständig sichtbar.
- Die KI berücksichtigt bei offenen Mitgliedsbeiträgen alle fälligen Perioden bis einschließlich heute statt nur der im Mitgliederstamm hinterlegten Ausgangsperiode.

## [4.6.0] - 2026-09-28

### Hinzugefügt

- Spendenbescheinigungen erhalten eine Live-Vorschau auf Basis der PDF-Vorlage neben dem Formular.
- Ein dezenter Wechselscreen mit Fade verdeckt den Neuaufbau beim Organisationswechsel und berücksichtigt reduzierte Bewegung.

### Geändert

- Geld- und Sachzuwendungen werden über ein Dropdown im Modalkopf ausgewählt. Pflichtfeldhinweise erscheinen direkt am Eingabefeld; der Link zu den offiziellen Mustern ist als externer Link gekennzeichnet.
- Spendenbescheinigungen werden nur im Profil „Gemeinnützige Organisation“ angeboten.
- „Buchungen klassisch“ und „Buchungen Plus“ werden pro Organisation gespeichert, auch im Einrichtungsassistenten. Die bisherige globale Auswahl wird einmalig für die aktuell geöffnete Organisation übernommen.

### Behoben

- Der Profilwechsel ist bei vorhandenen Finanzdaten deaktiviert und erklärt den Grund direkt in den Einstellungen.
- Sonderzeichen in Spendenbescheinigungen werden für Vorschau und PDF korrekt maskiert.

## [4.5.5] - 2026-09-27

### Hinzugefügt

- Die Importhistorie zeigt pro Zahlkonto frühere CSV- und CAMT-Importe. Über das Drei-Punkte-Menü lassen sich übernommene Bankbelege anzeigen und CSV-Spaltenzuordnungen nachträglich mit Änderungsvorschau korrigieren.
- Der Bankimport zeigt nach der Kontowahl den letzten Import mit tatsächlich übernommenen Umsätzen und deren neuesten Buchungstag.

### Geändert

- Bankdaten werden zuerst einem Zahlkonto zugeordnet und anschließend in einer gemeinsamen Vorschau als neu, Duplikat oder fehlerhaft geprüft. Duplikate werden anhand früherer Importe desselben Zahlkontos erkannt und standardmäßig übersprungen.
- Die Bankimporttabelle zeigt Gegenpartei und Verwendungszweck hierarchisch sowie Datum und Zahlungsrichtung kompakt an. Filter und Importhistorie folgen dem übrigen App-Layout.
- CSV-Importe erkennen „Name Zahlungsbeteiligter“ als Gegenpartei und verlangen eine zugeordnete Gegenpartei-Spalte. Fehlende Namen älterer CSV-Importe werden aus gespeicherten Ursprungszeilen ergänzt, soweit vorhanden.
- Die Bank-KI berücksichtigt bei „KI prüfen“ den Zahlungsbeteiligten ausdrücklich und wendet passende aktive Regeln für „Überall“ und „Buchungen & Belege“ an.

### Behoben

- Importieren ist bei null ausgewählten Belegen deaktiviert; abgeschlossene Importe ohne neue Belege zeigen keine Aktion „Belege anzeigen“.
- KI-Buchungsentwürfe aus Bankbelegen, Belegen und der Stapelanalyse übernehmen die erkannte Buchungsart direkt ins Buchungsformular.
- Lange Verwendungszwecke verschieben die Bankimporttabelle beim Öffnen der Details nicht mehr.

## [4.5.2] - 2026-09-26

### Geändert

- Dropdown-Auswahllisten verwenden ein einheitliches, zum jeweiligen VereinO-Theme passendes Design mit dezenten Auswahlflächen und Häkchen.
- Die KI-Begründung für eine neue Buchung hängt als schmalere Kachel direkt am vorgeschlagenen Buchungsentwurf.

### Behoben

- Die Datumsbeschriftung beim Anlegen einer Verbindlichkeit überlappt auch bei leerem Feld nicht mehr den Datumsplatzhalter.
- Escape schließt zunächst die geöffnete Auswahlliste, ohne gleichzeitig das übergeordnete Filterfenster zu schließen.

## [4.5.1] - 2026-09-26

### Geändert

- Aufgeklappte Bankbeleg-Details sind links eingerückt und schließen ohne obere Trennlinie direkt an die zugehörige Tabellenzeile an. Eckige Flächen ohne Akzentlinie verdeutlichen die Zusammengehörigkeit.

## [4.5.0] - 2026-09-26

### Hinzugefügt

- Kennzahlentabellen mit Monatsverläufen für Budgets und Zweckbindungen sowie kompakte Übersichten für Bankimport, Mitglieder, Verbindlichkeiten und Kostenerstattungen.
- Report-Auswertungen mit Monatsvergleich, Jahresübersichten und Kennzahlen; die zusätzlichen Auswertungen werden auch im PDF-Export berücksichtigt.

### Geändert

- Dashboard, Buchungen und Buchungen Plus erhalten übersichtlichere Tabellen und kompakte Detaildarstellungen. Entwurf-Tabs stehen neben der Suche.
- Budgets und Zweckbindungen verwenden eine gemeinsame Übersicht mit sortierbaren Tabellenköpfen statt doppelter Tabellen.
- Reports zeigen die Finanzübersicht zuerst und ältere Jahre in einem aufklappbaren Archiv. Das Exportfenster bündelt Optionen in einklappbaren Abschnitten.
- Verbindlichkeiten und Kostenerstattungen teilen eine kompakte Titelleiste mit Ansichtswechsel, Suche und Aktionen. Verbindlichkeitsdetails zeigen Zahlungen und Anhänge direkt nebeneinander.

### Behoben

- Geöffnete Dialoge sperren das Scrollen im Hintergrund, ohne das Layout durch die ausgeblendete Scrollleiste zu verschieben.
- Zurück- und Vorwärtsnavigation berücksichtigen die Seitenansicht der App.
- Entfernte Suchfilter aus verknüpften Buchungen erscheinen nach einem Seitenwechsel in Buchungen Plus nicht erneut.

## [4.4.1] - 2026-09-25

### Geändert

- Bankbeleg-Details orientieren sich an den Buchungsdetails: hervorgehobener Betrag und Verwendungszweck, kompakte Datums- und Kontofelder mit Icons sowie getrennte Informationsbereiche.

- Bereits in der Importvorschau geprüfte und übersprungene Duplikate öffnen keinen zweiten Ergebnisdialog. Nur neue Konflikte oder Importfehler erfordern eine weitere Prüfung.

- Die Duplikatprüfung beim Bankimport zeigt Importdaten und vorhandene Bankbelege in einer kompakten Vergleichstabelle mit Auswahlspalte für zusätzliche Zahlungen.
- Importaktionen bleiben außerhalb des scrollenden Inhalts sichtbar. Quelldateien entfallen in Duplikatzeilen; die Spaltenzuordnung zeigt den automatischen Aktualisierungsstatus statt einer manuellen Schaltfläche.

- Buchungen Plus zeigt Zahlweg, Anhang und Kostenerstattung auch in der schmalen Ansicht neben den Tags.
- PDF-Belege lassen sich mit Strg + Mausrad zoomen; die Zoomanzeige setzt die Ansicht auf 100 % zurück.
- Störende Trennlinien entfallen; die Importtabelle bleibt auch bei vielen Duplikaten erreichbar. Menüoptionen der Buchungsdetails erhalten einen Hover-Effekt.

## [4.4.0] - 2026-09-25

### Hinzugefügt

- Kostenerstattungen verknüpfen vorhandene Ausgaben mit Rückzahlungen von Kooperationspartnern. Mehrere Ausgaben, Teilzahlungen und aufgeteilte Sammelzahlungen werden mit offenen Restbeträgen nachvollziehbar verwaltet, ohne zusätzliche Finanzbuchungen zu erzeugen.
- KI-Werkzeuge suchen und lesen Erstattungsvorgänge und bereiten Anlage, Bearbeitung, Zuordnung und Entfernen zur Freigabe im Chat vor. Veraltete Vorschläge und zu hohe Zuordnungen werden abgefangen; mehrere Änderungen werden gemeinsam gespeichert.
- Sichtbarer Wechsel zwischen Verbindlichkeiten und Kostenerstattungen sowie ein Erstattungssymbol bei verknüpften Buchungen in Buchungen Plus.

### Geändert

- Kompakte Erstattungsdialoge mit Datum, Buchungsreferenz, Teilbetrag und optionalen Zusatzangaben. Beim Einstieg aus Buchungsdetails wird die aktuelle Ausgabe direkt übernommen.
- Erstattungsübersichten verwenden den Tabellenstil der Verbindlichkeiten und einen Statusfilter. Die Tabelle bleibt hinter geöffneten Details sichtbar.
- Das Datum neuer Verbindlichkeiten bleibt leer und muss bewusst angegeben werden. Vorhandene und aus Belegen erkannte Daten bleiben erhalten.

## [4.3.0] - 2026-09-25

### Geändert

- Bankimporte prüfen Duplikate bereits in der Vorschau und erneut beim Speichern. Originaldaten erkennen wiederholte CSV-Umsätze auch bei geänderter Spaltenzuordnung; gleiche Kerndaten mit abweichendem Text werden zur Prüfung vorgelegt und zunächst übersprungen. Echte Mehrfachzahlungen bleiben nach Anzahl erhalten. Die Spaltenerkennung bevorzugt den Verwendungszweck vor dem Buchungstext und warnt bei abweichender Zuordnung.
- Neue Buchungen erfordern zuerst die bewusste Auswahl der Buchungsart. Das Formular bleibt bis dahin unscharf und gesperrt, während Größe und Position des Dialogs erhalten bleiben. Die Art bleibt danach frei wechselbar. Dies gilt auch für vorbelegte Entwürfe und „Speichern & neu“. Beim Wiederöffnen oder Wechsel der Darstellung bleibt die Auswahl erhalten.

## [4.2.2] - 2026-09-25

### Geändert

- Mögliche Doppelbuchungen erscheinen in einer farblich abgesetzten Kachel mit Icons für Warnung, bestehende Zuordnung und Aktionen.
- „Ohne neue Buchung erledigen“ ist die hervorgehobene Aktion innerhalb der Kachel. Das Anlegen einer zusätzlichen Buchung liegt unter einer aufklappbaren Option mit ausdrücklicher Bestätigung.
- Die Bankimport-Tabelle kennzeichnet offene Belege mit möglichen Doppelbuchungen durch ein gelbes Warnsymbol, das direkt die Zuordnungsprüfung öffnet.

## [4.2.1] - 2026-09-25

### Behoben

- Die manuelle Bankzuordnung zeigt nur Buchungen desselben Zahlkontos.
- Bereits zugeordnete Buchungen bleiben mit Hinweis auf den bestehenden Bankbeleg sichtbar, statt aus der Suche zu verschwinden.
- Bei möglichen Doppelbuchungen muss eine zusätzliche Buchung ausdrücklich bestätigt werden. Die Prüfung erfolgt auch beim Speichern und bei KI-Vorschlägen.
- Die Duplikaterkennung beim Bankimport berücksichtigt unterschiedliche Exportfelder und fehlende Referenzen. Mögliche Duplikate werden zur Prüfung zurückgehalten und können bewusst importiert werden.

## [4.2.0] - 2026-09-24

### Hinzugefügt

- KI-Prüfung für sichtbare offene Bankbelege direkt im Bankimport, mit überprüfbaren Vorschlägen und Statusmeldungen als Toast.
- Direkter Vergleich von Bankbeleg und bestehender Buchung mit Datum, Betrag und KI-Begründung.

### Geändert

- Neue KI-Buchungsvorschläge erscheinen als eigener Entwurf mit Bankbeleg als Quelle und werden erst im Buchungsformular gespeichert.
- Passende Buchungen zeigen Buchungswert, Bankbelegbetrag und mögliche Differenzen. Die manuelle Zuweisung zeigt zusätzlich das Importdatum.
- Die Zuordnung berücksichtigt auch die Wertstellung, bewertet identische Beträge stärker und priorisiert passende Zahlkonten vor der Ergebnisbegrenzung.
- Die KI erhält einen erweiterten Suchraum für bestehende Buchungen; mehrdeutige Zuordnungen bleiben zur manuellen Prüfung offen.

### Behoben

- Mittwald prüft Bankbelege in kleinen Paketen mit größerem Antwortlimit und einem begrenzten Wiederholungsversuch bei abgeschnittenen oder ungültigen JSON-Antworten.
- Fehlende optionale KI-Angaben brechen nicht mehr den gesamten Durchlauf ab. Ungültige Pflichtangaben werden beim betroffenen Beleg zur manuellen Prüfung angezeigt.
- Bankbuchungsvorschläge erfordern keine Dokumentquelle. Der Mittwald-Verbindungstest prüft eine strukturierte Antwort.
- Mehrzeilige Fehlermeldungen bleiben bei der Weitergabe an die Oberfläche vollständig erhalten.

## [4.1.0] - 2026-09-23

### Geändert

- Inter wird lokal mitgeliefert und sorgt für eine einheitliche, offline verfügbare Oberflächenschrift mit gleich breiten Ziffern für Zahlen und Beträge.
- Reports zeigen die Verteilung als kompakte Ringgrafik mit Beträgen und Anteilen; bei allgemeinen Organisationen werden Kategorien statt Sphären verwendet.
- Bei Vorschüssen steht „+ Buchung“ direkt neben der Buchungsliste. Das Ausgabedatum wird ausgeschrieben angezeigt.

### Behoben

- Buchungen Plus behält den ausgewählten Monat oder Tag beim Seitenwechsel bei.
- Neue Buchungen starten ohne vorausgewähltes Datum; Speichern erfordert eine bewusste Datumsauswahl.
- Bei aktiviertem endgültigem Löschen öffnet „Bearbeiten“ in Buchungen Plus die gewählte Buchungsdarstellung, einschließlich Kompakt-Flyout.
- Das Kalender-Symbol in der Kassenprüfung und weiteren nativen Datumsfeldern folgt wieder dem hellen bzw. dunklen Theme.
- Die Kassenprüfung verwendet denselben Kalender-Button wie „Buchung erfassen“.

## [4.0.1] - 2026-09-17

### Behoben

- Dialoge für Zahlungskonten und Kassenprüfungen werden auch bei Vereinsorganisationen mit Hintergrund- und Glaseffekten vollständig über den Einstellungen angezeigt und nicht mehr innerhalb der Einstellungskarte abgeschnitten. Dies gilt ebenfalls für die Farbauswahl, die Löschbestätigung und die Eingabe der Kassenprüfer.

## [4.0.0] - 2026-09-12

### Geändert

- Der Erste-Schritte-Assistent bietet Buchungen Plus und Buchungen klassisch mit kleinen Vorschauen zur Auswahl. Spalten, Zeilenhöhe und Zeilenlayout werden nur für die klassische Ansicht angeboten; Plus lässt vorhandene klassische Spalteneinstellungen unverändert.

## [3.9.9] - 2026-09-12

### Hinzugefügt

- Tags und Budgets in Buchungen Plus aktivieren per Klick den passenden Filter, sowohl in der Buchungsliste als auch in der Detailansicht. Weitere Filter bleiben erhalten.

### Geändert

- Die Kopieraktionen für Text und Excel befinden sich in den Buchungsdetails im Drei-Punkte-Menü neben dem Bearbeiten-Symbol.
- Buchungsdetails, „Beleg auslesen“ und „Batch-KI“ schließen beim Klick außerhalb.

### Behoben

- Anklickbare Tags und Budget-Badges behalten ihre kompakte Größe.
- Das Plus-Symbol und die Abstände bei „Beleg auslesen“ werden einheitlich dargestellt.

## [3.9.8] - 2026-09-11

### Hinzugefügt

- Doppelklick auf eine Buchung in Buchungen Plus öffnet die vollständigen Buchungsdetails.
- Die Seitennavigation in Buchungen Plus bietet einen Doppelpfeil-Button zum direkten Sprung auf die erste Seite.

## [3.9.7] - 2026-09-11

### Geändert

- Buchungen Plus nutzt kompaktere Kopfzeilen, Summen und Suchfelder. Die Aktionen zur Buchungs- und Rechnungserfassung passen sich schmalen Fenstern an.

### Behoben

- Kalendericons in „Rechnung erfassen“ sind im Darktheme hell sichtbar.
- In schmalen Fenstern stehen Dokumentvorschau und erkannte Rechnungsdaten ohne Überlagerungen untereinander. Ein gemeinsamer Scrollbereich hält alle Felder erreichbar; Kopfzeile und Übernehmen-Button bleiben sichtbar.

## [3.9.6] - 2026-09-09

### Hinzugefügt

- Alt blendet Tastatur-Badges direkt an Navigation und Bedienelementen ein. Globale Befehle erscheinen in einem kompakten Flyout: Alt + N für neue Buchungen und Alt + A für das eingeblendete KI-Modul. Fenstersteuerungen sind ausgeschlossen.
- Fehlende Pflichtfelder in der kompakten Buchungserfassung werden als einzelne Badges angezeigt und verschwinden nach dem Ausfüllen.

### Geändert

- Buchungs-Flyout nutzt die verfügbare Fensterhöhe bis knapp über den unteren Rand. Titel und kleiner Reiter-Dropdown teilen sich eine Zeile; Hinweise stehen neben dem Speichern-Button.
- Neue Buchungen übernehmen die zuletzt erfolgreich gespeicherte Buchungsart, einschließlich Umbuchungen und interner Buchungen.
- Geschäftspartnerdialog mit kompakten Stammdaten, einklappbaren Zusatzangaben und dauerhaft erreichbarer Fußzeile. Neue Geschäftspartner sind als „Lieferant & Kunde“ vorbelegt.
- Kunden und Dienstleister erhalten ein Icon in den Buchungsdetails. Der Bearbeiten-Button hebt sich farblich vom Anhang-Button ab; die Geschäftspartnerverwaltung verwendet das übliche Stift-Icon.
- Navigation, Suchfelder, Filter, Buchungsdialoge und die klassische Kompakttabelle bleiben in schmalen Fenstern bedienbar. Dashboard, Reports und Buchungen Plus sind für geteilte Linux-Fenster optimiert.
- Der schwebende Buchungsbutton entfällt bei Dauerbuchungen.

### Behoben

- Enter im Geschäftspartnerfeld wählt einen bestehenden Partner aus oder öffnet dessen Anlage, ohne die Buchung abzusenden. Eingaben bleiben beim Wechsel zwischen Kunden- und Buchungsdialog erhalten.
- Filterwechsel in Buchungen Plus behalten Liste und Summen während des Nachladens sichtbar und vermeiden springende Inhalte.
- AltGr, Tastaturwiederholungen und Fokuswechsel lösen keine unbeabsichtigten Alt-Befehle aus. Globale Befehle funktionieren auch aus Eingabefeldern; Dialogaktionen werden im Vordergrund berücksichtigt.

## [3.9.5] - 2026-09-08

### Hinzugefügt

- Buchungen Plus mit Kalender, Such- und Filterfunktionen, farbigen Zuordnungen, Belegvorschau und seitlicher Detailansicht. Die klassische Buchungstabelle bleibt unter Einstellungen → Darstellung → Arbeitsweise auswählbar.
- Neues Dashboard mit Monatsverlauf, Ausgabendeckung, Vereinsmitteln, Mitglieder- und Kontenübersicht sowie offenen Posten. Budgets und Zweckbindungen sind direkt erreichbar.
- Monatsdiagramme mit Einnahmen-/Ausgabenwahl, Gruppierung nach Tags, Sphären oder Kategorien und Tabellenansicht. Mehrfach-Tags teilen Beträge centgenau; Rückbuchungen bleiben vorzeichenrichtig.
- Dashboard mit letzten Aktionen, Buchungsverweisen und KI-Fragefeld für Auswertungen.
- Vorschussliste mit Verbrauchsbalken und Prozentanzeige. Neue Vorschüsse lassen sich in einem kompakten Flyout mit optionalen Zuordnungen und Notizen erfassen.

### Geändert

- Dashboard Plus ersetzt das bisherige Dashboard. Das neue Icon verwendet die ursprüngliche Dashboard-Farbe; doppelte Navigationseinträge und Vorschau-Badges entfallen.
- Verweise aus Dashboard, Belegen und anderen Bereichen öffnen die gewählte Buchungsansicht mit der passenden Buchung beziehungsweise den zugehörigen Filtern.
- Vorschüsse erhalten eine klar gegliederte Personenliste, einen hervorgehobenen Detailbereich und Buchungszeilen im Stil von Buchungen Plus mit farbigen Budget-, Zweckbindungs- und Tag-Badges.
- Buchungsformulare und abgedockte Fenster verwenden eine gemeinsame Gliederung mit Abschnitts-Icons und einer Übersicht der Beträge, Konten und Zuordnungen.
- Reports und Diagramme sind optisch an das neue Dashboard und die aktiven Theme-Farben angeglichen.
- Buchungen Plus unterstützt vorhandene Entwurfsreiter, ähnliche Buchungen und direkte Belegerkennung. Anhang-Icon und Anzahl stehen neben dem Zahlweg-Badge; das kompakte Zurücksetzen-Badge verändert die Zeilenhöhe nicht.

### Behoben

- Der abgedunkelte Hintergrund des Buchungs-Flyouts blockiert weder den Buchungsbutton noch das Wechseln zu bestehenden Buchungen.
- Suche und Statusfilter der Vorschüsse funktionieren wieder: Leere Texte in der SQL-Abfrage werden korrekt behandelt. Überholte Suchantworten überschreiben keine neueren Ergebnisse.
- Zurückgesetzte Buchungslink-Filter erscheinen nach einem Seitenwechsel nicht erneut.
- Unverändertes Speichern von Buchungen und Metadaten erzeugt keine zusätzlichen Einträge in den letzten Aktionen.
- Buchungen Plus respektiert den geschützten Buchungsmodus und lädt Budget- sowie Zweckbindungsdaten auch beim direkten Einstieg.
- Verbrauchsdaten der Vorschüsse bleiben nach dem Auflösen verfügbar; erledigte Vorschüsse werden nicht als offener Betrag summiert.

## [3.9.2] - 2026-09-07

### Hinzugefügt

- Belege öffnen standardmäßig als Karten mit kleinen PDF- und Bildvorschauen sowie den wichtigsten Buchungsinformationen. Tabellenansicht und Datumssortierung bleiben verfügbar.
- Buchungsdetails zeigen vorhandene Anhänge direkt als anklickbare Vorschau. PDF-Vorschauen werden aus der ersten Seite verkleinert und bei Bedarf lokal zwischengespeichert.
- Kommentare in den Buchungsdetails lassen sich separat kopieren.

### Geändert

- Buchungsdetails mit prominentem Betrag und Verwendungszweck sowie separaten Bereichen für Buchungsinformationen, Anhang und Kommentar neu angeordnet.
- Bearbeiten ist direkt über die Fußleiste erreichbar; „Für Excel kopieren“ ist grün hervorgehoben.
- Abstände der Dauerbuchungsansicht an die anderen Ansichten angeglichen.

### Behoben

- Nach dem Schließen der Anhänge erscheinen die Buchungsdetails wieder, auch bei Escape und in separaten Fenstern. Ungespeicherte Eingaben bleiben erhalten und die Anhanganzahl wird aktualisiert.

## [3.9.1] - 2026-09-07

### Geändert

- Das Tastaturbefehle-Menü lässt sich durch erneutes Drücken und Loslassen von Alt wieder schließen.

### Behoben

- Tastaturbefehle funktionieren direkt nach einem Menüwechsel per Maus, ohne zusätzlichen Klick in den Inhalt.
- Alt+Tab und andere Alt-Tastenkombinationen lösen das Tastaturbefehle-Menü nicht aus. Ein Fokuswechsel verwirft einen begonnenen Alt-Tastendruck.

## [3.9.0] - 2026-09-06

### Hinzugefügt

- Optionales Belegwidget am Bildschirmrand für PDFs und Bilder, erreichbar über die Einstellungen. Belege lassen sich als Buchung übernehmen oder als offene Rechnung anlegen und lokal oder mit KI auslesen.
- Bei geöffnetem Belegwidget bleibt VereinO nach dem Schließen des Hauptfensters im Hintergrund erreichbar.
- Das Belegwidget dockt als kleiner Tropfen am Bildschirmrand an und klappt beim Darüberziehen einer Datei animiert auf. Seine Position wird gemerkt.
- Optionaler System-Autostart für das Belegwidget in der installierten Windows- und macOS-Version; das Hauptfenster bleibt dabei verborgen.

### Geändert

- Buchungsabläufe und Belegwidget-Einstellungen in das eigene Untermenü „Darstellung → Arbeitsweise“ verschoben.
- Ungespeicherte Belege verwenden einen eigenen Schließen-Dialog im Design der App.
- Die KI-Auswertung im Belegwidget wird ausschließlich über „Mit KI auslesen“ gestartet.

### Behoben

- Lange Dateinamen brechen im Schließen-Dialog um; die Aktionen bleiben vollständig sichtbar.
- Das Hintergrundbild der Organisation erscheint nicht mehr als rechteckiger Rest hinter dem transparenten Belegwidget.
- Separate Erfassungsfenster verhindern einen Vereinswechsel während der Bearbeitung. Fensteraktionen schließen auch bei wechselndem Fokus das zugehörige Fenster.

## [3.8.1] - 2026-09-06

### Geändert

- Belegvorschau zeigt Betrag, Buchungsart, Zahlweg und Bereich sowie einen direkten Sprung zur Buchung.
- KI-Vorgaben im Rechnungsscan neben den erkannten Daten angeordnet und Kommentare in den Buchungsdetails übersichtlicher dargestellt.

### Behoben

- Die Belegübersicht findet auch ältere Belege zuverlässig und zählt Buchungen mit mehreren Anhängen nur einmal. Alle Ergebnisse lassen sich seitenweise durchblättern.

## [3.8.0] - 2026-09-06

### Geändert

- KI-Assistent und IPC-Schemas modularisiert sowie Modellprofile, Gesprächsverarbeitung und Prüfabläufe überarbeitet.
- Budgets und Zweckbindungen lassen sich in der kompakten Ansicht sortieren.
- Entwicklungsstart über ein eigenes Electron-Vite-Startskript vereinheitlicht.

### Behoben

- Fällige Dauerbuchungen können auch ohne verknüpften Bankbeleg gebucht werden.

## [3.7.2] - 2026-09-01

### Geändert

- Zahlungskonten verwenden nun das kompakte Kartenlayout der Tags mit Farbstreifen, Initialen und einheitlichen Icon-Aktionen.
- Einen Renderfehler in der Kontenansicht durch den fehlenden `AppIcon`-Import behoben.

## [3.7.1] - 2026-09-01

### Geändert

- Mitgliederformulare, Einladungs- und Exportdialoge sowie Beitragsstatus als kompakte Dropdown-Flyouts umgesetzt.
- Beitragsstatus-Historie mit internem Scrollbereich versehen und überflüssige Hinweise entfernt.
- Archiv-Schalter für Budgets und Zweckbindungen mit sichtbarem Hintergrund dargestellt.

## [3.7.0] - 2026-09-01

### Geändert

- Reports zeigen Zahlarten mit passenden, farblich unterscheidbaren Icons und einer ausgewogeneren Diagrammaufteilung.
- Journal und Reports verwenden eine konsistente Zahlarten-Darstellung; Transfers bleiben in der Buchungstabelle auf die Quell- und Ziel-Icons reduziert.
- Abstände zwischen Summary-Bereichen und Verlaufsdiagrammen vereinheitlicht.

## [3.6.4] - 2026-08-31

### Geändert

- Das Dashboard ordnet Zeitraum, Finanzkennzahlen, offene Verbindlichkeiten und Mitgliederübersicht kompakter und übersichtlicher an.
- Die Buchungsdetails verwenden ein passendes Belegsymbol und richten die Symbole aller Aktionsbuttons einheitlich aus.

## [3.6.3] - 2026-08-31

### Geändert

- Electron und die native SQLite-Anbindung aktualisiert und den Entwicklungsstart durch einen schnellen ABI-Kompatibilitätscheck beschleunigt.
- Die Rechnungswarteschlange startet nach dem ersten Renderer-Ladevorgang und blockiert nicht mehr den sichtbaren App-Start.
- Emoji-Symbole in den Buchungsdetails durch konsistente Icons ersetzt.

### Behoben

- Das Bearbeitungsformular für Verbindlichkeiten öffnet zuverlässig und bleibt vollständig im sichtbaren Fensterbereich.
- Electron- und `better-sqlite3`-Architektur werden unter Windows ARM64 automatisch korrekt ausgerichtet.

## [3.6.2] - 2026-08-30

### Geändert

- Einstellungsnavigation und Importansicht vereinheitlicht und kompakter gestaltet.
- Feste Emoji-Symbole in den Einstellungen durch konsistente Icons ersetzt.
- Import-Reiter und Datei-Zuordnung mit klarer aktiver Markierung und responsiver Button-Anordnung überarbeitet.

## [3.5.0] - 2026-08-29

### Geändert

- Die Oberfläche verwendet eine einheitliche Icon-Bibliothek und überarbeitete, kompaktere Bedienelemente.
- Navigation, Filter, Modalfenster und Tabellen wurden visuell und ergonomisch vereinheitlicht.

## [3.3.2] - 2026-08-13

### Hinzugefügt

- KI-Prüfung für neue Bankimporte mit gespeicherten Vorschlägen zum Verknüpfen, Zuordnen, Erstellen oder manuellen Prüfen.
- Browserähnliche Vor-/Zurücknavigation zwischen den VereinsO-Bereichen über die Maustasten.

### Geändert

- Bankimport-Historie, Duplikatauswahl sowie Budget- und Zweckbindungskarten wurden kompakter und übersichtlicher gestaltet.
- KI-Unterhaltungen werden je Organisation getrennt gespeichert; Farbcodes in KI-Antworten werden visuell markiert.
- Der Abgleich von Dauerbuchungen berücksichtigt zusätzliche Banktextdaten und vermeidet schwache Vorschläge bei variablen Beträgen.

### Behoben

- KI-Vorschläge werden nach dem Bearbeiten, Verknüpfen, Prüfen oder Wiedereröffnen eines Bankbelegs zuverlässig entfernt.
- Neue Bankimport-Vorschläge und Buchungszeiträume werden über die IPC-Schnittstelle vollständig an die Oberfläche weitergegeben.

## [3.3.1] - 2026-08-12

### Geändert

- KI-Belegprüfung: PDF-Belege werden direkt im Review angezeigt und lassen sich per Steuerelementen sowie Strg + Mausrad zoomen.
- KI-Buchungsentwürfe folgen in Formular, Tags, Kalender und Angaben der vertrauten Buchungserfassung.

### Behoben

- Mittwald-Qwen verarbeitet PDFs über GLM-OCR und erhält den extrahierten Text für strukturierte Buchungsvorschläge.
- Direkt aus der KI geöffnete Buchungsentwürfe laden Budgets, Zweckbindungen und Konten zuverlässig – auch ohne vorherigen Besuch im Journal.

## [3.3.0] - 2026-08-11

### Hinzugefügt

- Organisationsprofile: Eine Organisation kann als Verein/gemeinnützig oder als allgemeine Budgetverwaltung geführt werden.
- Allgemeine Budgetverwaltung: Frei angelegte Kategorien mit Farben und Zeichen ersetzen in diesem Profil die festen gemeinnützigen Sphären.
- Kategorieverwaltung: Kategorien können angelegt, bearbeitet, eingefärbt und archiviert werden; Buchungen, Journale, Rechnungen, Budgets und Vorschüsse verwenden die profildynamische Hauptklassifikation.
- KI-Regelkatalog: Organisationsweite Regeln für Händler, Beträge, Tags, Budgets und Kategorien können aktiviert, bearbeitet und gelöscht werden.
- Tesseract OCR: Lokale OCR-Unterstützung für Beleg- und Rechnungserkennung mit deutscher und englischer Sprachunterstützung.
- Gemeinsame Buchungsdialoge: Buchungen, Dauerbuchungen, Verbindlichkeiten, Vorschussbuchungen und Rechnungserfassung teilen sich ein einheitliches Flyout-/Modal-Design.

### Geändert

- KI-Kontext, Vorschläge, Belegscan, Agent-Aktionen, Importe und Exporte berücksichtigen Organisationsprofil und verfügbare Kategorien.
- Journal, Buchungsdetails, Auswertungen und Exporte zeigen bei allgemeiner Budgetverwaltung „Kategorie“ statt „Sphäre“.
- Vorschüsse, Budgets, Bankimport, Einreichungen und Rechnungsaktionen speichern Klassifikationen über stabile Kategorie-IDs.
- Migrationen aktualisieren bestehende Datenbanken sicher auf die profildynamische Klassifikationsstruktur.

### Behoben

- Kategorien werden im Vereinsprofil nicht mehr als eigener Einstellungsbereich angeboten; dort bleiben die festen Sphären maßgeblich.
- Buchungsarten, Farbzustände, Datumsfelder und optionale Angaben sind in den verwandten Buchungsformularen visuell konsistent.
- KI-Regeln und Flyouts behandeln fehlende oder veraltete API-Funktionen kontrolliert und ohne Folgefehler.

## [3.1.1] - 2026-07-21

### Geändert

- Buchungsjournal: Bei geplanten Budgets zeigt der Übersichts-Balken nun den verfügbaren und verbrauchten Budgetanteil statt des Einnahmen-/Ausgabenverhältnisses.

### Behoben

- Electron-E2E-Tests warten auf die vollständig initialisierte App-Oberfläche, bevor sie mit Datenbank- und Buchungsabläufen beginnen.

## [3.1.0] - 2026-07-20

### Hinzugefügt

- Dauerbuchungen: Wiederkehrende Einnahmen und Ausgaben können mit wöchentlichem, monatlichem, quartalsweisem oder jährlichem Rhythmus verwaltet, pausiert, übersprungen und nach Bestätigung als normale Buchung erzeugt werden.
- Navigation: Der neue Bereich „Dauerbuchungen“ verwendet ein CalendarSync-Symbol und zeigt die Anzahl fälliger Termine als Badge.
- Testdaten: Zwei CAMT.053-Auszüge decken den Abgleich der Beispiel-Abos auf den Zahlkonten Bank und Volksbank ab.

### Geändert

- Dauerbuchungen und Bankimport gleichen fällige Termine, bestehende Buchungen und Bankbelege richtungsunabhängig ab; bestätigte Treffer werden zu einer Buchung zusammengeführt statt doppelt angelegt.
- KI-Agent: Dauerbuchungen, ihre Fälligkeiten und lokale Bankimport-Treffer stehen im Kontext und über eigene Agent-Tools für lesende Prüfungen und Zuordnungs-Reviews bereit.
- Dashboard und Reports: Flächen-, Balken-, Linien- und Donutdiagramme verwenden nun einen konsistenten Dither-Kit-inspirierten Stil mit Gradient, Dithertextur und Aura.
- Donutdiagramme heben beim Darüberfahren das aktive Segment hervor und vergrößern es leicht; andere Segmente treten zurück.

## [3.0.0] - 2026-07-18

### Hinzugefügt

- Geschäftspartner: Zentrale Lieferanten- und Kundenkartei mit Kontaktdaten, Rollen, Archivierung und Verwendungsübersicht. Geschäftspartner können in Buchungen und Rechnungen ausgewählt werden.
- KI: Geschäftspartner können als prüfbare Stammdatenänderungen vorbereitet und aus der Agent-Review-Queue übernommen werden.
- Buchungserfassung: Lieferanten und Kunden lassen sich optional direkt in der kompakten Buchungsmaske zuordnen.

### Geändert

- Einstellungen: Die Geschäftspartner-Übersicht verwendet eine kompakte Tabelle mit den wichtigsten Daten und Icon-Aktionen im Stil der Budget-Tabelle.
- Auswahlfelder in der Buchungserfassung verwenden einheitliche, durchsuchbare Dropdowns.
- Tätigkeitsberichte: Budgets und Zweckbindungen zeigen beim Darüberfahren aktuelle Kennzahlen, Laufzeit und Hinweise zu Buchungen außerhalb des Zeitraums.

### Behoben

- KI: Ein neuer Chat entfernt nun auch abgeschlossene Geschäftspartner-Reviews vollständig aus der Ansicht.

## [2.9.9] - 2026-07-18

### Hinzugefügt

- Mitglieder: Die Empfänger eines Einladungs-Batches können vor dem Versand in einer eigenen Liste geprüft werden.
- Rechnungserfassung: Einzelrechnungen werden wie Batch-PDFs anhand des gespeicherten Belegs auf mögliche Duplikate geprüft.

### Geändert

- Buchungserfassung: Das Kompakt-Flyout ist für neue Profile die Standarddarstellung; vorhandene Einstellungen bleiben erhalten.
- Buchungs-Flyout: Budget- und Zweckbindungszeilen verwenden einheitliche Feldhöhen, und bei Nettobeträgen steht die USt-Auswahl in derselben Zeile.
- Rechnungserfassung: Tag-Badges und Tag-Vorschläge sind kompakter dargestellt.
- Bankimport: „Ohne Buchung erledigen“ verwendet einen eigenen Bestätigungsdialog mit optionalem Prüfhinweis.

## [2.9.8] - 2026-07-16

### Geändert

- KI-Rechnungserfassung: Die direkte KI-Auslesung verwendet bei aktivem Docling nun denselben lokalen Dokumenttext als zusätzliche Evidenz wie der Rechnungsbatch.

### Behoben

- KI-Rechnungsbatch: Laufende Auswertungen können über das beim Darüberfahren sichtbare × verworfen werden; verspätete KI-Ergebnisse werden danach nicht gespeichert.

## [2.9.7] - 2026-07-14

### Hinzugefügt

- KI: Mittwald AI Hosting kann als OpenAI-kompatibler Anbieter mit den verfügbaren OCR-, Qwen-, Mistral- und gpt-oss-Modellen verwendet werden.

### Geändert

- KI-Rechnungsbatch: Mittwald-PDFs werden mit GLM-OCR extrahiert und danach von Qwen für den Buchungsentwurf bewertet.

### Behoben

- KI-Rechnungsbatch: Qwen erhält keine nicht unterstützten PDF-Inputs mehr; strukturierte Entwürfe tolerieren unvollständige Modellfelder und hängende Anfragen laufen kontrolliert ab.

## [2.9.6] - 2026-07-14

### Geändert

- Tastaturbefehle: „Gehe zu …“ wird nun mit `Alt` statt mit der Leertaste geöffnet.
- Oberfläche: Der Maximieren-Button zeigt bei maximiertem Fenster ein separates Wiederherstellen-Icon mit klarerem Abstand der überlappenden Quadrate.

### Behoben

- Tastaturbefehle: „Gehe zu …“ bleibt funktionsfähig, wenn der Navigationspunkt „KI“ eingeblendet ist.

## [2.9.5] - 2026-07-14

### Hinzugefügt

- Buchungsjournal: Einnahmen und Ausgaben öffnen auf Klick eine Liste der letzten zehn passenden Buchungen; ein Doppelklick öffnet die Buchungsdetails.

### Geändert

- Buchungsjournal: Offene Buchungsreiter liegen platzsparend in der Paginierungsleiste. Die Aktionsspalte und ihre Bearbeiten-Schaltflächen sind kompakter und besitzen einen farbigen Hover-Zustand.
- Buchungserfassung: Die Kopf-Aktionen für neuen Reiter, Erweitern und Schließen haben klare Hover- und Fokuszustände.
- Reports: Zeitraum, Filter, Tätigkeitsbericht und Export sind als gemeinsame Aktionsgruppe umrahmt.

### Behoben

- Buchungsjournal: Die Einnahmen-/Ausgaben-Popover behalten bei Ladewechseln eine konstante Hook-Reihenfolge und positionieren sich direkt unter der jeweiligen Summenkachel.

## [2.9.4] - 2026-07-13

### Hinzugefügt

- Buchungserfassung: Der steuerliche Bereich im kompakten Flyout besitzt eine kurze Erklärung per Info-Tooltip.

### Geändert

- Performance: Große Dateioperationen für Exporte, Backups, Anhänge, Speicherortwechsel und Rechnungs-Scans laufen asynchron; Datei-Hashes werden nicht mehr über synchrone Komplettlesevorgänge berechnet.
- Performance: Das Dashboard lädt seine zentralen Kennzahlen gebündelt als gecachten Snapshot. Beitragsfälligkeiten werden dabei pro Aufruf gesammelt statt je Mitglied einzeln abgefragt.
- Buchungserfassung und Verbindlichkeiten: Zahlungskonten werden mit ihrer hinterlegten Farbe und nur mit der Kontobezeichnung angezeigt.
- Budgets und Zweckbindungen: Die Ansichten „Detail“ und „Kompakt“ verwenden die gleiche segmentierte Auswahl wie die Buchungserfassung.

### Behoben

- Oberfläche: Bei deaktiviertem Blur bleiben Fenster und Rahmen opak statt deutlich transparent.
- Buchungsjournal: Einnahmen-, Ausgaben-, Umbuchungs- und interne Buchungen erhalten in den Buchungsreitern passende Farbakzente.
- Buchungsdetails: Das Dialogfenster öffnet zentriert im App-Fenster.

## [2.9.2] - 2026-07-13

### Hinzugefügt

- Buchungserfassung: In den Einstellungen kann zwischen Dialog, kompaktem Flyout und eigenem Fenster gewählt werden. Das Flyout unterstützt Buchungsreiter sowie schrittweise einblendbare Angaben für Budget, Zweckbindung, Tags, Kommentare und Anhänge.
- Rechnungserfassung: Einzelrechnungen werden vor der Erkennung über ein eigenes Upload-Flyout abgelegt oder ausgewählt.

### Geändert

- Buchungserfassung: Das kompakte Flyout ist dichter gestaltet; Betrags- und Tagfelder folgen nun der Feldhöhe der übrigen Eingaben, und Konten erscheinen in ihrer hinterlegten Farbe.
- Buchungserfassung: Das Flyout wird mit der App geladen, damit beim ersten Öffnen kein sichtbarer Ladewechsel entsteht.

### Behoben

- Buchungserfassung: Die Kopf-Aktionen zum Erweitern und Schließen reagieren wieder unmittelbar auf den sichtbaren Icons.
- Einstellungen: Die Auswahl des Buchungslayouts hat nun einen sauber umlaufenden Rahmen.
- Oberfläche: Kontraste von KI-Rechnungsentwürfen und der Einnahmen-/Ausgabenbilanz sind in hellen und dunklen Themes besser lesbar.

## [2.9.1] - 2026-07-12

### Hinzugefügt

- Daten/Docling: Eine vorhandene lokale Docling-Installation kann geprüft und optional aktiviert werden; Installation und Modelle werden nicht automatisch heruntergeladen.
- Rechnungserfassung: Docling übernimmt bei Scans oder PDFs ohne brauchbare Textschicht lokal OCR und Dokumentlayoutanalyse.
- KI-Rechnungsbatch: Docling kann strukturierte lokale Texte als zusätzliche KI-Evidenz liefern oder ohne API-Key konservative Grundentwürfe vorbereiten.

### Geändert

- Daten: Docling besitzt einen eigenen Unterpunkt neben Speicher, Import und Updates mit Status, Version, Laufzeit und Installationshilfe.
- Rechnungserfassung: Digitale PDFs mit guter Textschicht verwenden weiterhin den schnellen PDF.js-Pfad; Docling läuft nur als OCR-Fallback.
- KI-Rechnungsbatch: Bereits vorbefüllte KI-Entwürfe starten beim Öffnen des Reviews keinen erneuten Docling-Lauf.

### Behoben

- Docling: Windows-Installationen außerhalb des `PATH`, etwa unter `AppData\\Local\\Programs\\Python`, werden zuverlässig erkannt.
- Docling: Markdown-Kommentare, Bildmarker und Formatierungszeichen werden vor der lokalen Rechnungsfelderkennung entfernt.
- Docling: Das Status-Badge „Nicht installiert“ besitzt in dunklen und transparenten Designs ausreichend Kontrast.

## [2.9.0] - 2026-07-12

### Hinzugefügt

- KI-Rechnungsbatch: Mehrseitige Scanpakete mit mehreren Rechnungen werden vor der Buchungsanalyse seitenweise klassifiziert und in eigenständige Rechnungsentwürfe aufgeteilt.
- KI-Rechnungsbatch: Erkannte Einzelrechnungen zeigen ihre Seitenspanne und Gruppierungssicherheit; unsichere Grenzen werden ausdrücklich zur Prüfung markiert.
- KI-Rechnungsbatch: Bis zu 50 Seiten eines Scanpakets können vollständig, lückenlos und ohne doppelte Seiten gruppiert werden.

### Geändert

- KI-Rechnungsbatch: Duplikate werden nach der Aufteilung pro erkannter Einzelrechnung geprüft; die ursprüngliche PDF bleibt erhalten, bis alle Teilrechnungen gebucht oder verworfen wurden.
- Rechnungserfassung: Dokument- und Datenkopf sind dezent farblich abgehoben; der Bereich „Erkannte Daten“ besitzt mehr Innenabstand.
- Qualitätssicherung: Electron-E2E-Tests laufen wegen des anwendungsweiten Single-Instance-Zustands deterministisch in einem Worker und mit einer frischen App-Instanz pro Smoke-Test.

### Behoben

- KI-Rechnungsbatch: Ungültige KI-Gruppierungen mit fehlenden, doppelten oder nicht fortlaufenden Seiten werden abgelehnt, statt unbemerkt falsche Teilrechnungen zu erzeugen.
- E2E: Start- und Tooltip-Prüfungen verwenden stabile, barrierefreie Bereitschafts- und Fokusbedingungen.

## [2.8.7] - 2026-07-12

### Hinzugefügt

- KI-Einstellungen: Systemproxy, direkte Verbindung oder ein manueller HTTP-, HTTPS- beziehungsweise SOCKS-Proxy können gezielt für KI-Anfragen gewählt werden.
- KI-Einstellungen: Der Verbindungstest zeigt die aufgelöste Route und verständliche Hinweise bei Proxy-, Firewall-, DNS-, Zertifikats- und API-Fehlern.

### Geändert

- KI-Anfragen verwenden eine isolierte Electron-Netzwerksitzung und damit im Systemmodus den Proxy-, PAC- und Zertifikatsspeicher des Betriebssystems.

### Behoben

- CI: Der Buchungsdialog-E2E-Test berücksichtigt sowohl nebeneinanderliegende als auch responsive untereinander angeordnete Kommentar- und Anhangsbereiche.

## [2.8.6] - 2026-07-12

### Hinzugefügt

- Rechnungsjournal: Mehrere PDF-Rechnungen können über einen Batch-Upload oder den vereinsbezogenen `Submit`-Ordner im Hintergrund durch die konfigurierte KI vorbereitet werden.
- Rechnungsjournal: Ein Flyout zeigt wartende, laufende, prüfbereite und fehlgeschlagene Rechnungsentwürfe; fertige Vorschläge lassen sich im bestehenden Rechnungs- und Buchungsdialog prüfen.
- Rechnungsjournal: Inhaltsbasierte Duplikaterkennung hält bereits als Buchungsanhang gespeicherte PDFs an und erlaubt Verwerfen oder eine bewusste erneute KI-Analyse.

### Geändert

- Rechnungsjournal: Der Rechnungsbutton besitzt getrennte Aktionen für Einzel- und Batch-Erfassung sowie direkten Zugriff auf den `Submit`-Ordner.
- Buchungsdialog: Anhangsaktionen werden als dezente Icons erst bei Hover oder Tastaturfokus eingeblendet.
- Buchungsjournal: Offene Rechnungs-Tabs verwenden eine kompakte Beschreibung als Betreff, sobald diese verfügbar ist.

### Behoben

- Rechnungsjournal: Bereits wartende Batch-Einträge werden erneut auf gespeicherte Duplikate geprüft und nicht unbeabsichtigt automatisch analysiert.
- Rechnungsjournal: Identische, erneut ausgewählte PDFs werden im `Submit`-Ordner wiederverwendet, statt künstliche `(2)`-Kopien anzulegen.
- Rechnungsjournal: Duplikat- und Queue-Benachrichtigungen bleiben bei unterschiedlich gestarteten Electron-Prozessen rückwärtskompatibel und verursachen keinen Toast-Fehler.
- Buchungsdialog: Lange Kommentarvorschauen bleiben innerhalb der vorgesehenen Spalte und überlagern den Anhangsbereich nicht.

## [2.7.1] - 2026-07-08

### Hinzugefügt

- Buchungsjournal: Die Suche findet Buchungen jetzt auch über Datumsbegriffe wie `26. Juni`, `26.06.2026`, `Juni` oder `Juni 2026`.

### Verbessert

- Buchungsjournal: Beschreibungen nutzen den verfügbaren Tabellenplatz besser und werden erst nach bis zu zwei Zeilen gekürzt.
- Verbindlichkeiten: Aktionsmenüs in Details öffnen außerhalb des Modal-Layouts, ohne den Inhalt zu verschieben.
- Verbindlichkeiten: Die Tabelle erhält bei geringer Fensterbreite einen horizontalen Scrollbereich.

## [2.7.0] - 2026-07-08

### Geändert

- Darstellung: Niko BG erscheint als eigenes Hintergrundbild in den Einstellungen und im Setup-Assistenten.
- Darstellung: Das Merle-Beckord-Easter-Egg setzt Niko BG nur noch initial, danach kann der Hintergrund frei gewechselt werden.

## [2.6.6] - 2026-07-08

### Hinzugefügt

- Darstellung: Kleines Easter Egg fuer den Kassier-Namen Merle Beckord mit eigenem Hintergrundbild.

## [2.6.5] - 2026-07-08

### Geändert

- Bankimport: CAMT-/CSV-Texte werden bereinigt, Gegenpartei und Zweck werden in Vorschau und Buchungsbeschreibung nachvollziehbarer angezeigt.
- KI: VereinI denkt bei Agent-Aufgaben stärker aus Kassier-Sicht und weicht bei fehlenden Tools nicht mehr auf fachlich riskante Ersatzaktionen aus.
- KI: Bankbelege können als eigener Agent-Review mit bestehenden Buchungen verknüpft werden, ohne Storno- oder Ersatzbuchung.

### Behoben

- Bankimport: Umlaute aus CAMT-Dateien mit abweichendem Encoding werden korrekt dekodiert.
- Bankimport: IBANs aus Verwendungszwecken werden aus Beschreibungstexten entfernt, bleiben aber als Gegenkonto-IBAN erhalten.
- KI: Reine Bankbeleg-Verknüpfungen werden nicht mehr als Storno-/Ersatzbuchungs-Review vorgeschlagen.

## [2.6.2] - 2026-07-07

### Geändert

- KI: Buchungs-Reviews unterstützen jetzt mehrere Budget-Zuordnungen auf einer einzelnen Buchung, inklusive Teilbeträgen.
- Buchungsjournal: Der schwebende `+ Buchung`-Button zieht am Tabellenende animiert nach links, damit rechte Betragswerte sichtbar bleiben.

### Behoben

- KI: Budget- und Zweckbindungszuordnungen aus Agent-Reviews werden mit dem vollen Bruttobetrag bzw. den angegebenen Teilbeträgen übernommen.
- Buchungen: Legacy-Zuordnungen ohne moderne Mehrfachzeile werden in Details, Bearbeiten-Dialog, Tabellen-Badges und Hover-Auswertungen wieder mit Betrag angezeigt.
- Buchungsjournal: Hover-Auswertungen für Budget, Zweckbindung, Tags und Zahlungskonten werden nach Datenänderungen neu geladen.

## [2.6.1] - 2026-07-07

### Geändert

- KI: Bereits vorhandene Buchungen können jetzt als Review gesammelt mit Mitgliedsbeiträgen verknüpft werden, statt nur neue Beitragsbuchungen vorzuschlagen.
- KI: Geöffnete Agent-Buchungsentwürfe zeigen nach dem Speichern im Chat jetzt sichtbar an, dass die Buchung bereits erstellt wurde.

### Behoben

- Updates: Der Sprung aus dem Update-Hinweis öffnet nun zuverlässig die Einstellungen direkt im Bereich `Updates` statt gelegentlich in `Darstellung` zu landen.

## [2.4.0] - 2026-07-05

### Hinzugefügt

- KI: Neuer OpenAI-gestützter Assistent mit Chatoberfläche, Anhängen, Verlauf, Einstellungen und Review-Pipeline.
- KI: Buchungsvorschläge aus Belegen, Excel-Dateien und Bankimporten können vorbereitet und nach Prüfung übernommen werden.
- KI: VereinO-Datenkontext für Mitglieder, Buchungen, Tags, Kategorien, Zahlungskonten und Reports ergänzt.

### Geändert

- Navigation: Der KI-Reiter ist als Modul verfügbar, aber bei neuen Installationen standardmäßig nicht sichtbar.

## [2.3.6] - 2026-07-04

### Geändert

- Baseline-Release vor der OpenAI-KI-Integration mit aktuellem Arbeitsstand.

## [2.3.5] - 2026-07-01

### Behoben

- Buchungsjournal: Die Zusammenfassung für Einnahmen, Ausgaben und Überschuss/Defizit wird bei Zahlweg- und Kontofiltern jetzt korrekt neu berechnet.

## [2.3.4] - 2026-06-30

### Geändert

- Budgets und Zweckbindungen: Kompaktkarten blenden leere Budgets und Zeiträume sauber aus und zeigen ohne Budget stattdessen Einnahmen/Ausgaben bzw. Zugewiesen/Verbraucht.
- Dashboard: Letzte Aktivitäten beschreiben Budget-/Zweckbindungszuweisungen und Bankverknüpfungen deutlich verständlicher, inklusive passender Icons und direkter Belegsprünge bei verknüpften Bankumsätzen.

## [2.3.3] - 2026-06-29

### Hinzugefügt

- Navigation: Bankimport zeigt ein Zahlenbadge für offene Bankbelege.
- Einrichtung: Setup-Assistent um neue Schritte für Darstellung, Workflow, Buchungsansicht, Tags und Backup erweitert.
- Budgets und Zweckbindungen: Karten können zwischen Detail- und Kompaktansicht umgeschaltet werden.
- Budgets und Zweckbindungen: Verwaltungstabellen zeigen eingeklappt maximal fünf Einträge und aufgeklappt 10er-Pagination.

### Geändert

- Dashboard: Liniendiagramme werden bei Vollbild kompakter angeordnet; Einnahmen vs. Ausgaben bleibt als eigene Kachel sichtbar.
- Darstellung: Kontrast der Umschaltbuttons in dunklen und hellen Themes verbessert.

## [2.1.5] - 2026-06-25

### Hinzugefügt

- Import: Neuer Assistent mit Vorabvalidierung, Entwurfsansicht, Problemfilter und bearbeitbarer Importtabelle.
- Import: Regeln für Textmuster, Batch-Zuweisungen und Duplikat-Entscheidungen im Entwurf ergänzt.

### Geändert

- Import: Konten, Budgets und Zweckbindungen werden in der Entwurfstabelle jetzt als echte Dropdown-Auswahl aus VereinO angeboten.

### Behoben

- Import: Wenn neue IPC-Funktionen nach einem Update noch nicht im laufenden Fenster verfügbar sind, zeigt VereinO jetzt eine klare Neustart-Meldung statt still zu scheitern.

## [2.1.4] - 2026-06-25

### Hinzugefügt

- Import: Buchungsvorlagen enthalten jetzt vorhandene Zahlwege, Budgets, Zweckbindungen und Tags als auswählbare Listen.
- Import: Buchungen können als bearbeitbare Excel-Datei exportiert und mit Buchungs-ID/Belegnummer wieder aktualisiert werden.

### Behoben

- Import: Zahlungswege aus Vorlagen und Testdateien werden beim Import korrekt übernommen.
- Import: Datenbanken mit alten Fremdschlüsselreferenzen auf `vouchers_old` werden vor dem Import repariert.
- Darstellung: Der Schließen-Button in Buchungsdetails bleibt in hellen Themes kontrastreich.
- Tabelle: Die Spalte `Art` wird bei aktivem Storno-Modus nicht mehr als konfigurierbare Journalspalte angeboten.

## [2.0.7] - 2026-06-24

### Hinzugefügt

- Einstellungen: Updates sind jetzt über einen eigenen Reiter erreichbar.
- Buchungsdetails: Vorhandene Anhänge werden angezeigt und öffnen per Klick direkt den zugehörigen Beleg.

### Geändert

- Fensterlayout: Die Mindestbreite wurde erhöht und die Kopfzeile, Fenstersteuerung sowie Einstellungsreiter für 50/50-Fenstersnap optimiert.

### Behoben

- Buchungen und Einreichungen: Tabellen bleiben bei minimaler Fensterbreite vollständig über horizontale Scrollleisten bedienbar.

## [1.9.8] - 2026-06-23

### Hinzugefügt

- Zahlwege: Eigene Zahlungswege wie Bankkonten, PayPal oder Karten lassen sich jetzt separat verwalten, einfärben und Buchungen direkt zuweisen.
- Buchungsjournal: Hover-Übersichten für Zahlwege zeigen Einnahmen, Ausgaben, Saldo, Gesamtbetrag und Buchungsanzahl; ein Klick auf den Zahlweg aktiviert direkt den passenden Filter.

### Geändert

- Auswertungen und Exporte: Berichte, Dashboard-Zusammenfassungen sowie PDF/XLS-Ausgaben verwenden jetzt konsequent die tatsächlichen Zahlwege statt nur `Bar` und `Bank`.
- Einstellungen: Der separate Kontrastmodus für Bildhintergründe entfällt, weil der Glaseffekt dieselbe Aufgabe ohne zusätzliche Option abdeckt.

### Behoben

- Datenbank: Neue Organisationen erhalten Zahlungsweg-Tabellen und zugehoerige Buchungsspalten jetzt auch bei frischen Datenbanken vollstaendig, ohne nachtraegliche Schemafehler.
- Fensterverhalten: Abgedockte Buchungsfenster werden beim Schliessen des Hauptfensters sauber mit beendet.

## [1.9.7] - 2026-06-21

### Hinzugefügt

- Darstellung: Optionaler Kontrastmodus für Bildhintergründe verbessert die Lesbarkeit von Karten, Tabellen und farbigen Buchungsbeträgen.
- Buchungen: Hover-Details für Storno-Verknüpfungen sowie ein Klickfilter für Original- und Gegenbuchung ergänzt.
- Updates: Beim Start wird nach verfügbaren Versionen gesucht und zehn Sekunden lang ein Hinweis mit direktem Sprung zu den Einstellungen angezeigt.

### Geändert

- Buchungen: Bei geringer Fensterhöhe scrollt nur noch der Tabellenbereich; Suche, Summenübersicht, Pagination und Tabellenkopf bleiben sichtbar.
- Buchungsfenster: Position und Größe externer Buchungsfenster werden bildschirmübergreifend gespeichert.

### Behoben

- Buchungen: Bearbeitungsreiter öffnen ein manuell geschlossenes externes Buchungsfenster wieder zuverlässig.
- Buchungen: Der globale Filter-Reset entfernt auch den Filter „Original + Storno“.
- Buchungen: Storno-Badges verwenden die kompakte Größe der übrigen Tags und Kategorien.

## [1.9.5] - 2026-06-19

### Hinzugefügt

- Buchungen: Option "Bearbeitungen als Reiter" ergänzt, damit mehrere geöffnete Buchungen im Hauptfenster parallel bearbeitet werden können.

### Geändert

- Einstellungen: Bereich "Navigation & Layout" klarer gruppiert und Toggle-Erklärungen direkt an den jeweiligen Optionen ergänzt.
- Buchungen: Offene Buchungsentwürfe und Bearbeitungen teilen sich eine gemeinsame Reiterleiste mit getrennten Kennzeichnungen.

### Behoben

- Buchungen: Bearbeitungsreiter bleiben beim Schließen des Bearbeitungsmodals erhalten und fokussieren abgedockte Buchungen wieder korrekt.

## [1.9.4] - 2026-06-19

### Hinzugefügt

- Buchungen: Storno-Funktion für Korrekturbuchungen ergänzt, inklusive Statusanzeige für Storno- und stornierte Buchungen.
- Exporte und Berichte: Storno-Status in Journal-, Jahresabschluss-, Kassier- und Fiskalberichten sichtbar gemacht.

### Geändert

- Buchungen: Neuinstallationen verwenden standardmäßig Storno statt endgültigem Löschen.
- Buchungen: Updates behalten die Ausnahmeregel "Buchungen endgültig löschen" automatisch aktiv, solange die Einstellung vorher noch nicht gesetzt war.
- Einstellungen: Hinweistext zum Löschmodus präzisiert, damit Neuinstallation und Update-Verhalten klar unterscheidbar sind.

### Behoben

- Buchungen: Storno-Buchungen werden vor erneutem Storno, Bearbeitung und endgültigem Löschen geschützt.
- Buchungen: Referenzen zwischen Originalbuchung und Storno bleiben in Tabellen, Modalen und Exporten nachvollziehbar.

## [1.9.2] – 2026-06-17

### Hinzugefügt

- Einreichungen: Export einer Webformular-Katalogdatei mit Organisation, Budgets, Zweckbindungen und Tags.
- Submission Web: Import der Katalogdatei und Auswahl von Budget, Zweckbindung und Tags pro Einreichung.

### Geändert

- Einreichungen: Import und Review übernehmen vorgeschlagene Kategorien aus dem Webformular als Vorauswahl.
- Submission Web: JSON-Export auf Version `1.1` erweitert und Dokumentation für HTTP/HTTPS-Testbetrieb ergänzt.

## [1.9.1] – 2026-06-17

### Hinzugefügt

- Buchungen: Buchungsreiter (Booking Draft Tabs) hinzugefügt, damit mehrere Buchungsentwürfe parallel geöffnet und wieder aufgenommen werden können.
- Tastatur-Shortcuts: `Alt`-Overlay auf Verbindlichkeiten- und Mitglieder-Modale erweitert.
- Tastatur-Shortcuts: `Alt+Q` für „+ Neu“ in Verbindlichkeiten und Mitglieder ergänzt.

### Geändert

- Buchungen: Shortcut-Badges für Suche, Zeitraum, Filter, Spalten und Batch-Zuordnung werden beim ersten Laden der Buchungsansicht zuverlässig registriert.

### Behoben

- Verbindlichkeiten: Renderer-Crash beim Wechsel in den Verbindlichkeiten-Reiter behoben.
- Buchungen: Tag-Hover zeigt lokale Fallback-Werte und bleibt im Dev-Build nicht mehr dauerhaft auf „Lädt…“ hängen.
- Tastatur-Shortcuts: Stabilere Registrierung der Buchungs-Toolbar-Shortcuts nach Seitenwechseln und Filteränderungen.

## [1.8.4] – 2026-03-01

### Hinzugefügt

- Kassierbericht: Option „Auswertung nach Tags“ als eigenständige, konsolidierte Sektion (Summen für Einnahmen/Ausgaben/Saldo je Tag)
- Kassierbericht: Optionale Tags-Spalte in der Einzelbuchungsliste (Anhang)
- Buchungsmodal: IN/OUT-Buttons mit visuellen +/− Kennzeichnungen
- Buchungsmodal: Nutzungsbasierte Standardwerte (Art, Zahlweg, Brutto/Netto) anhand Benutzergewohnheiten

### Geändert

- Dashboard: Budgets, Zweckbindungen und Sphärenanteile reagieren nun auf den gewählten Zeitraumfilter (Monat/Jahr/3 Jahre/Gesamt)
- Dashboard: Zeitraumfilter visuell vom Zitatbereich abgesetzt (eigener Rahmen + Icon)
- Report-Export: Jahresauswahl verwendet nur tatsächlich verfügbare Buchungsjahre (inkl. aktuelles Jahr)

## [1.8.3] – 2026-02-28

### Hinzugefügt

- Report: Neuer Tab „Kassierbericht (Mitglieder)“ im Export-Dialog – erzeugt ein übersichtliches PDF für die Mitgliederversammlung mit Kassenstand (Bar/Bank), Einnahmen/Ausgaben, letzter Kassenprüfung, Sphären-Übersicht, Mitglieder-Statistik, offenen Verbindlichkeiten, Zweckbindungen und Budgets
- Kassierbericht: Sektionen ohne Daten werden automatisch ausgeblendet für ein cleaneres PDF
- Kassierbericht: Einzelbuchungs-Auflistung optional als Anhang mit eigenem Zeitraum und Sortierung

### Behoben

- Kassierbericht: Seitenumbrüche verhindern Schnitte mitten in Tabellen, KPI-Karten und Sektionen

## [1.8.2] – 2026-02-27

### Geändert

- Kassenprüfung: Soll-Bestand wird bis Stichtag über den gesamten Buchungszeitraum berechnet (nicht nur seit Jahresbeginn)
- Journal: Überschuss-Tooltip zeigt zusätzlich Bar- und Bank-Aufschlüsselung

### Behoben

- Kassenprüfung: Historie-Erfassung nach Ausgleichsbuchung wiederhergestellt (IPC-/Preload-Verdrahtung für `cashChecks`)
- Journal: Bar-/Bank-Werte im Überschuss-Tooltip berücksichtigen nun Transfers (BAR↔BANK) korrekt

## [1.8.1] – 2026-02-26

### Geändert

- UI: Layout-Anpassungen und Zahlungs-Badge-Updates übernommen

### Behoben

- Journal: Brutto/Netto-Betragsmodus wird beim Bearbeiten korrekt gespeichert

## [1.8.0] – 2026-02-24

### Behoben

- Organisationslöschung stabilisiert, Übertragungsberichte und Filter-Dropdown-UX verbessert
- Journal: Transfers werden bei Zahlweg-Filter korrekt berücksichtigt

## [1.7.5] – 2026-02-23

### Behoben

- Datenbank: Fehlende cash_checks- und member_advances-Schemata repariert

## [1.7.2] – 2026-02-19

### Geändert

- Spenden: Unterschreiber ist nun editierbar, mehr Platz für Unterschrift

## [1.7.0] – 2026-02-18

### Behoben

- Budget-Filter-Label und Legacy-Budget-Schema-Migration repariert

## [1.6.6] – 2026-02-17

### Hinzugefügt

- Spenden: Quittungs-Flow, verbessertes Modal-UX und Integration des Org-Logos

## [1.6.5] – 2026-02-14

### Geändert

- Diverse Workspace-Anpassungen übernommen

### Behoben

- UI-Änderungen im Mitglieder-Modal

## Ältere Versionen

Frühere Änderungen sind im Git-Verlauf dokumentiert.
