import "dotenv/config";

import { buildRehEngine } from "./composition/buildRehEngine.js";
import { ConversationManager } from "./domain/conversation.js";
import { llmProviderLabel } from "./adapters/llmShared.js";

async function main(): Promise<void> {
  const question = process.argv.slice(2).join(" ").trim();
  if (!question) {
    console.error("Uso: npm run demo -- \"o que você quiser perguntar\"");
    console.error("Web: npm run web  →  http://localhost:3847");
    process.exit(1);
  }

  // Observer de demonstração: imprime os eventos publicados pelo motor.
  const engine = buildRehEngine({
    observers: [
      {
        name: "console",
        onEvent: (e) => console.log(`  [evento] ${e.type}${"tipo" in e ? ` (${e.tipo})` : ""}`),
      },
    ],
  });
  const manager = new ConversationManager();
  const response = await engine.process(question, manager, []);

  console.log(`\nMotor LLM: ${llmProviderLabel()}\n`);
  console.log(JSON.stringify(response, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});