import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const FIXTURES_DIRECTORY = resolve(
  process.cwd(),
  "fixtures"
);

export function loadFixture<T>(fileName: string): T {
  const filePath = resolve(FIXTURES_DIRECTORY, fileName);

  const content = readFileSync(filePath, "utf-8");

  return JSON.parse(content) as T;
}