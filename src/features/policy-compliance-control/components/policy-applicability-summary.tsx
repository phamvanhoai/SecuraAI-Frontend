import type { PublishedApplicability } from "../schemas/policy-applicability-schema";

const roles = {
  ADMIN: "Admin",
  SECURITY_OFFICER: "Security Officer",
  EXECUTIVE: "Executive",
  EMPLOYEE: "Employee",
};

// Show saved scope for reading only. This does not change who can read the policy.
export function PolicyApplicabilitySummary({
  value,
}: {
  value: PublishedApplicability | undefined;
}) {
  const fields = value
    ? [
        [
          "Departments",
          value.departments
            .map((department) =>
              department.name
                ? `${department.name}${department.code ? ` (${department.code})` : ""}`
                : `Unavailable department (${department.id})`,
            )
            .join(", "),
        ],
        ["Roles", value.roleCodes.map((role) => roles[role]).join(", ")],
        ["User groups", value.userGroups.join(", ")],
        ["Organizational scope", value.organizationalScope],
        ["Applicability rationale", value.rationale],
        ["Reference basis", value.referenceBasis],
      ]
    : [];
  return (
    <section aria-label="Policy applicability" className="space-y-3">
      <h4 className="border-border border-b pb-2 text-sm font-semibold">
        Applicability
      </h4>
      {value ? (
        <dl className="grid gap-4 text-sm sm:grid-cols-2">
          {fields.map(([label, content]) => (
            <div key={label} className="min-w-0">
              <dt className="text-muted text-xs font-medium">{label}</dt>
              <dd className="mt-1 break-words whitespace-pre-wrap">
                {content || "Not specified"}
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="text-muted text-sm">
          No applicability was recorded for this version.
        </p>
      )}
    </section>
  );
}
