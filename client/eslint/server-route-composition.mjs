import path from "node:path";
import ts from "typescript";

const clientRoot = path.resolve(import.meta.dirname, "..");
const config = ts.readConfigFile(
  path.join(clientRoot, "tsconfig.json"),
  ts.sys.readFile,
).config;
const { options } = ts.convertCompilerOptionsFromJson(
  config.compilerOptions,
  clientRoot,
);

function clientDirective(source) {
  for (const statement of source.statements) {
    if (
      !ts.isExpressionStatement(statement) ||
      !ts.isStringLiteral(statement.expression)
    )
      break;
    if (statement.expression.text === "use client") return statement;
  }
}

function importedBinding(source, name) {
  for (const node of source.statements) {
    if (!ts.isImportDeclaration(node) || !node.importClause) continue;
    const { name: defaultName, namedBindings } = node.importClause;
    if (name === defaultName?.text)
      return [node.moduleSpecifier.text, "default"];

    if (namedBindings && ts.isNamespaceImport(namedBindings)) {
      const [namespace, member] = name.split(".");
      if (member && namespace === namedBindings.name.text)
        return [node.moduleSpecifier.text, member];
    }

    if (namedBindings && ts.isNamedImports(namedBindings)) {
      const spec = namedBindings.elements.find(
        (item) => item.name.text === name,
      );
      if (spec)
        return [
          node.moduleSpecifier.text,
          (spec.propertyName ?? spec.name).text,
        ];
    }
  }
}

// Look up the requested export through local barrels without loading the full application.
function clientExport(source, [specifier, name], seen = new Set()) {
  if (!specifier.startsWith(".") && !specifier.startsWith("@/")) return false;
  const resolved = ts.resolveModuleName(
    specifier,
    source.fileName,
    options,
    ts.sys,
  ).resolvedModule;
  if (!resolved || resolved.isExternalLibraryImport) return false;
  const key = resolved.resolvedFileName + "#" + name;
  if (seen.has(key)) return false;
  seen.add(key);
  const file = ts.createSourceFile(
    resolved.resolvedFileName,
    ts.sys.readFile(resolved.resolvedFileName) ?? "",
    ts.ScriptTarget.Latest,
  );
  const isClient = Boolean(clientDirective(file));
  const stars = [];

  for (const node of file.statements) {
    if (ts.isExportAssignment(node) && name === "default") {
      const binding =
        ts.isIdentifier(node.expression) &&
        importedBinding(file, node.expression.text);
      return isClient || Boolean(binding && clientExport(file, binding, seen));
    }

    if (ts.isExportDeclaration(node) && !node.isTypeOnly) {
      const from = node.moduleSpecifier?.text;
      if (!node.exportClause && from) stars.push(from);
      if (!node.exportClause || !ts.isNamedExports(node.exportClause)) continue;
      const spec = node.exportClause.elements.find(
        (item) => !item.isTypeOnly && item.name.text === name,
      );
      if (!spec) continue;
      const local = (spec.propertyName ?? spec.name).text;
      const binding = from ? [from, local] : importedBinding(file, local);
      return isClient || Boolean(binding && clientExport(file, binding, seen));
    }

    if (!node.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword))
      continue;
    const isDefault = node.modifiers.some(
      (m) => m.kind === ts.SyntaxKind.DefaultKeyword,
    );
    if (isDefault ? name === "default" : node.name?.text === name)
      return isClient;
    if (
      ts.isVariableStatement(node) &&
      node.declarationList.declarations.some((d) => d.name.text === name)
    )
      return isClient;
  }

  // An explicit export wins over star exports, which never forward a default.
  return (
    name !== "default" &&
    stars.some((from) => clientExport(file, [from, name], seen))
  );
}

function hasJsx(node) {
  return (
    ts.isJsxElement(node) ||
    ts.isJsxSelfClosingElement(node) ||
    ts.isJsxFragment(node) ||
    ts.forEachChild(node, hasJsx)
  );
}

function hasServerSlot(attribute) {
  if (hasJsx(attribute)) return true;
  return (
    ts.isJsxAttribute(attribute) &&
    attribute.name.getText() === "children" &&
    attribute.initializer &&
    ts.isJsxExpression(attribute.initializer) &&
    attribute.initializer.expression &&
    ts.isIdentifier(attribute.initializer.expression)
  );
}

function clientRootName(node, source) {
  if (
    ts.isParenthesizedExpression(node) ||
    ts.isAsExpression(node) ||
    ts.isSatisfiesExpression(node)
  )
    return clientRootName(node.expression, source);
  if (ts.isConditionalExpression(node))
    return (
      clientRootName(node.whenTrue, source) ||
      clientRootName(node.whenFalse, source)
    );
  if (
    ts.isBinaryExpression(node) &&
    node.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken
  )
    return clientRootName(node.right, source);
  if (ts.isJsxExpression(node) && node.expression)
    return clientRootName(node.expression, source);
  const element = ts.isJsxElement(node)
    ? node.openingElement
    : ts.isJsxSelfClosingElement(node)
      ? node
      : null;
  const tag = element?.tagName.getText(source);
  const children = (node.children ?? []).filter(
    (child) =>
      !(ts.isJsxText(child) && !child.text.trim()) &&
      !(ts.isJsxExpression(child) && !child.expression),
  );

  if (
    ts.isJsxFragment(node) ||
    (tag && ts.isIdentifier(element.tagName) && /^[a-z]/.test(tag))
  ) {
    if (children.length === 1) return clientRootName(children[0], source);
  } else if (
    tag &&
    !children.length &&
    !element.attributes.properties.some(hasServerSlot)
  ) {
    const binding = importedBinding(source, tag);
    if (binding && clientExport(source, binding)) return tag;
  }
}

const serverRouteComposition = {
  meta: {
    type: "problem",
    schema: [],
    messages: {
      directive:
        "Keep the route entry on the server. Move browser state and handlers into a component in the owning route.",
      screen:
        "This route delegates its entire UI to client component {{name}}. Compose read-only content on the server. For a wholly interactive view, document why on a local ESLint suppression.",
      emptyPage:
        "This route returns a blank page. Call notFound() for a missing record or render an empty state for a valid page.",
    },
  },
  create(context) {
    return {
      Program() {
        const source = ts.createSourceFile(
          context.filename,
          context.sourceCode.text,
          ts.ScriptTarget.Latest,
          true,
          ts.ScriptKind.TSX,
        );

        const report = (node, messageId, name) =>
          context.report({
            loc: context.sourceCode.getLocFromIndex(node.getStart(source)),
            messageId,
            data: { name },
          });

        const directive = clientDirective(source);

        if (directive) {
          report(directive, "directive");
          return;
        }

        // A parallel slot can itself be a single control, such as the staff header search.
        const slot = source.fileName
          .split(path.sep)
          .some((segment) => segment.startsWith("@"));

        function inspect(fn) {
          if (!fn.body || slot) return;

          function checkResult(expression, node) {
            if (!expression) return;

            if (ts.isParenthesizedExpression(expression)) {
              checkResult(expression.expression, node);
              return;
            }

            if (
              expression.kind === ts.SyntaxKind.NullKeyword &&
              /^page\./.test(path.basename(source.fileName))
            ) {
              report(node, "emptyPage");
              return;
            }

            const name = clientRootName(expression, source);
            if (name) report(node, "screen", name);
          }

          function check(node) {
            if (node !== fn && ts.isFunctionLike(node)) return;

            if (ts.isReturnStatement(node)) {
              checkResult(node.expression, node);
              return;
            }

            ts.forEachChild(node, check);
          }

          if (ts.isBlock(fn.body)) check(fn.body);
          else checkResult(fn.body, fn.body);
        }

        function inspectName(name, node) {
          const binding = importedBinding(source, name);

          if (binding && clientExport(source, binding))
            report(node, "screen", name);
          else
            for (const statement of source.statements) {
              if (
                ts.isFunctionDeclaration(statement) &&
                statement.name?.text === name
              )
                inspect(statement);

              if (ts.isVariableStatement(statement)) {
                const init = statement.declarationList.declarations.find(
                  (d) => d.name.getText(source) === name,
                )?.initializer;
                if (
                  init &&
                  (ts.isArrowFunction(init) || ts.isFunctionExpression(init))
                )
                  inspect(init);
              }
            }
        }

        for (const statement of source.statements) {
          if (
            ts.isFunctionDeclaration(statement) &&
            statement.modifiers?.some(
              (m) => m.kind === ts.SyntaxKind.DefaultKeyword,
            )
          )
            inspect(statement);

          if (ts.isExportAssignment(statement)) {
            const value = statement.expression;

            if (ts.isIdentifier(value)) inspectName(value.text, statement);
            else if (
              ts.isArrowFunction(value) ||
              ts.isFunctionExpression(value)
            )
              inspect(value);
          }

          if (
            ts.isExportDeclaration(statement) &&
            statement.exportClause &&
            ts.isNamedExports(statement.exportClause)
          ) {
            const spec = statement.exportClause.elements.find(
              (e) => e.name.text === "default",
            );

            if (spec) {
              const name = (spec.propertyName ?? spec.name).text;

              if (!statement.moduleSpecifier) inspectName(name, statement);
              else if (
                clientExport(source, [statement.moduleSpecifier.text, name])
              )
                report(statement, "screen", name);
            }
          }
        }
      },
    };
  },
};

export default serverRouteComposition;
