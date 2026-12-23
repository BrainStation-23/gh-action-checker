// A check's own words: what stands between backticks is a command or a name, and looks like one.
const CODE = /`([^`]+)`/

export const Coded = ({ children: text }: { children: string }) =>
  text.split(CODE).map((part, at) => (at % 2 ? <code key={at}>{part}</code> : part))
