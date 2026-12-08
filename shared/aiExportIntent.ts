import { normalizeLookup } from './textLookup'

/** A request for just one built-in report has no separate chat document to render. */
export function requestsSingleStandardReport(prompt: string): boolean {
  const text = normalizeLookup(prompt)
  const subject = /^(?:(?:bitte|exportiere?|erstelle?|erzeuge?|speichere?|mir|einen|den|einem|unseren) )*(?:controllingbericht|kassierbericht|kassenbericht|jahresabschluss|journalbericht)\b/.exec(text)
  if (!subject) return false
  // Only constrain unambiguous requests. Free-form or compound orders keep both export tools.
  return /^(?: (?:als|pdf|fur|fuer|das|jahr|geschaftsjahr|von|vom|bis|bitte|exportieren|speichern|\d+))*$/.test(text.slice(subject[0].length))
}

/** Only the current request can enable file creation in the chat. */
export function wantsReportExport(prompt: string): boolean {
  const text = normalizeLookup(prompt)
  const declinesFile = /\b(?:kein\w*|ohne|nicht als) (?:eine? )?(?:neues? |weitere[ns]? )?(?:pdf|csv|xlsx|excel|datei|export|download)\b|\b(?:nicht exportieren|nicht speichern|nur im chat)\b/
  const asksAboutExport = /^(?:wie (?:kann|konnte|soll|exportiere|speichere|erstelle) (?:ich|man)|(?:warum|wieso|weshalb) (?:hast|wird|wurde))\b/
  if (declinesFile.test(text) || asksAboutExport.test(text)) return false

  if (/^(?:bitte )?export\b|\b(?:exportiere|exportier)\b|\b(?:bitte|zum) (?:exportieren|download|herunterladen)\b|\bexportieren(?: bitte)?$/.test(text)) return true
  if (/\b(?:kannst|konntest|wurdest) du\b.*\b(?:exportieren|herunterladen)\b/.test(text)) return true
  const format = '(?:pdf|csv|xlsx|excel|datei)'
  if (new RegExp('\\bkann ich\\b.*\\b' + format + '\\b.*\\b(?:haben|bekommen|erhalten)\\b').test(text)) return true
  const asksToCreate = /\b(?:kannst|konntest|wurdest) du\b/.test(text) && /\b(?:erstellen|erzeugen|schicken|geben)\b/.test(text)
  if (asksToCreate && new RegExp('\\beine? ' + format + '\\b').test(text)) return true
  if (new RegExp('^(?:bitte )?' + format + '(?: bitte)?$').test(text)) return true
  const asFile = new RegExp('\\bals (?:eine? )?' + format + '\\b')
  if (asFile.test(text) && (
    /\b(?:gib|zeig|zeige|erstelle|erzeuge|schicke?|speichere?|ausgeben|speichern|bekommen|erhalten|herunterladen)\b/.test(text)
    || /(?:pdf|csv|xlsx|excel|datei)(?: bitte)?$/.test(text)
  )) return true
  const fileObject = '(?:(?:mir|uns|bitte|auch|noch|daraus|davon|eine?|einen|das|die|neue|neues) )*' + format + '\\b'
  return new RegExp('\\b(?:mache?|erstelle?|erzeuge?|speichere?|gib|schicke?|brauche|mochte|bitte) ' + fileObject).test(text)
    || new RegExp('\\b' + format + ' (?:erstellen|erzeugen|speichern|exportieren|herunterladen|bitte)\\b').test(text)
}
