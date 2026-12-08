import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Resolve Compose with placeholders only: never load or print developer secrets.
const cwd = mkdtempSync(join(tmpdir(), "ofs-demo-compose-"));
try {
  for (const name of ["compose.yaml", "compose.demo.yaml"]) copyFileSync(name, join(cwd, name));
  copyFileSync(".env.example", join(cwd, ".env.local"));
  const result = spawnSync("docker", ["compose", "-f", "compose.yaml", "-f", "compose.demo.yaml", "config", "--format", "json"], { cwd, encoding: "utf8" });
  assert.equal(result.status, 0, "Compose configuration must resolve successfully");
  const { services } = JSON.parse(result.stdout);
  const env = services.web.environment;
  assert.equal(env.OFS_IN_APP_WORKERS, "true");
  assert.equal(env.OFS_IN_APP_ROBOT, "true");
  assert.equal(env.OFS_ROBOT_BASE_URL, "http://127.0.0.1:3000");
  assert.equal(env.OFS_ROBOT_EMAIL, "vehicle.test@ofs.local");
  assert.equal(env.OFS_DELIVERY_WAIT_MINUTES, "1");
  assert.equal(env.OFS_DELIVERY_TICK_SECONDS, "5");
  assert.equal(services.web.depends_on.migrate.condition, "service_completed_successfully");
  assert.ok(!services.delivery && !services.recovery, "Demo must not also start standalone workers");
  console.log("Demo Compose enables the complete worker/robot flow after migrations, without duplicate workers.");
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
