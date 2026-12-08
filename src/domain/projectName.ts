export const PROJECT_NAME_MAX_LENGTH = 40;
/** Characters left from which the name's counter turns orange. */
const NEAR_LIMIT = 5;
/** How close a name is to the limit, for its counter ("12/40"): orange near it, red on it. */
export const nameCounterLevel = (length: number) =>
  length >= PROJECT_NAME_MAX_LENGTH ? "is-full" : length >= PROJECT_NAME_MAX_LENGTH - NEAR_LIMIT ? "is-near" : "";
/** Only applies to names entered by the user, not to imported projects. */
export function projectNameError(name: string): string | undefined {
  if (!name) return "Saisissez un nom de projet.";
  if (name.length > PROJECT_NAME_MAX_LENGTH) return "Le nom du projet est limité à 40 caractères.";
  if (!/^[A-Za-z0-9_-]+$/.test(name)) return "Utilisez uniquement des lettres (A–Z, a–z), chiffres, tirets (-) et underscores (_), sans espaces.";
}
