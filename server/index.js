import cors from "cors";
import dotenv from "dotenv";
import express from "express";
import { GoogleGenAI } from "@google/genai";

dotenv.config();

const app = express();
const port = process.env.PORT || 5050;
const swiftyBaseUrl = process.env.SWIFTYEX_BASE_URL || "http://localhost:8000";
const geminiModel = process.env.GEMINI_MODEL || "gemini-2.5-flash";
const gemini = process.env.GEMINI_API_KEY ? new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY }) : null;

app.use(cors());
app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "Swifty Shield AI" });
});

app.post("/api/analyze-message", async (req, res) => {
  const { message = "" } = req.body || {};
  const fallback = analyzeMessage(message);

  try {
    const result = await analyzeMessageWithGemini(message);
    res.json(result);
  } catch (error) {
    console.warn("Gemini message analysis fallback:", error.message);
    res.json(fallback);
  }
});

app.post("/api/analyze-wallet", async (req, res) => {
  const { address = "" } = req.body || {};
  const fallback = analyzeWallet(address);

  try {
    const result = await analyzeWalletWithGemini(address);
    res.json(result);
  } catch (error) {
    console.warn("Gemini wallet analysis fallback:", error.message);
    res.json(fallback);
  }
});

app.post("/api/swiftyex/:resource", async (req, res) => {
  const allowed = new Set(["me", "wallets", "transactions"]);
  const { resource } = req.params;
  if (!allowed.has(resource)) {
    return res.status(404).json({ error: "Unsupported SwiftyEx resource." });
  }

  try {
    const response = await fetch(`${swiftyBaseUrl}/miniapp/${resource}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(req.body || { initData: "" })
    });
    const data = await response.json();
    res.status(response.status).json(data);
  } catch (error) {
    res.status(502).json({
      error: "SwiftyEx API unavailable.",
      fallback: true,
      message: error.message
    });
  }
});

app.get("/api/swiftyex/rates", async (_req, res) => {
  try {
    const response = await fetch(`${swiftyBaseUrl}/miniapp/rates`);
    const data = await response.json();
    res.status(response.status).json(data);
  } catch (error) {
    res.status(502).json({
      error: "SwiftyEx rates unavailable.",
      fallback: true,
      message: error.message
    });
  }
});

app.listen(port, () => {
  console.log(`Swifty Shield AI API running on http://localhost:${port}`);
});

function analyzeMessage(message) {
  const text = String(message).toLowerCase();
  const checks = [
    { hit: /guaranteed|receive|double|profit|returns/.test(text), reason: "Guaranteed returns detected." },
    { hit: /instant|now|urgent|today|limited/.test(text), reason: "Urgency language detected." },
    { hit: /send|usdt|wallet|airdrop|claim/.test(text), reason: "Common scam pattern identified." }
  ];
  const reasons = checks.filter((check) => check.hit).map((check) => check.reason);
  const score = Math.min(100, 20 + reasons.length * 26 + (text.length > 80 ? 8 : 0));
  return {
    score,
    level: score >= 75 ? "High" : score >= 45 ? "Medium" : "Safe",
    reasons: reasons.length ? reasons : ["No major scam pattern detected."],
    source: "local"
  };
}

function analyzeWallet(address) {
  const value = String(address);
  const short = value.length < 24;
  const invalidPrefix = !/^0x|^bc1|^1|^3/i.test(value);
  const repeated = /(.)\1{5,}/.test(value);
  const score = 20 + (short ? 25 : 0) + (invalidPrefix ? 20 : 0) + (repeated ? 30 : 15);
  return {
    level: score >= 70 ? "High" : score >= 45 ? "Medium" : "Low",
    score,
    reasons: [
      short ? "Address format looks incomplete." : "New wallet.",
      invalidPrefix ? "Unknown source." : "Recognized crypto address format.",
      repeated ? "Suspicious activity pattern detected." : "Suspicious activity requires external verification."
    ],
    source: "local"
  };
}

async function analyzeMessageWithGemini(message) {
  if (!gemini) throw new Error("GEMINI_API_KEY is not configured.");
  if (!String(message).trim()) throw new Error("Message is empty.");

  const response = await gemini.models.generateContent({
    model: geminiModel,
    contents: [
      {
        role: "user",
        parts: [
          {
            text: [
              "You are Swifty Shield AI, a crypto scam-risk analyst for a Telegram mini app.",
              "Analyze this suspicious crypto message and return only valid JSON.",
              "Score risk from 0 to 100. Use level Safe, Medium, or High.",
              "Give 1 to 4 short reasons that are clear to a non-technical crypto user.",
              "",
              `Message: ${message}`
            ].join("\n")
          }
        ]
      }
    ],
    config: {
      temperature: 0.2,
      responseMimeType: "application/json",
      responseSchema: {
        type: "object",
        properties: {
          score: { type: "number" },
          level: { type: "string", enum: ["Safe", "Medium", "High"] },
          reasons: {
            type: "array",
            items: { type: "string" }
          }
        },
        required: ["score", "level", "reasons"]
      }
    }
  });

  return normalizeRiskResult(parseGeminiJson(response), "message");
}

async function analyzeWalletWithGemini(address) {
  if (!gemini) throw new Error("GEMINI_API_KEY is not configured.");
  if (!String(address).trim()) throw new Error("Wallet address is empty.");

  const response = await gemini.models.generateContent({
    model: geminiModel,
    contents: [
      {
        role: "user",
        parts: [
          {
            text: [
              "You are Swifty Shield AI, a crypto wallet risk assistant.",
              "Analyze this wallet address format and risk signals.",
              "Do not claim on-chain facts unless they are inferable from the address text.",
              "Return only valid JSON. Score risk from 0 to 100. Use level Low, Medium, or High.",
              "Give 1 to 4 short reasons such as new wallet, unknown source, invalid format, or suspicious pattern.",
              "",
              `Wallet address: ${address}`
            ].join("\n")
          }
        ]
      }
    ],
    config: {
      temperature: 0.2,
      responseMimeType: "application/json",
      responseSchema: {
        type: "object",
        properties: {
          score: { type: "number" },
          level: { type: "string", enum: ["Low", "Medium", "High"] },
          reasons: {
            type: "array",
            items: { type: "string" }
          }
        },
        required: ["score", "level", "reasons"]
      }
    }
  });

  return normalizeRiskResult(parseGeminiJson(response), "wallet");
}

function parseGeminiJson(response) {
  const text = typeof response.text === "function" ? response.text() : response.text;
  if (!text) throw new Error("Gemini returned an empty response.");
  return JSON.parse(text);
}

function normalizeRiskResult(result, type) {
  const score = Number.isFinite(Number(result.score))
    ? Math.max(0, Math.min(100, Math.round(Number(result.score))))
    : type === "wallet"
      ? 45
      : 50;

  const allowedLevels = type === "wallet" ? ["Low", "Medium", "High"] : ["Safe", "Medium", "High"];
  const level = allowedLevels.includes(result.level)
    ? result.level
    : score >= 75
      ? "High"
      : score >= 45
        ? "Medium"
        : type === "wallet"
          ? "Low"
          : "Safe";

  const reasons = Array.isArray(result.reasons)
    ? result.reasons.filter((reason) => typeof reason === "string" && reason.trim()).slice(0, 4)
    : [];

  return {
    score,
    level,
    reasons: reasons.length ? reasons : ["Gemini completed the analysis without detailed reasons."],
    source: "gemini"
  };
}
