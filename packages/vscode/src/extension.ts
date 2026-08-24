import * as vscode from "vscode";
import { loadConfig } from "breezecss";
import { Scanner } from "./scanner";
import { addSemanticTokens } from "./features/semantic-tokens";
import { addCompletionItems } from "./features/completion-items";
import { addDecorators } from "./features/decorators";
import { addHovers } from "./features/hover";

function findConfigDir(doc: vscode.TextDocument): string {
  const folder = vscode.workspace.getWorkspaceFolder(doc.uri);
  return folder?.uri.fsPath ?? vscode.workspace.workspaceFolders?.[0]?.uri.fsPath ?? "";
}

export async function activate(context: vscode.ExtensionContext) {
  console.log("Breeze CSS activated");

  let scanner: Scanner | undefined;

  async function init(doc?: vscode.TextDocument) {
    if (scanner || !doc) return;
    // Config is resolved from the workspace root (falls back to the default
    // preset when the workspace has no breezecss config at all).
    const config = await loadConfig(findConfigDir(doc) || undefined);
    scanner = new Scanner({ config });
    await addSemanticTokens(context, { scanner });
    await addCompletionItems(context, { config, scanner });
    await addDecorators(context, { config, scanner });
    await addHovers(context, { config, scanner });
  }

  const doc = vscode.window.activeTextEditor?.document;
  await init(doc);

  context.subscriptions.push(
    vscode.window.onDidChangeActiveTextEditor((event) => init(event?.document)),
  );

  // Reload the config when token.config.json or package.json changes
  const watcher = vscode.workspace.createFileSystemWatcher("**/{token.config.json,package.json}");
  const reload = async () => {
    if (!scanner) return;
    try {
      const config = await loadConfig(vscode.workspace.workspaceFolders?.[0]?.uri.fsPath);
      scanner.updateConfig(config);
    } catch {
      // keep serving the previous config on parse errors
    }
  };
  watcher.onDidChange(reload);
  watcher.onDidCreate(reload);
  watcher.onDidDelete(reload);
  context.subscriptions.push(watcher);
}
