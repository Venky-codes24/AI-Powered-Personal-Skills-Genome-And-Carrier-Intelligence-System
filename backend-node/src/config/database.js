import { Sequelize } from "sequelize";
import { env } from "./env.js";

export function createSequelizeInstance() {
  if (env.DB_DIALECT === "mysql") {
    return new Sequelize(env.DB_NAME, env.DB_USER, env.DB_PASSWORD, {
      host: env.DB_HOST,
      port: env.DB_PORT,
      dialect: "mysql",
      logging: false,
      pool: { max: 10, min: 0, acquire: 30000, idle: 10000 },
    });
  }

  return new Sequelize({
    dialect: "sqlite",
    storage: env.SQLITE_STORAGE,
    logging: false,
  });
}

export const sequelize = createSequelizeInstance();

export async function testDatabaseConnection() {
  try {
    await sequelize.authenticate();
    return "connected";
  } catch {
    return "disconnected";
  }
}
