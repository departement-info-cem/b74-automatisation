const consoleOptions = new Set([
  "title",
  "wrap",
  "noCopy",
  "backgroundColor",
  "foregroundColor",
  "titleBackgroundColor",
  "titleForegroundColor",
]);

function jsxAttributes(properties) {
  return Object.entries(properties).map(([name, value]) => ({
    type: "mdxJsxAttribute",
    name,
    value,
  }));
}

function parseConsoleOptions(metadata, node, file) {
  const optionPattern = /\s*([a-zA-Z]+)=(?:"([^"]*)"|'([^']*)'|([^\s"'=]+))(?=\s|$)/y;
  const options = {};

  while (optionPattern.lastIndex < metadata.length) {
    const match = optionPattern.exec(metadata);
    if (!match) {
      file.fail('Utilisez des options de console au format nom=valeur (par exemple title="Windows PowerShell").', node);
    }

    const [, name, doubleQuoted, singleQuoted, unquoted] = match;
    if (!consoleOptions.has(name)) {
      file.fail(`Option de console inconnue : ${name}.`, node);
    }
    if (Object.hasOwn(options, name)) {
      file.fail(`Option de console répétée : ${name}.`, node);
    }
    options[name] = doubleQuoted ?? singleQuoted ?? unquoted;
  }

  if (options.wrap !== undefined && !["word", "character", "none"].includes(options.wrap)) {
    file.fail("L’option wrap de la console doit valoir word, character ou none.", node);
  }
  if (options.noCopy !== undefined && !["true", "false"].includes(options.noCopy)) {
    file.fail("L’option noCopy de la console doit valoir true ou false.", node);
  }

  return options;
}

function transform(node, file) {
  if (node.type === "textDirective" && node.name === "highlight") {
    const attributes = node.attributes ?? {};
    for (const name of Object.keys(attributes)) {
      if (name !== "color") {
        file.fail(`Option de highlight inconnue : ${name}.`, node);
      }
    }

    return {
      type: "mdxJsxTextElement",
      name: "Highlight",
      attributes: jsxAttributes(attributes),
      children: node.children.map((child) => transform(child, file)),
      position: node.position,
    };
  }

  if (node.type === "code" && /^console(?:\s|$)/.test(node.meta ?? "")) {
    const options = parseConsoleOptions(node.meta.slice("console".length).trim(), node, file);
    if (node.lang !== "text") {
      options.language = node.lang;
    }

    return {
      type: "mdxJsxFlowElement",
      name: "ConsoleWindow",
      attributes: jsxAttributes({ ...options, text: node.value }),
      children: [],
      position: node.position,
    };
  }

  if (node.children) {
    node.children = node.children.map((child) => transform(child, file));
  }
  return node;
}

module.exports = function remarkShortcodes() {
  return transform;
};
