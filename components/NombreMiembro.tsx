type Props = {
  alias: string;
  realName?: string | null;
};

export default function NombreMiembro({ alias, realName }: Props) {
  const legacyName = !realName?.trim()
    ? alias.trim().match(/^(.*)\s+\(([^()]*)\)$/)
    : null;
  const aliasMostrado = legacyName?.[1] ?? alias;
  const firstName = realName?.trim().split(/\s+/)[0] ?? legacyName?.[2];

  return (
    <>
      {aliasMostrado}
      {firstName && firstName.toLocaleLowerCase() !== aliasMostrado.trim().toLocaleLowerCase() && (
        <span className="text-[0.78em] font-semibold" style={{ color: "var(--gold)" }}>
          {" "}({firstName})
        </span>
      )}
    </>
  );
}
