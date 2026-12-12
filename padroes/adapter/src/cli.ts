import "dotenv/config";

import { buildRehEngine } from "./composition/buildRehEngine.js";
import { ConversationManager } from "./domain/conversation.js";
import { llmProviderLabel } from "./infrastructure/llm/llmShared.js";

async function main(): Promise<void> {
  const question = process.argv.slice(2).join(" ").trim();
  if (!question) {
    console.error("Uso: npm run demo -- \"o que você quiser perguntar\"");
    console.error("Web: npm run web  →  http://localhost:3847");
    process.exit(1);
  }

  const engine = buildRehEngine();
  const manager = new ConversationManager();
  const response = await engine.process(question, manager, []);

  console.log(`Motor LLM: ${llmProviderLabel()}\n`);
  console.log(JSON.stringify(response, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});