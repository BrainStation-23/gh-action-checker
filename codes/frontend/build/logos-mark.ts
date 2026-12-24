// A mark of what the logos look like now. It goes into their address, so a browser that kept an old one asks for the new one.
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

const LENGTH = 8

export function logosMark(folder: string): string {
  const mark = createHash('sha256')
  for (const name of readdirSync(folder, { recursive: true, encoding: 'utf8' }).sort()) {
    const file = join(folder, name)
    if (statSync(file).isFile()) mark.update(name).update(readFileSync(file))
  }
  return mark.digest('hex').slice(0, LENGTH)
}
