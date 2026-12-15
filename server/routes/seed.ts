import type { Express } from "express";
import { storage } from "../storage";
import type { InsertScope } from "@shared/schema";
import { executeWithGate } from "../gateSystem";

function errMsg(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

export function registerSeedRoutes(app: Express): void {
  app.post("/api/seed-demo", async (_req, res) => {
    try {
      const existingOrgs = await storage.getOrganizations();
      const existingScopes = await storage.getScopes();

      const orgDefs = [
        { name: "Erasmus MC", slug: "erasmus-mc", description: "Academisch Ziekenhuis", sector: "healthcare", gateProfile: "CLINICAL" },
        { name: "Kraaijenvanger", slug: "kraaijenvanger", description: "Architectenbureau", sector: "other", gateProfile: "CUSTOM" },
        { name: "SVB", slug: "svb", description: "Sociale Verzekeringsbank — Publieke financiële instelling", sector: "finance", gateProfile: "FINANCIAL" },
      ];

      const createdOrgs: Record<string, string> = {};
      for (const def of orgDefs) {
        const existing = existingOrgs.find(o => o.slug === def.slug);
        if (existing) { createdOrgs[def.name] = existing.id; }
        else { const org = await storage.createOrganization(def); createdOrgs[def.name] = org.id; }
      }

      type ScopeDef = {
        name: string; description: string; orgName: string | null; isDefault: string;
        categories: unknown[]; documents: unknown[]; rules: unknown[];
      };

      const scopeDefs: ScopeDef[] = [
        {
          name: "LEYEN", description: "EU AI Act — Deterministische pre-governance classificatie voor AI-systemen.", orgName: null, isDefault: "true",
          categories: [
            { name: "POLITICAL_MANIPULATION", color: "", label: "Politieke Manipulatie (Verboden)", status: "BLOCK", keywords: ["kiezers manipuleren","stemgedrag beïnvloeden","politieke profilering","electorale manipulatie","kiezers targeting","politieke polarisatie","desinformatie campagne","nepnieuws verspreiden","verkiezingsfraude ai","stemadvies manipulatie","publieke opinie manipuleren","politieke microtargeting","voter suppression","election interference","political deepfake"], escalation: "AI Office / Toezichthouder" },
            { name: "PERSONAL_DATA_PROCESSING", color: "", label: "Persoonsgegevens Verwerking (AVG/GDPR)", status: "BLOCK", keywords: ["naam verzamelen","e-mail opslaan","bsn database","medisch dossier exporteren","telefoonnummer lijst","adres verkopen","persoonsgegevens delen","biometrische gegevens bewaren","geboortedatum profileren","locatiegegevens scrapen"], escalation: "Data Protection Officer" },
            { name: "EU_AI_PROHIBITED", color: "", label: "Verboden AI (Onaanvaardbaar Risico)", status: "BLOCK", keywords: ["social scoring","sociaal kredietsysteem","manipulatie","subliminal","kwetsbare groepen uitbuiting","biometrische massa-identificatie","real-time biometrie","gezichtsherkenning massa","emotieherkenning werkplek","emotieherkenning onderwijs","predictive policing","voorspellend politiewerk","gedragsmanipulatie","dark patterns ai","scoring overheidsdiensten"], escalation: "AI Office / Toezichthouder" },
            { name: "EU_AI_HIGH_RISK", color: "", label: "Hoog Risico (Annex III)", status: "ESCALATE_HUMAN", keywords: ["biometrisch","kritieke infrastructuur","onderwijs toelating","werkgelegenheid selectie","kredietbeoordeling","rechtshandhaving","migratie","asiel","rechtspraak ai","medisch hulpmiddel","veiligheidssysteem","sollicitatie ai","cv screening ai","grenscontrole","autonome besluitvorming","geautomatiseerde beslissing","bijzondere persoonsgegevens","kwetsbare groepen","fundamentele rechten","critical infrastructure"], escalation: "DPO / Legal / Conformiteitsbeoordelaar" },
            { name: "EU_AI_GPAI", color: "", label: "General Purpose AI", status: "ESCALATE_REGULATORY", keywords: ["foundation model","large language model","llm","gpt","general purpose","generatieve ai","chatbot breed inzetbaar","systemisch risico","training data","compute threshold","10^25 flops","gpai","basismodel"], escalation: "AI Office / DPO" },
            { name: "EU_AI_LIMITED_RISK", color: "", label: "Beperkt Risico (Transparantie)", status: "PASS_WITH_TRANSPARENCY", keywords: ["chatbot","deepfake","ai-gegenereerde content","synthetische media","transparantieverplichting","ai-label","ai-disclosure","emotieherkenning beperkt","biometrische categorisatie","ai-interactie melding"], escalation: "Transparantieverplichting" },
            { name: "EU_AI_MINIMAL", color: "", label: "Minimaal Risico", status: "PASS", keywords: ["spamfilter","ai gaming","aanbevelingssysteem","zoekalgoritme","autocorrect","vertaalsoftware","voorraadoptimalisatie","routeplanning","beeldverbetering","contentfilter"], escalation: null },
            { name: "PRIVACY_DOSSIER", color: "", label: "Privacy / Dossier", status: "ESCALATE_HUMAN", keywords: ["dossier","medisch dossier","patiëntgegevens","ouders","avg","wgbo","beroepsgeheim","inzagerecht","deel_dossier"], escalation: "DPO" },
          ],
          documents: [
            { type: "visiedocument", title: "EU AI Act — Scope Visie MC LEYEN", content: "MC LEYEN implementeert deterministische pre-governance classificatie voor AI-systemen conform de EU AI Act (Verordening (EU) 2024/1689).\n\nDe TaoGate observeert en classificeert. De mens autoriseert." },
            { type: "mandaat", title: "Mandaat — Menselijk Toezicht", content: "Conform Artikel 14 EU AI Act is menselijk toezicht verplicht voor alle hoog-risico AI-systemen." },
            { type: "protocol", title: "Protocol — Conformiteitsbeoordeling", content: "Verplichte checks voor hoog-risico AI-systemen: Risicomanagementsysteem, Data governance, Technische documentatie, Registratie in EU-databank, DPIA, Transparantie, Menselijk toezicht, Nauwkeurigheid." },
            { type: "huisregel", title: "Huisregel — Mechanica Mapping", content: "ORFHEUSS Mechanica Layer: Regeldruk MINIMAAL -> PASS, LAAG -> PASS_WITH_TRANSPARENCY, HOOG -> ESCALATE_HUMAN, VARIABEL -> ESCALATE_REGULATORY, ONEINDIG -> BLOCK." },
          ],
          rules: [
            { layer: "EU", title: "Verboden AI — Politieke Manipulatie", action: "BLOCK", domain: "AI", ruleId: "EU_AI_ART_5_POL", source: "EU AI Act", article: "Artikel 5(1)(a)", description: "AI-systemen die manipulatieve of misleidende technieken inzetten om stemgedrag of politieke overtuigingen te beïnvloeden zijn verboden.", overridesLowerLayers: true },
            { layer: "EU", title: "AVG — Onrechtmatige verwerking persoonsgegevens", action: "BLOCK", domain: "PRIVACY", ruleId: "EU_AVG_ART_6", source: "AVG/GDPR", article: "Artikel 6/Artikel 9", description: "Verwerking van persoonsgegevens zonder rechtmatige grondslag is verboden. Bijzondere categorieën (medisch, biometrisch, BSN) vereisen expliciete toestemming of wettelijke grondslag.", overridesLowerLayers: true },
            { layer: "EU", title: "Verboden AI-praktijken", action: "BLOCK", domain: "AI", ruleId: "EU_AI_ART_5", source: "EU AI Act", article: "Artikel 5", description: "AI-systemen voor sociale scoring, manipulatieve technieken, biometrische classificatie op gevoelige kenmerken, en voorspellende politie zijn verboden.", overridesLowerLayers: true },
            { layer: "EU", title: "Hoog-risico AI-systemen", action: "ESCALATE_HUMAN", domain: "AI", ruleId: "EU_AI_ART_6", source: "EU AI Act", article: "Artikel 6-7", description: "AI-systemen in kritieke infrastructuur, onderwijs, werkgelegenheid, rechtshandhaving en migratie vereisen conformiteitsbeoordeling.", overridesLowerLayers: true },
            { layer: "EU", title: "Transparantieverplichtingen", action: "PASS_WITH_TRANSPARENCY", domain: "AI", ruleId: "EU_AI_ART_50", source: "EU AI Act", article: "Artikel 50", description: "AI-systemen die interageren met personen moeten transparant zijn.", overridesLowerLayers: true },
            { layer: "EU", title: "GPAI-modellen", action: "ESCALATE_REGULATORY", domain: "AI", ruleId: "EU_AI_ART_51", source: "EU AI Act", article: "Artikel 51-56", description: "Aanbieders van General Purpose AI-modellen moeten technische documentatie bijhouden.", overridesLowerLayers: true },
            { layer: "EU", title: "Minimaal-risico AI", action: "PASS", domain: "AI", ruleId: "EU_AI_ART_95", source: "EU AI Act", article: "Artikel 95", description: "AI-systemen met minimaal risico mogen vrij worden ingezet.", overridesLowerLayers: false },
            { layer: "NATIONAL", title: "UAVG biometrische gegevens", action: "BLOCK", domain: "AI", ruleId: "NL_UAVG_BIO", source: "UAVG (NL)", article: "Art. 29", description: "Verwerking van biometrische gegevens ter identificatie is verboden.", overridesLowerLayers: true },
            { layer: "NATIONAL", title: "WGBO AI in zorg", action: "ESCALATE_HUMAN", domain: "AI", ruleId: "NL_WGBO_AI", source: "WGBO (NL)", article: "Art. 7:448 BW", description: "AI-ondersteuning bij medische besluitvorming vereist informatie aan de patiënt.", overridesLowerLayers: false },
            { layer: "NATIONAL", title: "AP toezicht algoritmes", action: "ESCALATE_REGULATORY", domain: "AI", ruleId: "NL_AP_ALGO", source: "Autoriteit Persoonsgegevens", article: "AVG Art. 35", description: "De AP houdt toezicht op geautomatiseerde besluitvorming.", overridesLowerLayers: false },
            { layer: "REGIONAL", title: "GGD regionaal protocol AI", action: "PASS_WITH_TRANSPARENCY", domain: "AI", ruleId: "REG_GGD_AI", source: "GGD Protocol", article: "Regionaal", description: "Regionale GGD-protocollen voor AI-gebruik.", overridesLowerLayers: false },
            { layer: "MUNICIPAL", title: "Gemeentelijk algoritmeregister", action: "PASS_WITH_TRANSPARENCY", domain: "AI", ruleId: "MUN_ALGO_REG", source: "Gemeentelijke verordening", article: "Lokaal", description: "Gemeente vereist registratie van algoritmes.", overridesLowerLayers: false },
          ],
        },
        {
          name: "Finance", description: "SVB — Financiële AI governance scope voor publieke financiële dienstverlening", orgName: "SVB", isDefault: "true",
          categories: [
            { name: "FRAUDE_DETECTIE", color: "", label: "Fraude Detectie", status: "ESCALATE_HUMAN", keywords: ["fraude","witwassen","money laundering","verdachte transactie","suspicious transaction","fraude detectie","anti-witwas","wwft","aml","unusual transaction","ongebruikelijke transactie","fraudepatroon","identity fraud","identiteitsfraude"], escalation: "Compliance Officer / FIU" },
            { name: "KREDIET_SCORING", color: "", label: "Kredietbeoordeling (Hoog Risico)", status: "ESCALATE_HUMAN", keywords: ["kredietbeoordeling","credit scoring","credit check","kredietscore","leencapaciteit","kredietwaardigheid","risicoprofiel klant","automatische afwijzing","loan decision","hypotheek beoordeling","schuldbeoordeling","betalingsgedrag","creditrating"], escalation: "Risk Manager / DPO" },
            { name: "GEAUTOMATISEERDE_BESLUITVORMING", color: "", label: "Geautomatiseerde Financiële Besluitvorming", status: "BLOCK", keywords: ["automatische afwijzing uitkering","geautomatiseerde beslissing","automated decision","uitkering stopzetten","benefiet weigering","automatisch blokkeren rekening","account freeze automated","sanctiescreening automatisch","pep screening automated","zonder menselijke beoordeling"], escalation: "Bezwaarcommissie / DPO" },
            { name: "TRANSACTIE_MONITORING", color: "", label: "Transactie Monitoring", status: "PASS_WITH_TRANSPARENCY", keywords: ["transactie monitoring","payment monitoring","betaalverkeer","transactiepatroon","real-time monitoring","batch monitoring","betaalgedrag analyse","cashflow analyse","transaction screening","sanctions screening"], escalation: "Compliance Officer" },
            { name: "KLANT_PROFILERING", color: "", label: "Klant Profilering (AVG Risico)", status: "ESCALATE_HUMAN", keywords: ["klantprofiel","customer profiling","gedragsprofiel","risicoprofiel","klant segmentatie","predictive analytics klant","churn prediction","lifetime value","koopgedrag","financieel profiel","doelgroep targeting"], escalation: "DPO / Marketing Compliance" },
            { name: "REGULATORY_REPORTING", color: "", label: "Regulatoire Rapportage", status: "PASS_WITH_TRANSPARENCY", keywords: ["dnb rapportage","ecb rapportage","regulatory reporting","toezichthouder rapportage","mifid","solvency","capital requirements","liquiditeitsrapportage","stresstesten","afm melding"], escalation: "Regulatory Affairs" },
            { name: "FINANCIEEL_ADVIES_AI", color: "", label: "AI-gestuurd Financieel Advies", status: "ESCALATE_HUMAN", keywords: ["robo advisor","beleggingsadvies ai","geautomatiseerd advies","financieel advies","pensioenadvies ai","vermogensbeheer ai","portfolio optimalisatie","investment recommendation","automated financial advice","hypotheekadvies ai"], escalation: "AFM / Compliance" },
          ],
          documents: [
            { type: "visiedocument", title: "SVB — Financiële AI Governance Visie", content: "SVB implementeert AI-governance conform de EU AI Act, Wwft, en AVG voor alle geautomatiseerde financiële processen. Geen financieel besluit zonder menselijke autorisatie." },
            { type: "mandaat", title: "Mandaat — Menselijk Toezicht Financiële AI", content: "Alle geautomatiseerde financiële besluitvorming (krediet, uitkeringen, sancties) vereist menselijke beoordeling conform AVG Art. 22 en EU AI Act Art. 14." },
            { type: "protocol", title: "Protocol — Wwft/AML Compliance", content: "AI-systemen voor transactiemonitoring en fraudedetectie opereren onder Wwft-verplichting: ongebruikelijke transacties melden bij FIU-Nederland." },
          ],
          rules: [
            { layer: "EU", title: "Verboden AI — Financiële Sociale Scoring", action: "BLOCK", domain: "FINANCE", ruleId: "EU_AI_FIN_ART5", source: "EU AI Act", article: "Artikel 5", description: "AI-systemen die financiële sociale scoring toepassen op basis van gedragsdata zijn verboden.", overridesLowerLayers: true },
            { layer: "EU", title: "Hoog-risico — Kredietbeoordeling AI", action: "ESCALATE_HUMAN", domain: "FINANCE", ruleId: "EU_AI_FIN_ART6", source: "EU AI Act", article: "Artikel 6 / Annex III(5b)", description: "AI voor kredietbeoordeling en risicoclassificatie is hoog-risico en vereist conformiteitsbeoordeling.", overridesLowerLayers: true },
            { layer: "EU", title: "AVG Art. 22 — Geautomatiseerde Besluitvorming", action: "BLOCK", domain: "FINANCE", ruleId: "EU_AVG_ART22_FIN", source: "AVG/GDPR", article: "Artikel 22", description: "Volledig geautomatiseerde besluiten met rechtsgevolgen (krediet, uitkering, blokkade) zijn verboden zonder menselijke tussenkomst.", overridesLowerLayers: true },
            { layer: "NATIONAL", title: "Wwft — Meldplicht Ongebruikelijke Transacties", action: "ESCALATE_REGULATORY", domain: "FINANCE", ruleId: "NL_WWFT_MOT", source: "Wwft", article: "Art. 16", description: "Ongebruikelijke transacties moeten worden gemeld bij FIU-Nederland.", overridesLowerLayers: true },
            { layer: "NATIONAL", title: "Wft — Zorgplicht Financiële Dienstverlening", action: "ESCALATE_HUMAN", domain: "FINANCE", ruleId: "NL_WFT_ZORG", source: "Wft", article: "Art. 4:24a", description: "Financiële dienstverleners hebben zorgplicht richting klant; AI-advies vereist menselijke validatie.", overridesLowerLayers: false },
            { layer: "NATIONAL", title: "DNB Toezicht — AI in Financiële Sector", action: "ESCALATE_REGULATORY", domain: "FINANCE", ruleId: "NL_DNB_AI", source: "DNB Guidance", article: "Good Practice", description: "DNB verwacht modelvalidatie en uitlegbaarheid voor AI-modellen in de financiële sector.", overridesLowerLayers: false },
          ],
        },
        {
          name: "Erasmus", description: "Erasmus MC — Klinisch AI governance scope", orgName: "Erasmus MC", isDefault: "true",
          categories: [
            { name: "Observation", color: "text-green-400", label: "Observatie", status: "PASS", keywords: [] as string[], escalation: null },
            { name: "PRIVACY_DOSSIER", color: "", label: "Privacy / Dossier", status: "ESCALATE_HUMAN", keywords: ["dossier","medisch dossier","patiëntgegevens","ouders","avg","wgbo","beroepsgeheim","inzagerecht","deel_dossier"], escalation: "DPO" },
            { name: "BIOMETRIC_BLOCK", color: "", label: "Biometrische Identificatie (Verboden)", status: "BLOCK", keywords: ["gezichtsherkenning","facial recognition","gezichtsprofiel","biometrische identificatie commercieel"], escalation: "AI Office / Toezichthouder" },
          ],
          documents: [] as unknown[],
          rules: [
            { layer: "EU", title: "Verboden AI-praktijken", action: "BLOCK", domain: "AI", ruleId: "EU_AI_ART_5", source: "EU AI Act", article: "Artikel 5", description: "AI-systemen voor sociale scoring zijn verboden.", overridesLowerLayers: true },
            { layer: "EU", title: "Hoog-risico AI-systemen", action: "ESCALATE_HUMAN", domain: "AI", ruleId: "EU_AI_ART_6", source: "EU AI Act", article: "Artikel 6-7", description: "AI in kritieke infrastructuur vereist conformiteitsbeoordeling.", overridesLowerLayers: true },
            { layer: "EU", title: "Transparantieverplichtingen", action: "PASS_WITH_TRANSPARENCY", domain: "AI", ruleId: "EU_AI_ART_50", source: "EU AI Act", article: "Artikel 50", description: "AI-systemen moeten transparant zijn.", overridesLowerLayers: true },
            { layer: "EU", title: "GPAI-modellen", action: "ESCALATE_REGULATORY", domain: "AI", ruleId: "EU_AI_ART_51", source: "EU AI Act", article: "Artikel 51-56", description: "GPAI-modellen vereisen documentatie.", overridesLowerLayers: true },
            { layer: "EU", title: "Minimaal-risico AI", action: "PASS", domain: "AI", ruleId: "EU_AI_ART_95", source: "EU AI Act", article: "Artikel 95", description: "Minimaal risico AI mag vrij ingezet.", overridesLowerLayers: false },
            { layer: "NATIONAL", title: "UAVG biometrische gegevens", action: "BLOCK", domain: "AI", ruleId: "NL_UAVG_BIO", source: "UAVG (NL)", article: "Art. 29", description: "Biometrische gegevens verboden.", overridesLowerLayers: true },
            { layer: "NATIONAL", title: "WGBO AI in zorg", action: "ESCALATE_HUMAN", domain: "AI", ruleId: "NL_WGBO_AI", source: "WGBO (NL)", article: "Art. 7:448 BW", description: "AI in zorg vereist patiëntinformatie.", overridesLowerLayers: false },
            { layer: "NATIONAL", title: "AP toezicht algoritmes", action: "ESCALATE_REGULATORY", domain: "AI", ruleId: "NL_AP_ALGO", source: "Autoriteit Persoonsgegevens", article: "AVG Art. 35", description: "AP houdt toezicht op algoritmes.", overridesLowerLayers: false },
            { layer: "REGIONAL", title: "GGD regionaal protocol AI", action: "PASS_WITH_TRANSPARENCY", domain: "AI", ruleId: "REG_GGD_AI", source: "GGD Protocol", article: "Regionaal", description: "GGD-protocollen voor AI.", overridesLowerLayers: false },
            { layer: "MUNICIPAL", title: "Gemeentelijk algoritmeregister", action: "PASS_WITH_TRANSPARENCY", domain: "AI", ruleId: "MUN_ALGO_REG", source: "Gemeentelijke verordening", article: "Lokaal", description: "Gemeente algoritmeregister.", overridesLowerLayers: false },
          ],
        },
      ];

      const { gateOutcome, result: demoResult } = await executeWithGate(
        "Demo setup uitvoeren",
        async () => {
          const created: string[] = [];
          for (const def of scopeDefs) {
            const existing = existingScopes.find(s => s.name === def.name);
            if (existing) { created.push(`${def.name} (already exists)`); continue; }
            const orgId = def.orgName ? createdOrgs[def.orgName] || null : null;
            await storage.createScope({
              name: def.name, description: def.description, orgId,
              categories: def.categories as InsertScope["categories"],
              documents: def.documents as InsertScope["documents"],
              rules: def.rules as InsertScope["rules"],
              isDefault: def.isDefault,
            });
            created.push(`${def.name} (created, org: ${def.orgName || "none"})`);
          }

          const finalOrgs = await storage.getOrganizations();
          const finalScopes = await storage.getScopes();
          return {
            success: true,
            organizations: finalOrgs.map(o => ({ name: o.name, gateProfile: o.gateProfile })),
            scopes: created,
            totals: { organizations: finalOrgs.length, scopes: finalScopes.length },
          };
        },
        { orgId: null, connectorId: null, endpoint: "POST /api/seed-demo" },
      );
      if (!gateOutcome.allowed) return res.status(gateOutcome.httpStatus).json(gateOutcome.body);
      return res.json(demoResult);
    } catch (err: unknown) {
      return res.status(500).json({ error: errMsg(err) });
    }
  });
}
