import pluginJs from "@eslint/js";
import pluginReactHooks from "eslint-plugin-react-hooks";
import globals from "globals";

// Minimal jsx-uses-vars: without it every component used only in JSX is
// flagged unused (181 warnings), burying the real ones.
const jsxUsesVars = {
  rules: {
    "jsx-uses-vars": {
      create(context) {
        return {
          JSXOpeningElement(node) {
            let name = node.name;
            while (name && name.type === "JSXMemberExpression") name = name.object;
            if (name && name.type === "JSXIdentifier") {
              context.sourceCode.markVariableAsUsed(name.name, node);
            }
          },
        };
      },
    },
  },
};

export default [
  {
    ignores: ["node_modules", "dist", "dist-portal", ".wrangler", ".tanstack", "src/routeTree.gen.ts", "src/components/ui/**"],
  },
  pluginJs.configs.recommended,
  {
    files: ["**/*.{js,jsx,mjs}"],
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
      parserOptions: { ecmaVersion: "latest", sourceType: "module", ecmaFeatures: { jsx: true } },
    },
    plugins: { "react-hooks": pluginReactHooks, local: jsxUsesVars },
    rules: {
      "react-hooks/rules-of-hooks": "error",
      "local/jsx-uses-vars": "error",
      "no-unused-vars": ["warn", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
    },
  },
];
