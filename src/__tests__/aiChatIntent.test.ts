import { routeTextType } from '../renderer/views/AI/aiPromptIntents'
import { typeLabel } from '../renderer/views/AI/aiText'

describe('chat and explicit writing requests', () => {
  it.each([
    'Welche Tags und Kategorien haben wir angelegt?',
    'Welche Tags könnten wir noch anlegen um die Buchungen gut zu clustern?',
    'Kannst du mir anzeigen, wie die Kategorien und Tags controllingweise derzeit dastehen?',
    'Wie hoch ist der Saldo?',
    'Erstelle eine Übersicht über unsere Einnahmen und Ausgaben.',
    'Welche Mitglieder sind neu?',
    'Was steht im Jahresbericht?',
    'Wie erstelle ich einen Bericht?',
    'Kannst du den Kassenbericht erklären?',
    'Kannst du mir erklären, wie ich einen Bericht schreiben kann?',
    'Erstelle eine Tabelle für den Jahresbericht.',
    'Bitte keinen Bericht schreiben.',
    'Schreibe mir keinen Bericht, ich möchte nur die Zahlen.',
    'Welcher Tag ist heute?',
    'Und im Vorjahr?',
    ''
  ])('keeps "%s" conversational', prompt => {
    expect(typeLabel(routeTextType(prompt))).toBe('KI-Antwort')
  })

  it.each([
    'Schreibe einen Bericht über die Einnahmen.',
    'Kannst du mir bitte einen kurzen Kassenbericht erstellen?',
    'Könntest du daraus einen Bericht formulieren?',
    'Erstelle den Jahresbericht 2026 ohne Anrede.',
    'Bitte einen Berichtstext für die Mitgliederversammlung.',
    'Mach daraus einen Finanzbericht.'
  ])('recognizes "%s" as a report request', prompt => {
    expect(routeTextType(prompt)).toBe('REPORT_TEXT')
  })

  it.each([
    'Schreibe eine Einladung zum Sommerfest.',
    'Formuliere eine E-Mail zum Kassenbericht.',
    'Kannst du eine Nachricht an die Mitglieder schreiben?'
  ])('recognizes "%s" as correspondence', prompt => {
    expect(routeTextType(prompt)).toBe('MEMBER_TEXT')
  })
})
