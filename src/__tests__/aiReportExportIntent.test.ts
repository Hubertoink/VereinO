import { wantsReportExport } from '../renderer/views/AI/aiPromptIntents'

describe('report export requires a current file request', () => {
  it.each([
    'Kannst du mir in einer Tabelle alle Budgets und deren zugehörigen Buchungen ausgeben?',
    'Erstelle eine Tabelle aller Budgets und Buchungen.',
    'Erstelle einen Controllingbericht für die letzten drei Monate.',
    'Was sticht bei den Ausgaben heraus?',
    'Und die Kennzahlen für August?',
    'Zeige mir den Bericht für einen anderen Zeitraum.',
    'Erstelle die Übersicht ohne PDF.',
    'Bitte keine Datei exportieren, nur im Chat anzeigen.',
    'Welche Tags und Kategorien verwenden wir am häufigsten?',
    'Welche Tags standen in der letzten PDF?',
    'Die vorige Liste wurde als PDF erstellt. Welche Kategorien sind am häufigsten?',
    'Wie kann ich diese Liste als PDF speichern?',
    'Warum wurde meine Antwort als PDF gespeichert?'
  ])('keeps a chat/read request free of exports: %s', (prompt) => {
    expect(wantsReportExport(prompt)).toBe(false)
  })

  it.each([
    'Exportiere den Controllingbericht für 2026.',
    'Exportiere die Buchungen als CSV.',
    'Erstelle einen Controllingbericht als PDF.',
    'Speichere den Bericht als PDF.',
    'Bitte als PDF speichern.',
    'PDF bitte',
    'Kann ich die Übersicht als PDF bekommen?',
    'Erstelle mir eine PDF mit unseren Tags und Kategorien.',
    'Kannst du mir eine PDF mit den häufigsten Tags erstellen?',
    'Exportiere die Tags.'
  ])('preserves explicit exports: %s', (prompt) => {
    expect(wantsReportExport(prompt)).toBe(true)
  })
})
