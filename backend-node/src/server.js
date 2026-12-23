import { env } from "./config/env.js";
import { sequelize } from "./config/database.js";
import "./models/index.js";
import { createApp } from "./app.js";

async function start() {
  try {
    await sequelize.sync();
  } catch (err) {
    console.warn("Database sync skipped at startup:", err.message);
  }

  const app = createApp();
  app.listen(env.PORT, "127.0.0.1", () => {
    console.log(`SkillGenome Node.js backend listening on http://127.0.0.1:${env.PORT}`);
  });
}

start();
