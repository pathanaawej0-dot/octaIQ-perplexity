import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";

const apiKey = process.env.GEMINI_API_KEY || "";
const genAI = new GoogleGenerativeAI(apiKey);

export async function POST(req: NextRequest) {
  try {
    const { message, history } = await req.json();

    if (!message) {
      return NextResponse.json({ error: "Message is required" }, { status: 400 });
    }

    const model = genAI.getGenerativeModel({ model: "gemini-pro" });

    // Construct the prompt
    // We want the AI to respond to the user AND generate notes.
    // However, Gemini doesn't support multiple outputs natively in a simple way without structure.
    // We can ask it to output JSON or a specific format.

    // History handling is a bit tricky with single-turn prompt vs chat session.
    // For simplicity, we'll start a chat session if history exists, or just append context.

    // Let's use startChat for better context handling if possible, but the JSON requirement might be tricky with streaming.
    // Let's stick to generating content with a structured prompt.
    // Ideally we should pass history.

    let historyText = "";
    if (history && Array.isArray(history)) {
        historyText = history.map((h: { role: string; text: string }) => `${h.role === 'user' ? 'Student' : 'Tutor'}: ${h.text}`).join("\n");
    }

    const fullPrompt = `
    You are an AI tutor. Engage in a conversation with the student.

    Conversation History:
    ${historyText}

    Student: ${message}

    Task:
    1. Respond to the student helpfully.
    2. Extract key notes from the current interaction that are worth remembering.

    Output Format (JSON):
    {
      "response": "Your response to the student here...",
      "notes": "Key notes in markdown format..."
    }

    If no notes are needed, set "notes" to null or empty string.
    DO NOT include markdown code blocks (like \`\`\`json) in the output, just the raw JSON string.
    `;

    const result = await model.generateContent(fullPrompt);
    const response = await result.response;
    let text = response.text();

    // Clean up potentially wrapped JSON
    text = text.replace(/```json/g, "").replace(/```/g, "").trim();

    let parsedResponse;
    try {
        parsedResponse = JSON.parse(text);
    } catch {
        // Fallback if AI fails to generate JSON
        console.error("Failed to parse JSON from AI", text);
        parsedResponse = {
            response: text,
            notes: ""
        };
    }

    return NextResponse.json(parsedResponse);

  } catch (error: unknown) {
    console.error("Error in AI API:", error);
    const errorMessage = error instanceof Error ? error.message : "An unknown error occurred";
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
