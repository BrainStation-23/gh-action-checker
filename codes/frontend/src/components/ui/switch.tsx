/** On or off, at once. The words beside it are its name: `labelledBy` is their id. */
export function Switch({
  on,
  onTurn,
  labelledBy,
  testid,
}: {
  on: boolean
  onTurn: (on: boolean) => void
  labelledBy: string
  testid: string
}) {
  return (
    <button
      type="button"
      role="switch"
      className="switch-key"
      aria-checked={on}
      aria-labelledby={labelledBy}
      data-testid={testid}
      onClick={() => {
        onTurn(!on)
      }}
    />
  )
}
