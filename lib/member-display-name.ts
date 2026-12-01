/** Returns an alias followed by the first word of a member's real name. */
export function formatMemberDisplayName(
  alias: string | null | undefined,
  realName: string | null | undefined
): string {
  const nickname = alias?.trim() ?? "";
  const firstName = realName?.trim().split(/\s+/)[0] ?? "";
  if (!firstName || firstName.toLocaleLowerCase() === nickname.toLocaleLowerCase()) {
    return nickname;
  }
  return `${nickname} (${firstName})`;
}
