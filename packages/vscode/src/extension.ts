import * as vscode from "vscode";
import { dirname } from "node:path";
import { loadConfig } from "@breezecss/core";
import { Scanner } from "./scanner";
import { addSemanticTokens } from "./features/semantic-tokens";
import { addCompletionItems } from "./features/completion-items";
import { addDecorators } from "./features/decorators";
import { addHovers } from "./features/hover";

export async function activate(context: vscode.ExtensionContext) {
  console.log("Breeze CSS activated");

  let didInit = false;
  async function init(doc?: vscode.TextDocument) {
    if (!didInit && doc) {
      didInit = true;
      let config = await loadConfig(dirname(doc.fileName));
      let scanner = new Scanner({ config });
      await addSemanticTokens(context, { scanner });
      await addCompletionItems(context, { config, scanner });
      await addDecorators(context, { config, scanner });
      await addHovers(context, { config, scanner });
    }
  }
  const doc = vscode.window.activeTextEditor?.document;
  await init(doc);

  context.subscriptions.push(
    vscode.window.onDidChangeActiveTextEditor((event) => init(event?.document)),
  );
}
