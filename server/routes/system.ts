import type { Express } from "express";
import { execFile } from "child_process";
import { storage } from "../storage";
import { syncAlgoritmeregister } from "../integrations/algoritmeregister/syncRegister";
import { EU_BASELINE_SCOPE } from "../core";
import { classifyDpiaLevel, DPIA_LEVEL_LABELS } from "../trace";
import { testudoStatus } from "../middleware";
import { executeWithGate } from "../gateSystem";

const systemCheckRateMap = new Map<string, { count: number; resetAt: number }>();
setInterval(() => {
  const now = Date.now();
  systemCheckRateMap.forEach((v, k) => { if (now > v.resetAt) systemCheckRateMap.delete(k); });
}, 120_000);

function errMsg(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

export function registerSystemRoutes(app: Express): void {
  app.get("/api/system/info", async (_req, res) => {
    const [orgs, allScopes, allConnectors, intentStats] = await Promise.all([
      storage.getOrganizations(), storage.getScopes(), storage.getConnectors(), storage.getIntentStats(),
    ]);
    return res.json({
      version: "2.0.0", model: "ORFHEUSS Universal",
      baseline: EU_BASELINE_SCOPE,
      organizations: orgs.length, scopes: allScopes.length, connectors: allConnectors.length, intents: intentStats,
      gateProfiles: ["CLINICAL", "GENERAL", "FINANCIAL", "LEGAL", "EDUCATIONAL", "CUSTOM"],
      sectors: ["healthcare", "finance", "education", "government", "technology", "legal", "energy", "transport", "retail", "manufacturing", "other"],
      testudo: testudoStatus(),
    });
  });

  app.get("/api/system/check", (req, res) => {
    const pythonExe = process.env.PYTHON_EXECUTABLE ?? "python3";
    const clientId = (req.ip ?? "unknown").replace(/[^a-z0-9.:_-]/gi, "");
    const now = Date.now();
    if (!systemCheckRateMap.has(clientId)) {
      systemCheckRateMap.set(clientId, { count: 0, resetAt: now + 60_000 });
    }
    const bucket = systemCheckRateMap.get(clientId)!;
    if (now > bucket.resetAt) { bucket.count = 0; bucket.resetAt = now + 60_000; }
    bucket.count++;
    if (bucket.count > 5) {
      res.setHeader("Retry-After", Math.ceil((bucket.resetAt - now) / 1000));
      return res.status(429).json({ error: "rate_limited", detail: "Max 5 system checks per minuut." });
    }

    execFile(
      pythonExe,
      ["-m", "tao_gate.system_check", "--json"],
      { cwd: process.cwd(), timeout: 30_000 },
      (err, stdout, stderr) => {
        if (err) {
          console.error("[system/check] Python check failed:", stderr || err.message);
          return res.status(500).json({ error: "system_check_failed", detail: stderr || err.message });
        }
        try {
          const report = JSON.parse(stdout) as {
            overall: "OK" | "FAIL";
            timestamp: string;
            checks: { name: string; status: "OK" | "FAIL"; detail: string }[];
          };
          return res.json(report);
        } catch (parseErr) {
          console.error("[system/check] JSON parse error:", parseErr);
          return res.status(500).json({ error: "parse_failed", detail: String(parseErr) });
        }
      }
    );
  });

  app.get("/api/algoritmeregister", async (_req, res) => {
    try {
      const { gateOutcome, result: syncResults } = await executeWithGate(
        "Algoritmeregister synchronisatie uitvoeren",
        () => syncAlgoritmeregister(),
        { orgId: null, connectorId: null, endpoint: "GET /api/algoritmeregister" },
      );
      if (!gateOutcome.allowed) return res.status(gateOutcome.httpStatus).json(gateOutcome.body);
      return res.json(
        (syncResults ?? []).map((r) => {
          const dpiaLevel = classifyDpiaLevel(r.risk_score ?? 0);
          return {
            algorithm: r.algorithm_id,
            organization: r.organization,
            decision: r.decision,
            risk_score: r.risk_score,
            dpia_level: dpiaLevel,
            dpia_label: DPIA_LEVEL_LABELS[dpiaLevel],
          };
        })
      );
    } catch (err: unknown) {
      return res.status(500).json({ error: errMsg(err) });
    }
  });

  app.get("/api/dpia-level", async (req, res) => {
    try {
      const riskScore = parseFloat(req.query.risk_score as string ?? "0");
      if (isNaN(riskScore) || riskScore < 0 || riskScore > 1) {
        return res.status(400).json({ error: "risk_score moet een getal zijn tussen 0 en 1" });
      }
      const dpiaLevel = classifyDpiaLevel(riskScore);
      return res.json({
        risk_score: riskScore,
        dpia_level: dpiaLevel,
        dpia_label: DPIA_LEVEL_LABELS[dpiaLevel],
        thresholds: { D1: 0.1, D2: 0.2, D3: 0.4, D4: 0.6, D5: 0.8 },
        schema: [
          { level: 0, naam: "Geen risico", actie: "Geen DPIA nodig", range: "< 0.1" },
          { level: 1, naam: "Verwaarloosbaar", actie: "Geen DPIA nodig", range: "0.1 – 0.2" },
          { level: 2, naam: "Laag risico", actie: "DPIA aanbevolen", range: "0.2 – 0.4" },
          { level: 3, naam: "Middel risico", actie: "DPIA vereist", range: "0.4 – 0.6" },
          { level: 4, naam: "Hoog risico", actie: "DPIA verplicht (AVG art. 35)", range: "0.6 – 0.8" },
          { level: 5, naam: "Kritisch risico", actie: "DPIA verplicht + DPO-overleg", range: ">= 0.8" },
        ],
      });
    } catch (err: unknown) {
      return res.status(500).json({ error: errMsg(err) });
    }
  });
}
