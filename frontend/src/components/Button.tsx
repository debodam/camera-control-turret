export function Button({ primary = false, children }: { primary?: boolean; children: string }) {
  return (
    <button type="button" className={primary ? "button button-primary" : "button"}>
      {children}
    </button>
  );
}
