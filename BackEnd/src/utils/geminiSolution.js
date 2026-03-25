const { GoogleGenerativeAI } = require("@google/generative-ai");

function parseInputKeys(inputStr) {
  if (!inputStr || typeof inputStr !== "string") return [];

  const keys = [];
  const pairs = inputStr.trim().split(/,(?=\s*\w+\s*=)/);
  for (const pair of pairs) {
    const eqIndex = pair.indexOf("=");
    if (eqIndex === -1) continue;
    const key = pair.substring(0, eqIndex).trim();
    if (!key) continue;
    keys.push(key);
  }
  return keys;
}

function sanitizeSolutionPayload(parsed) {
  const explanation =
    typeof parsed?.explanation === "string" ? parsed.explanation.trim() : "";

  const code = parsed?.code || {};
  const python = typeof code?.python === "string" ? code.python : "";
  const java = typeof code?.java === "string" ? code.java : "";
  const cpp = typeof code?.cpp === "string" ? code.cpp : "";

  return {
    explanation,
    code: {
      python,
      java,
      cpp,
    },
  };
}

const SYSTEM_PROMPT =
  "You are an expert competitive programming instructor. You will be given a coding problem and you must produce a solution explanation and code in multiple languages. Return ONLY valid JSON with EXACTLY two keys: 'explanation' (a Markdown string) and 'code' (an object with EXACTLY keys: 'python', 'java', 'cpp', each a string). Do not wrap JSON in markdown fences. Ensure the code defines a function named solve with the exact argument list provided, and returns a JSON-serializable result. For Java, the solve method must be static and callable as solve(...).";

async function generateGeminiProblemSolution(problem) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    const err = new Error("GEMINI_API_KEY is not set on the server");
    err.code = "MISSING_GEMINI_KEY";
    throw err;
  }

  const argKeys = parseInputKeys(problem?.sampleTestcases?.[0]?.input);
  const signatureHint = argKeys.length ? `solve(${argKeys.join(", ")})` : "solve(...)";

  const promptParts = [];
  promptParts.push(`Title: ${problem?.title || ""}`);
  promptParts.push(`Difficulty: ${problem?.difficulty || ""}`);
  if (Array.isArray(problem?.constraints) && problem.constraints.length) {
    promptParts.push(`Constraints:\n- ${problem.constraints.join("\n- ")}`);
  }
  if (typeof problem?.timeLimit === "number") {
    promptParts.push(`Time limit: ${problem.timeLimit} seconds`);
  }
  promptParts.push("Problem statement:");
  promptParts.push(String(problem?.description || ""));

  if (Array.isArray(problem?.sampleTestcases) && problem.sampleTestcases.length) {
    const samples = problem.sampleTestcases
      .slice(0, 3)
      .map((tc, idx) => {
        const input = String(tc?.input || "");
        const output = String(tc?.output || "");
        return `Sample ${idx + 1}\nInput: ${input}\nOutput: ${output}`;
      })
      .join("\n\n");
    promptParts.push(`Sample testcases:\n${samples}`);
  }

  const pythonSig = argKeys.length ? `def solve(${argKeys.join(", ")}):` : "def solve(*args):";
  const javaSig = argKeys.length
    ? `public static Object solve(${argKeys.map(() => "Object").join(", ")})`
    : "public static Object solve(Object... args)";
  const cppSig = argKeys.length
    ? `auto solve(/* choose types */ ${argKeys.map((k) => `/*type*/ ${k}`).join(", ")} )`
    : "auto solve()";

  promptParts.push(
    [
      "Implementation requirements:",
      `- Your solution MUST define a function named solve and it will be invoked like: ${signatureHint}`,
      argKeys.length
        ? `- Use the parameter names exactly: ${argKeys.join(", ")}`
        : "- Parameter names are not provided; use a variadic solve for Python/Java and solve() for C++.",
      `- Python signature: ${pythonSig}`,
      `- Java signature: ${javaSig}`,
      `- C++ signature: ${cppSig}`,
      "- Do not read from stdin; parameters are already provided by the runner wrapper.",
      "- Return the computed answer (not printed).",
      "- Explanation should include approach + complexity and any edge cases.",
    ].join("\n"),
  );

  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({
    model: "gemini-flash-latest",
    systemInstruction: SYSTEM_PROMPT,
    generationConfig: {
      responseMimeType: "application/json",
      temperature: 0.2,
    },
  });

  const result = await model.generateContent(promptParts.join("\n\n"));
  const rawText = result?.response?.text?.() ?? "";

  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch (e) {
    const err = new Error("Gemini returned invalid JSON");
    err.code = "GEMINI_INVALID_JSON";
    err.raw = rawText;
    throw err;
  }

  const sanitized = sanitizeSolutionPayload(parsed);
  if (!sanitized.explanation) {
    const err = new Error("Gemini JSON did not include a valid explanation");
    err.code = "GEMINI_BAD_SCHEMA";
    err.raw = parsed;
    throw err;
  }

  return sanitized;
}

module.exports = {
  generateGeminiProblemSolution,
};
