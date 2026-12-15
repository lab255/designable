/** Reserve both translations without adding the inactive text to the accessible name. */
export function StableLabel({ children, alternate }: { children: string; alternate: string }) {
  return (
    <span className="able-StableLabel">
      <span aria-hidden="true" data-label={alternate} />
      <span>{children}</span>
    </span>
  );
}
