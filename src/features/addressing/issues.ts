import type { AddressIssue } from "../../domain/addressing";

/** French source sentences; callers translate the fixed part with t(). */
export function issueParts(issue: AddressIssue): [string, string] {
  if (issue.kind === "invalid-ip") return ["Adresse IP invalide", ""];
  if (issue.kind === "invalid-mask") return ["Masque invalide", ""];
  if (issue.kind === "invalid-ipv6") return ["Adresse IPv6 invalide", ""];
  if (issue.kind === "duplicate") return ["IP en double avec", issue.others.join(", ")];
  return [issue.vlan ? "Hors du sous-réseau du VLAN" : "Hors du sous-réseau", issue.vlan ? `${issue.vlan} (${issue.subnet})` : issue.subnet];
}
