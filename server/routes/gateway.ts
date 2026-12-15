import type { Express } from "express";
import crypto from "crypto";
import { z } from "zod";
import { storage } from "../storage";
import { formatEuBlockAsGateResponse, runEuLegalGate } from "../core";
import { gatewayClassify, runMultiTapePipeline } from "../pipeline";

function errMsg(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

const gatewaySchema = z.object({
  text: z.string().min(1),
  scopeId: z.string().optional(),
  subjectEmail: z.string().email().optional(),
  subjectBsn: z.string().regex(/^\d{8,9}$/).optional(),
});

export function registerGatewayRoutes(app: Express): void {
  app.post("/api/gateway/classify", async (req, res) => {
    try {
      const apiKey = req.headers["x-api-key"] as string;
      if (!apiKey) return res.status(401).json({ error: "API key vereist (x-api-key header)" });
      const connector = await storage.getConnectorByApiKey(apiKey);
      if (!connector) return res.status(403).json({ error: "Ongeldige of gedeactiveerde API key" });
      const parsed = gatewaySchema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
      let subjectRef: string | undefined;
      let subjectRefType: string | undefined;
      if (parsed.data.subjectEmail) {
        subjectRef = crypto.createHash("sha256").update(parsed.data.subjectEmail.toLowerCase().trim()).digest("hex");
        subjectRefType = "EMAIL";
      } else if (parsed.data.subjectBsn) {
        subjectRef = crypto.createHash("sha256").update(parsed.data.subjectBsn.trim()).digest("hex");
        subjectRefType = "BSN";
      }
      const euResult = runEuLegalGate(parsed.data.text);
      if (euResult.triggered) {
        return res.json(formatEuBlockAsGateResponse(euResult, parsed.data.text));
      }
      const result = await gatewayClassify({
        text: parsed.data.text,
        orgId: connector.orgId,
        connectorId: connector.id,
        scopeId: parsed.data.scopeId,
        subjectRef,
        subjectRefType,
      });
      return res.json(result);
    } catch (err: unknown) {
      return res.status(500).json({ error: "internal_error", message: errMsg(err) });
    }
  });

  app.get("/api/intents", async (req, res) => {
    const orgId = req.query.orgId as string | undefined;
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 100;
    return res.json(await storage.getIntents(orgId, limit));
  });

  app.get("/api/intents/stats", async (req, res) => {
    const orgId = req.query.orgId as string | undefined;
    return res.json(await storage.getIntentStats(orgId));
  });

  const burgerLookupSchema = z.object({
    email: z.string().email().optional(),
    bsn: z.string().regex(/^\d{8,9}$/).optional(),
  }).refine(d => d.email || d.bsn, { message: "email of bsn is vereist" });

  app.post("/api/burgerportaal/lookup", async (req, res) => {
    try {
      const parsed = burgerLookupSchema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
      const raw = parsed.data.email
        ? parsed.data.email.toLowerCase().trim()
        : parsed.data.bsn!.trim();
      const hash = crypto.createHash("sha256").update(raw).digest("hex");
      const results = await storage.getIntentsBySubjectRef(hash);
      return res.json({ besluiten: results });
    } catch (err: unknown) {
      return res.status(500).json({ error: "internal_error", message: errMsg(err) });
    }
  });

  app.post("/api/multi-tape/evaluate", async (req, res) => {
    try {
      const schema = z.object({
        orgId: z.string().min(1),
        intent: z.string().min(1),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
      const result = await runMultiTapePipeline(parsed.data.orgId, parsed.data.intent);
      return res.json(result);
    } catch (err: unknown) {
      return res.status(500).json({ error: "internal_error", message: errMsg(err) });
    }
  });

  app.get("/api/heraut/feed", async (req, res) => {
    const limit = req.query.limit ? Math.min(parseInt(req.query.limit as string), 200) : 50;
    const feed = await storage.getHerautFeed(limit);
    return res.json({ feed });
  });
}
