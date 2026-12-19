import { z } from "zod";

// Null means no saved scope, not "applies to everyone".
export const publishedApplicabilitySchema = z.object({
  departments: z.array(z.object({ id: z.uuid(), code: z.string().nullable(), name: z.string().nullable() })),
  roleCodes: z.array(z.enum(["ADMIN", "SECURITY_OFFICER", "EXECUTIVE", "EMPLOYEE"])),
  userGroups: z.array(z.string()), organizationalScope: z.string().nullable(),
  rationale: z.string(), referenceBasis: z.string(),
}).nullable().default(null);
export type PublishedApplicability = z.infer<typeof publishedApplicabilitySchema>;

export const policyRoles = [
  "ADMIN",
  "SECURITY_OFFICER",
  "EXECUTIVE",
  "EMPLOYEE",
] as const;

// Use the same limits as the API. Names like IT and it count as duplicates.
export const policyUserGroupsSchema = z.array(
  z.string().trim().min(1).max(100, "Each group name must not exceed 100 characters."),
).max(200, "Enter no more than 200 user groups.").refine(
  (names) => new Set(names.map((name) => name.toLowerCase())).size === names.length,
  "Remove duplicate group names before saving (names are case-insensitive).",
);

// Split names by commas and trim spaces. Keep duplicates so validation can report them.
export function parsePolicyUserGroups(text: string): string[] {
  return text.split(",").map((name) => name.trim()).filter(Boolean);
}

export const definePolicyApplicabilitySchema = z
  .object({
    departmentIds: z.array(z.uuid()).max(200),
    roleCodes: z.array(z.enum(policyRoles)).max(4),
    userGroups: policyUserGroupsSchema,
    organizationalScope: z.string().trim().max(2000).nullable(),
    rationale: z
      .string()
      .trim()
      .min(
        20,
        "Provide at least 20 characters explaining why this scope applies.",
      )
      .max(2000),
    referenceBasis: z
      .string()
      .trim()
      .min(5, "Provide the policy, standard, law, or business reference.")
      .max(2000),
  })
  .refine(
    (value) =>
      value.departmentIds.length > 0 ||
      value.roleCodes.length > 0 ||
      value.userGroups.length > 0 ||
      Boolean(value.organizationalScope),
    {
      message: "Select or describe at least one applicability scope.",
      path: ["organizationalScope"],
    },
  );

const applicabilityValueSchema = definePolicyApplicabilitySchema.safeExtend({
  // Allow older saved names to load. Check duplicates when saving.
  userGroups: z.array(z.string().trim().min(1).max(100)).max(200),
  definedByUserId: z.uuid(),
  definedAt: z.iso.datetime({ offset: true }),
  updatedAt: z.iso.datetime({ offset: true }),
});

export const policyApplicabilitySchema = z.object({
  policyId: z.uuid(),
  versionId: z.uuid(),
  policyCode: z.string(),
  title: z.string(),
  editable: z.boolean(),
  applicability: applicabilityValueSchema.nullable(),
  options: z.object({
    departments: z.array(
      z.object({ id: z.uuid(), code: z.string(), name: z.string() }),
    ),
    roles: z.array(z.enum(policyRoles)),
  }),
});

export type DefinePolicyApplicability = z.infer<
  typeof definePolicyApplicabilitySchema
>;
export type PolicyApplicability = z.infer<typeof policyApplicabilitySchema>;
