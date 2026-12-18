import express from "express";
import http from "http";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import {
  applyVerifiedMarketOverrides,
  generateRealtimeMarketPrices,
  MarketCitation,
} from "./server/marketPrices";
import { handleUssdRequest, normalizeNigerianPhone } from "./server/ussdEngine";

function extractSearchCitations(interaction: any): MarketCitation[] {
  const seen = new Set<string>();
  const citations: MarketCitation[] = [];

  const pushUrl = (url?: unknown, title?: unknown) => {
    if (typeof url !== 'string' || !/^https?:\/\//i.test(url)) return;
    if (seen.has(url)) return;
    seen.add(url);
    citations.push({
      title: typeof title === 'string' && title.trim() ? title.trim().slice(0, 110) : url,
      url,
    });
  };

  const outputs = Array.isArray(interaction?.outputs) ? interaction.outputs : [];
  for (const out of outputs) {
    const annotations = Array.isArray(out?.annotations) ? out.annotations : [];
    for (const ann of annotations) {
      pushUrl(ann?.url, ann?.title);
    }
    const contentList = Array.isArray(out?.content) ? out.content : [];
    for (const item of contentList) {
      const itemAnns = Array.isArray(item?.annotations) ? item.annotations : [];
      for (const ann of itemAnns) {
        pushUrl(ann?.url, ann?.title);
      }
    }
  }

  return citations.slice(0, 6);
}

function extractFirstJsonObject(raw: string): Record<string, any> | null {
  const cleaned = raw.replace(/```json|```/gi, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    return null;
  }
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  const PORT = 3000;

  // Increase payload limit for base64 images & support form-urlencoded USSD telco webhooks
  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ extended: false, limit: '1mb' }));

  const geminiApiKey = process.env.GEMINI_API_KEY;
  const geminiClient = geminiApiKey
    ? new GoogleGenAI({
        apiKey: geminiApiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      })
    : null;

  // Real-Time Daily Market Price Trends API across major Nigerian regional wholesale hubs
  app.get("/api/market-prices", (req, res) => {
    try {
      const produce = typeof req.query.produce === 'string' ? req.query.produce : undefined;
      const data = generateRealtimeMarketPrices(produce);
      res.setHeader('Cache-Control', 'no-cache');
      res.json(data);
    } catch (error) {
      console.error("Error generating market prices:", error);
      res.status(500).json({ error: "Failed to generate market prices" });
    }
  });

  app.get("/api/market-prices/:produce", (req, res) => {
    try {
      const produce = req.params.produce;
      const data = generateRealtimeMarketPrices(produce);
      res.setHeader('Cache-Control', 'no-cache');
      res.json(data);
    } catch (error) {
      console.error("Error generating market price for commodity:", error);
      res.status(500).json({ error: "Failed to generate commodity price" });
    }
  });

  // Search-grounded verification of Nigerian produce spot rates + Diesel AGO / PMS pump rates
  app.post("/api/market-prices/verify", async (req, res) => {
    try {
      if (!geminiClient) {
        return res.status(503).json({
          error: "Gemini API key is not configured on the server. Check Settings > Secrets.",
        });
      }

      const todayLabel = new Date().toLocaleDateString('en-NG', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });

      const prompt = [
        `Today is ${todayLabel}. Search current Nigerian agricultural market price reports (Garri / Cassava 50kg bag, Grain Maize 100kg bag, White Guinea Yam 100 tubers across Mile 12 Lagos, Bodija Ibadan, Dawanau Kano, Zaki Biam Benue) AND current Nigerian pump/depot fuel prices for Automotive Gas Oil (Diesel AGO) and Petrol (PMS) in Naira per litre.`,
        `Respond ONLY with a single raw JSON object (no markdown fences) matching this exact structure using numeric estimates grounded in today's search results:`,
        `{`,
        `  "dieselPriceNairaPerLitre": number,`,
        `  "pmsPriceNairaPerLitre": number,`,
        `  "haulageBenchmarkNote": "short 1-sentence Nigerian haulage and fuel rate summary",`,
        `  "producePrices": {`,
        `    "cassava": { "mile_12": number, "bodija": number, "dawanau": number },`,
        `    "maize": { "mile_12": number, "bodija": number, "dawanau": number },`,
        `    "yam": { "mile_12": number, "bodija": number, "dawanau": number, "zaki_biam": number }`,
        `  }`,
        `}`,
      ].join('\n');

      const interaction = await geminiClient.interactions.create({
        model: 'gemini-4-hydrogen',
        input: prompt,
        tools: [{ type: 'google_search' }],
        store: false,
      });

      const outputText = interaction.output_text || '';
      const parsed = extractFirstJsonObject(outputText);
      const citations = extractSearchCitations(interaction);

      if (!parsed) {
        return res.status(502).json({
          error: "Search verification returned an unreadable response. Try refreshing in a moment.",
        });
      }

      applyVerifiedMarketOverrides({
        dieselPriceNairaPerLitre: parsed.dieselPriceNairaPerLitre,
        pmsPriceNairaPerLitre: parsed.pmsPriceNairaPerLitre,
        haulageBenchmarkNote: parsed.haulageBenchmarkNote,
        producePrices: parsed.producePrices,
        verifiedSources: citations,
      });

      const produce = typeof req.body?.produce === 'string' ? req.body.produce : undefined;
      res.json(generateRealtimeMarketPrices(produce));
    } catch (error: any) {
      console.error("Error verifying live market rates:", error);
      res.status(500).json({
        error: error?.message || "Failed to verify live market prices and diesel rates.",
      });
    }
  });

  // Telco gateway capability status (booleans only — never exposes secret values)
  app.get("/api/telco/status", (_req, res) => {
    const provider = process.env.TELCO_PROVIDER === 'termii' ? 'termii' : 'africastalking';
    const africaTalkingConfigured = Boolean(
      process.env.AFRICASTALKING_API_KEY && process.env.AFRICASTALKING_USERNAME
    );
    const termiiConfigured = Boolean(process.env.TERMII_API_KEY);
    const webhookSecretEnabled = Boolean(process.env.USSD_WEBHOOK_SECRET);

    res.json({
      provider,
      africaTalkingConfigured,
      termiiConfigured,
      smsReady: africaTalkingConfigured || termiiConfigured,
      webhookSecretEnabled,
      ussdCode: '*384*77#',
      ussdCallbackPath: '/api/ussd/callback',
    });
  });

  // Live USSD (*384*77#) endpoint shared by Africa's Talking form webhooks and the feature-phone simulator
  app.post("/api/ussd/callback", (req, res) => {
    try {
      const contentType = String(req.headers['content-type'] || '');
      const isSimulator = req.body?.mode === 'simulator';
      const configuredSecret = process.env.USSD_WEBHOOK_SECRET;

      if (configuredSecret && !isSimulator) {
        const providedSecret =
          String(req.headers['x-ussd-secret'] || req.query?.token || '');
        if (providedSecret !== configuredSecret) {
          return res.status(401).type('text/plain').send('END Unauthorized gateway request');
        }
      }

      const sessionId = typeof req.body?.sessionId === 'string' ? req.body.sessionId : 'sim_session';
      const phoneNumber = typeof req.body?.phoneNumber === 'string' ? req.body.phoneNumber : '+2348030000000';
      const serviceCode = typeof req.body?.serviceCode === 'string' ? req.body.serviceCode : '*384*77#';
      const text = typeof req.body?.text === 'string' ? req.body.text : '';

      const result = handleUssdRequest({ sessionId, phoneNumber, serviceCode, text });

      if (isSimulator || contentType.includes('application/json')) {
        return res.json(result);
      }

      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      return res.status(200).send(result.rawResponse);
    } catch (error) {
      console.error("USSD callback error:", error);
      return res.status(500).type('text/plain').send('END Temporary service error. Try again.');
    }
  });

  // Live SMS alert dispatcher for Africa's Talking & Termii gateways
  app.post("/api/sms/send", async (req, res) => {
    try {
      const rawPhone = typeof req.body?.to === 'string' ? req.body.to : '';
      const rawMessage = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
      const requestedProvider =
        req.body?.provider === 'termii'
          ? 'termii'
          : req.body?.provider === 'africastalking'
            ? 'africastalking'
            : process.env.TELCO_PROVIDER === 'termii'
              ? 'termii'
              : 'africastalking';

      const normalizedPhone = normalizeNigerianPhone(rawPhone);
      if (!normalizedPhone) {
        return res.status(400).json({
          ok: false,
          error: 'Enter a valid Nigerian phone number (e.g. 08031234567 or +2348031234567).',
        });
      }

      if (!rawMessage || rawMessage.length > 480) {
        return res.status(400).json({
          ok: false,
          error: 'SMS message must be between 1 and 480 characters.',
        });
      }

      if (requestedProvider === 'termii') {
        const apiKey = process.env.TERMII_API_KEY;
        const senderId = process.env.TERMII_SENDER_ID || 'AgriPulse';
        if (!apiKey) {
          return res.status(503).json({
            ok: false,
            configured: false,
            provider: 'termii',
            normalizedTo: normalizedPhone,
            error:
              'TERMII_API_KEY is not configured in Settings > Secrets. Add your key to send live Nigerian SMS alerts.',
          });
        }

        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 10000);
        const gatewayRes = await fetch('https://v3.api.termii.com/api/sms/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            to: normalizedPhone.replace(/^\+/, ''),
            from: senderId,
            sms: rawMessage,
            type: 'plain',
            channel: 'generic',
            api_key: apiKey,
          }),
          signal: controller.signal,
        });
        clearTimeout(timeout);

        const gatewayJson: any = await gatewayRes.json().catch(() => ({}));
        if (!gatewayRes.ok || (gatewayJson.code && gatewayJson.code !== 'ok')) {
          return res.status(502).json({
            ok: false,
            configured: true,
            provider: 'termii',
            error: gatewayJson?.message || `Termii gateway error (${gatewayRes.status})`,
          });
        }

        return res.json({
          ok: true,
          provider: 'termii',
          to: normalizedPhone,
          messageId: gatewayJson?.message_id || 'termii_dispatched',
          status: gatewayJson?.message || 'Dispatched',
        });
      }

      // Default: Africa's Talking
      const atApiKey = process.env.AFRICASTALKING_API_KEY;
      const atUsername = process.env.AFRICASTALKING_USERNAME;
      const atShortcode = process.env.AFRICASTALKING_SHORTCODE;
      if (!atApiKey || !atUsername) {
        return res.status(503).json({
          ok: false,
          configured: false,
          provider: 'africastalking',
          normalizedTo: normalizedPhone,
          error:
            "AFRICASTALKING_API_KEY and AFRICASTALKING_USERNAME are not configured in Settings > Secrets. Add them to dispatch live SMS.",
        });
      }

      const form = new URLSearchParams({
        username: atUsername,
        to: normalizedPhone,
        message: rawMessage,
      });
      if (atShortcode) {
        form.set('from', atShortcode);
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000);
      const isSandbox = atUsername.toLowerCase() === 'sandbox';
      const endpoint = isSandbox
        ? 'https://api.sandbox.africastalking.com/version1/messaging'
        : 'https://api.africastalking.com/version1/messaging';

      const atRes = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/x-www-form-urlencoded',
          apiKey: atApiKey,
        },
        body: form.toString(),
        signal: controller.signal,
      });
      clearTimeout(timeout);

      const atJson: any = await atRes.json().catch(() => ({}));
      const recipient = atJson?.SMSMessageData?.Recipients?.[0];
      if (!atRes.ok || !recipient || (recipient.statusCode && recipient.statusCode >= 400)) {
        return res.status(502).json({
          ok: false,
          configured: true,
          provider: 'africastalking',
          error:
            recipient?.status ||
            atJson?.SMSMessageData?.Message ||
            `Africa's Talking gateway error (${atRes.status})`,
        });
      }

      return res.json({
        ok: true,
        provider: 'africastalking',
        to: normalizedPhone,
        messageId: recipient?.messageId || 'at_dispatched',
        status: recipient?.status || 'Sent',
      });
    } catch (error: any) {
      console.error("SMS gateway error:", error);
      return res.status(500).json({
        ok: false,
        error: error?.message || 'Failed to dispatch SMS through gateway.',
      });
    }
  });

  app.post("/api/scan-crop", async (req, res) => {
    try {
      const { imageBase64, clusterContext, cropHint } = req.body || {};
      if (!imageBase64 || typeof imageBase64 !== 'string') {
        return res.status(400).json({ error: "No leaf image provided for diagnosis." });
      }

      if (!geminiClient) {
        return res.status(500).json({
          error: "Gemini API key is not configured on the server. Check Settings > Secrets.",
        });
      }

      const match = imageBase64.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,/);
      const mimeType = match ? match[1] : 'image/jpeg';
      const base64Data = imageBase64.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, "");

      const contextText = [
        clusterContext ? `Nigerian agro-cluster context: ${clusterContext}.` : '',
        cropHint ? `Farmer-reported crop hint: ${cropHint}.` : '',
        'Inspect the leaf image carefully for visible lesions, chlorosis, mosaic patterns, blight, necrosis, or pest feeding damage, or confirm if the foliage appears healthy.',
      ]
        .filter(Boolean)
        .join(' ');

      const interaction = await geminiClient.interactions.create({
        model: 'gemini-4-hydrogen',
        system_instruction:
          'You are an expert Nigerian and West African plant pathologist and extension agronomist. Analyze the uploaded crop leaf photo honestly and accurately. Recommend practical local organic remedies and NAFDAC-registered Nigerian agrochemical treatments with safe dosage guidance.',
        input: [
          {
            type: 'image',
            mime_type: mimeType,
            data: base64Data,
          },
          {
            type: 'text',
            text: contextText,
          },
        ],
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              cropIdentified: {
                type: 'string',
                description: 'Likely crop species (e.g., Cassava, Maize, Tomato, Yam, Rice).',
              },
              name: {
                type: 'string',
                description: "Specific disease or pest name, or 'Healthy Foliage' if no disease is visible.",
              },
              severity: {
                type: 'string',
                enum: ['Healthy', 'Mild', 'Moderate', 'Severe'],
                description: 'Overall visible infection or stress severity.',
              },
              confidence: {
                type: 'number',
                description: 'Diagnostic confidence percentage from 0 to 100.',
              },
              symptomsObserved: {
                type: 'array',
                items: { type: 'string' },
                description: '2 to 3 concise visual symptoms observed in the photo.',
              },
              organicTreatment: {
                type: 'string',
                description: 'Actionable organic or cultural control steps using locally available Nigerian farm inputs.',
              },
              chemicalTreatment: {
                type: 'string',
                description: 'Targeted agrochemical treatment guidance or note that no chemical spray is required if healthy.',
              },
              yieldImpact: {
                type: 'string',
                description: 'Estimated harvest yield impact and urgency window.',
              },
              preventionTip: {
                type: 'string',
                description: 'Practical preventive step for the next planting cycle.',
              },
            },
            required: [
              'cropIdentified',
              'name',
              'severity',
              'confidence',
              'symptomsObserved',
              'organicTreatment',
              'chemicalTreatment',
              'yieldImpact',
              'preventionTip',
            ],
          },
        },
      });

      const rawJson = interaction.output_text?.trim();
      if (!rawJson) {
        throw new Error("Empty diagnostic output returned by Gemini API.");
      }

      const parsedResponse = JSON.parse(rawJson);
      res.json({
        ...parsedResponse,
        analysisMode: 'gemini-4-hydrogen',
      });
    } catch (error: any) {
      console.error("Error scanning crop:", error);
      const status = typeof error?.status === 'number' ? error.status : 500;
      const message = error?.message || "Failed to analyze crop leaf image.";
      res.status(status >= 400 && status < 600 ? status : 500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const hmrConfig = process.env.DISABLE_HMR === "true" ? false : { server: httpServer };
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrConfig,
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
