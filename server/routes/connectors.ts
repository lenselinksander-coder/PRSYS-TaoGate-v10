import type { Express } from "express";
import { z } from "zod";
import { storage } from "../storage";
import { executeWithGate } from "../gateSystem";

const createConnectorSchema = z.object({
  orgId: z.string(),
  name: z.string().min(1),
  type: z.enum(["AI_AGENT", "DATA_SOURCE", "WEBHOOK"]).optional(),
  provider: z.string().optional(),
  description: z.string().optional(),
  status: z.string().optional(),
  config: z.record(z.unknown()).optional(),
});

function maskApiKey(apiKey: string): string {
  return apiKey.substring(0, 12) + "..." + apiKey.substring(apiKey.length - 4);
}

export function registerConnectorRoutes(app: Express): void {
  app.get("/api/connectors", async (req, res) => {
    const orgId = req.query.orgId as string | undefined;
    const list = await storage.getConnectors(orgId);
    return res.json(list.map(c => ({ ...c, apiKey: maskApiKey(c.apiKey) })));
  });

  app.get("/api/connectors/:id", async (req, res) => {
    const connector = await storage.getConnector(req.params.id);
    if (!connector) return res.status(404).json({ error: "Connector not found" });
    return res.json({ ...connector, apiKey: maskApiKey(connector.apiKey) });
  });

  app.post("/api/connectors", async (req, res) => {
    const parsed = createConnectorSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
    const { gateOutcome, result } = await executeWithGate(
      `Connector aanmaken: ${parsed.data.name}`,
      () => storage.createConnector(parsed.data),
      { orgId: parsed.data.orgId, connectorId: null, endpoint: "POST /api/connectors" },
    );
    if (!gateOutcome.allowed) return res.status(gateOutcome.httpStatus).json(gateOutcome.body);
    return res.status(201).json(result);
  });

  app.put("/api/connectors/:id", async (req, res) => {
    const parsed = createConnectorSchema.partial().safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
    const { gateOutcome, result } = await executeWithGate(
      `Connector bijwerken: ${req.params.id}`,
      () => storage.updateConnector(req.params.id, parsed.data),
      { orgId: parsed.data.orgId ?? null, connectorId: req.params.id, endpoint: "PUT /api/connectors/:id" },
    );
    if (!gateOutcome.allowed) return res.status(gateOutcome.httpStatus).json(gateOutcome.body);
    if (!result) return res.status(404).json({ error: "Connector not found" });
    return res.json(result);
  });

  app.delete("/api/connectors/:id", async (req, res) => {
    const { gateOutcome, result } = await executeWithGate(
      `Connector verwijderen: ${req.params.id}`,
      () => storage.deleteConnector(req.params.id),
      { orgId: null, connectorId: req.params.id, endpoint: "DELETE /api/connectors/:id" },
    );
    if (!gateOutcome.allowed) return res.status(gateOutcome.httpStatus).json(gateOutcome.body);
    if (!result) return res.status(404).json({ error: "Connector not found" });
    return res.json({ success: true });
  });
}
