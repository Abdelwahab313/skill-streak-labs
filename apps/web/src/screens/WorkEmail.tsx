/** Placeholder until T034 lands (after 006 T010). */
export function WorkEmail({ fromAccount = false }: { fromAccount?: boolean }) {
  return (
    <main data-testid="screen-workemail" data-from-account={fromAccount || undefined}>
      <h1>WorkEmail</h1>
    </main>
  );
}
