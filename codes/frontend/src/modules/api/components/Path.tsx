// An address as it is written, its open parts in a colour of their own.
export const Method = ({ name }: { name: string }) => <span className={`method ${name.toLowerCase()}`}>{name}</span>

export const Path = ({ path }: { path: string }) => (
  <code className="address-path">
    {path
      .split(/(\{\w+\})/)
      .map((piece, at) =>
        piece.startsWith('{') ? (
          <i key={at}>{piece}</i>
        ) : (
          piece.split('/').map((step, part) => (part ? [<wbr key={`${at}.${part}`} />, `/${step}`] : step))
        ),
      )}
  </code>
)
