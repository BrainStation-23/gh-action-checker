// A deadline as a calendar file, with a reminder a day before. Made in the browser, sent nowhere.
import { saveBlob } from '@/lib/files/save'

const FOLD = 60

/** Text the way RFC 5545 wants it: escaped, and no line too long. */
function line(name: string, text: string): string {
  const said = [...`${name}:${text.replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n')}`]
  const parts = Array.from({ length: Math.ceil(said.length / FOLD) }, (_, at) => said.slice(at * FOLD, (at + 1) * FOLD).join(''))
  return parts.join('\r\n ')
}
const stamp = (moment: Date) => moment.toISOString().replace(/[-:]|\.\d+/g, '')

export function saveDeadline(title: string, moment: string, parts: readonly string[]): void {
  const due = stamp(new Date(moment))
  const file = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//repo-checker//deadline//EN',
    'BEGIN:VEVENT',
    line('UID', `${due}-${crypto.getRandomValues(new Uint32Array(2)).join('')}`),
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${due}`,
    `DTEND:${due}`,
    line('SUMMARY', title),
    line('DESCRIPTION', parts.join('\n')),
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'TRIGGER:-P1D',
    line('DESCRIPTION', title),
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n')
  saveBlob(new Blob([`${file}\r\n`], { type: 'text/calendar;charset=utf-8' }), 'deadline.ics')
}
