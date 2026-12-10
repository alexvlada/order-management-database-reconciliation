
import "dotenv/config";

function getRequiredEnv(name: string): string {
  const value = process.env[name];

  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }

  return value;
}

function getPort(name: string): number {
  const value = getRequiredEnv(name);
  const port = Number(value);

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`Invalid port number in environment variable: ${name}`);
  }

  return port;
}

export const sourceDbConfig = {
  host: getRequiredEnv("SOURCE_DB_HOST"),
  port: getPort("SOURCE_DB_PORT"),
  database: getRequiredEnv("SOURCE_DB_NAME"),
  user: getRequiredEnv("SOURCE_DB_USER"),
  password: getRequiredEnv("SOURCE_DB_PASSWORD"),
};

export const targetDbConfig = {
  host: getRequiredEnv("TARGET_DB_HOST"),
  port: getPort("TARGET_DB_PORT"),
  database: getRequiredEnv("TARGET_DB_NAME"),
  user: getRequiredEnv("TARGET_DB_USER"),
  password: getRequiredEnv("TARGET_DB_PASSWORD"),
};

if (process.env.DOTENV_CONFIG_PATH) {
  if (
    sourceDbConfig.database !== "source_test_db" ||
    targetDbConfig.database !== "target_test_db"
  ) {
    throw new Error(
      "Test environment must use source_test_db and target_test_db."
    );
  }
}
