// ESLint: catches mistakes TypeScript does not (React hook rules, accessibility, unsafe
// patterns). Run it with `npm run lint`; the continuous integration runs it on every push.
import js from "@eslint/js";
import tseslint from "typescript-eslint";
import reactHooks from "eslint-plugin-react-hooks";
import jsxA11y from "eslint-plugin-jsx-a11y";
import globals from "globals";

export default tseslint.config(
  { ignores: ["dist/", "node_modules/", ".runtime/", "test-results/", "playwright-report/"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      // `const { removed, ...rest } = value` is the usual way to drop a field.
      "@typescript-eslint/no-unused-vars": ["error", { ignoreRestSiblings: true }],
    },
  },
  { files: ["public/**/*.js"], languageOptions: { globals: globals.browser } },
  {
    files: ["src/**/*.{ts,tsx}"],
    languageOptions: { globals: globals.browser },
    plugins: { "react-hooks": reactHooks, "jsx-a11y": jsxA11y },
    rules: {
      // The two classic hook rules. The other rules of eslint-plugin-react-hooks 7 prepare code
      // for the React Compiler (an automatic optimiser), which TopoFlow does not use.
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "warn",
      // A choice of this project, not a norm: a longer function is split into named pieces.
      "max-lines-per-function": ["error", { max: 300, skipBlankLines: true, skipComments: true }],
      ...jsxA11y.flatConfigs.recommended.rules,
      // Focus is moved on purpose when a dialog or an inline name editor opens.
      "jsx-a11y/no-autofocus": "off",
      // 3D views (role="application") and rack devices (role="group") are focusable widgets
      // with their own keyboard handling.
      "jsx-a11y/no-noninteractive-tabindex": [
        "error",
        { tags: [], roles: ["tabpanel", "application", "group"], allowExpressionValues: true },
      ],
    },
  },
  // The layers of src/ (see CLAUDE.md, « Architecture »): each one may only import the layers below.
  // app → features → shared, state → persistence → domain. domain/ stays free of React and the DOM.
  {
    files: ["src/domain/**"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [
        { group: ["react", "react-dom", "react-dom/*", "lucide-react", "@xyflow/*"], message: "domain/ must not depend on UI libraries." },
        { group: ["**/app", "**/features", "**/shared", "**/state", "**/persistence", "**/i18n"], message: "domain/ may only import domain/." },
      ] }],
    },
  },
  {
    files: ["src/features/**", "src/shared/**", "src/state/**", "src/persistence/**"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [
        { group: ["**/app"], message: "Only app/ may import app/: move shared code to shared/." },
      ] }],
    },
  },
  // One workspace never imports another: what they share is in shared/, and their exports in features/workspace/.
  ...["topology", "racks", "plans", "addressing"].map((name, _, all) => ({
    files: [`src/features/${name}/**`],
    rules: {
      "no-restricted-imports": ["error", { patterns: [
        { group: ["**/app"], message: "Only app/ may import app/: move shared code to shared/." },
        { group: all.filter((other) => other !== name).map((other) => `**/${other}/**`), message: "A workspace must not import another one: move shared code to shared/." },
      ] }],
    },
  })),
  {
    files: ["src/shared/**"],
    rules: {
      "no-restricted-imports": ["error", { patterns: [
        { group: ["**/app", "**/features"], message: "shared/ must not depend on app/ or a workspace." },
      ] }],
    },
  },
  {
    files: ["tests/**/*.ts", "scripts/**/*.mjs", "*.config.{ts,js}"],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
  },
  {
    files: ["pwa/service-worker.js"],
    languageOptions: { globals: globals.serviceworker },
  },
);
