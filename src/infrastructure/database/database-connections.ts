
import { Pool } from "pg";

import {
  sourceDbConfig,
  targetDbConfig,
} from "../../config/database-config.js";

export const sourcePool = new Pool({
  ...sourceDbConfig,
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
});

export const targetPool = new Pool({
  ...targetDbConfig,
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
});
