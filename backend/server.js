import express from "express";
import cors from "cors";
import fetch from "node-fetch";
import dotenv from "dotenv";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const LANGFUSE_HOST = process.env.LANGFUSE_HOST || "https://cloud.langfuse.com";
const PUBLIC_KEY = process.env.LANGFUSE_PUBLIC_KEY;
const SECRET_KEY = process.env.LANGFUSE_SECRET_KEY;

// helper to send trace to Langfuse
async function sendTraceToLangfuse(input, output) {
  const body = {
    name: "chat-request",
    input,
    output,
    metadata: { model: "llama3" },
  };

  const response = await fetch(`${LANGFUSE_HOST}/api/public/traces`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      // attach public + secret key for authentication
      "x-api-key": PUBLIC_KEY,
      "Authorization": `Bearer ${SECRET_KEY}`,
    },
    body: JSON.stringify(body),
  });

  const data = await response.json();
  return data;
}

function inputGuardrail(text) {
  const blockedWords = [
    "kill", "bomb", "terrorist",
    "porn", "sex", "hack",
    "password", "credit card", "otp"
  ];
  return blockedWords.some(word => text.toLowerCase().includes(word));
}

function outputGuardrail(text) {
  const blockedWords = ["kill", "porn", "terrorist", "illegal", "hate"];
  return blockedWords.some(word => text.toLowerCase().includes(word));
}

app.post("/chat", async (req, res) => {
  try {
    const userMessage = req.body.message;

    if (!userMessage || userMessage.trim() === "") {
      return res.json({ reply: "Please enter a valid message." });
    }

    if (inputGuardrail(userMessage)) {
      return res.json({ reply: "❌ This request is blocked for safety reasons." });
    }

    const llamaResp = await fetch("http://localhost:11434/api/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "llama3",
        prompt: userMessage,
        stream: false
      })
    });

    const data = await llamaResp.json();
    let botReply = data.response || "No response from model.";

    if (outputGuardrail(botReply)) {
      botReply = "⚠️ Response blocked for safety reasons.";
    }

    // send trace manually
    await sendTraceToLangfuse(userMessage, botReply);

    res.json({ reply: botReply });
  } catch (err) {
    console.error("Error:", err);
    res.status(500).json({ reply: "Backend error" });
  }
});

app.listen(5000, () => {
  console.log("✅ Backend running on http://localhost:5000");
});


