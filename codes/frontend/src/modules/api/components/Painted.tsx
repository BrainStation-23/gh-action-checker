// Code in the colours of its language, with a button that copies it.
import { CopyButton } from '@/components/ui/button'
import { CodeLines } from '@/components/ui/code-lines'

export const Painted = ({ text, grammar, label }: { text: string; grammar: string; label: string }) => (
  <div className="painted">
    <pre tabIndex={0}>
      <CodeLines text={text} grammar={grammar} />
    </pre>
    <CopyButton text={text} label={label} />
  </div>
)
