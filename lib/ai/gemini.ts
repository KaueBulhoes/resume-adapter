export type RequirementMatch = "strong" | "adjacent" | "missing";

export type JobAnalysis = {
  roleName: string | null;
  company: string | null;
  recruiterName: string | null;
  recruiterEmail: string | null;
  briefDescription: string;
  requirements: Array<{
    requirement: string;
    match: RequirementMatch;
    evidence: string;
    suggestedChange: string | null;
  }>;
  resumeChanges: Array<{
    section: string;
    category: "professional_experience" | "summary" | "project" | "skills";
    currentText: string;
    suggestedText: string;
    rationale: string;
  }>;
  linkedinMessage: string;
  emailSubject: string;
  emailMessage: string;
};

function parseModelJson(text: string): JobAnalysis {
  const normalized = text
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "");

  return JSON.parse(normalized) as JobAnalysis;
}

export async function analyzeWithGemini(
  resumeText: string,
  jobDescription: string,
): Promise<JobAnalysis> {
  const apiKey = process.env.GEMINI_API_KEY;
  const configuredModel = process.env.GEMINI_MODEL ?? "gemini-flash-lite-latest";

  if (!apiKey) {
    throw new Error("gemini_key_missing");
  }

  const prompt = `Você é um especialista em adaptação de currículos e comunicação profissional.

Analise o currículo-base e a descrição da vaga abaixo. Retorne SOMENTE JSON válido, sem markdown, seguindo exatamente este formato:
{
  "roleName": string|null,
  "company": string|null,
  "recruiterName": string|null,
  "recruiterEmail": string|null,
  "briefDescription": string,
  "requirements": [{"requirement": string, "match": "strong"|"adjacent"|"missing", "evidence": string, "suggestedChange": string|null}],
  "resumeChanges": [{"section": string, "category": "professional_experience"|"summary"|"project"|"skills", "currentText": string, "suggestedText": string, "rationale": string}],
  "linkedinMessage": string,
  "emailSubject": string,
  "emailMessage": string
}

Regras obrigatórias:
- Não invente experiências, tecnologias, empresas, cargos, datas ou resultados.
- Use match=missing quando o currículo não trouxer evidência suficiente.
- A prioridade de resumeChanges é EXPERIÊNCIA PROFISSIONAL, não o resumo ou projetos.
- Primeiro identifique todas as experiências na seção EXPERIÊNCIA PROFISSIONAL do currículo.
- Para cada experiência profissional relacionada a pelo menos um requisito da vaga, gere de 1 a 3 alterações concretas nos bullets daquela experiência.
- Cada alteração de experiência deve usar category=professional_experience, section com empresa e cargo, e currentText copiado literalmente de um bullet existente do currículo.
- currentText deve ser um trecho contínuo que realmente exista no currículo; não combine bullets diferentes e não o reescreva.
- suggestedText deve preservar os fatos do currentText e apenas enfatizar tecnologias, integrações, APIs, bancos, arquitetura ou resultados já comprovados no currículo que sejam relevantes para a vaga.
- Só gere alterações de summary, project ou skills depois de cobrir as experiências profissionais relacionadas.
- Se uma experiência profissional não tiver relação suficiente com a vaga, não invente relação; registre isso em requirements, mas priorize as experiências relacionadas.
- Se empresa, recrutador ou email não aparecerem, use null.
- briefDescription deve ser um resumo curto da vaga, preservando os requisitos mais relevantes.
- A mensagem de LinkedIn deve ser curta, humana e ter um call to action simples.
- O email deve ser breve, contextualizado e ter assunto.

CURRÍCULO-BASE:
${resumeText}

DESCRIÇÃO DA VAGA:
${jobDescription}`;

  const models = Array.from(
    new Set([configuredModel, "gemini-flash-lite-latest", "gemini-3.1-flash-lite", "gemini-3.5-flash"]),
  );
  let lastRetryableError = "gemini_request_failed_503";

  for (const model of models) {
    let response: Response;

    try {
      response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(20_000),
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: {
              responseMimeType: "application/json",
              temperature: 0.2,
            },
          }),
        },
      );
    } catch {
      lastRetryableError = "gemini_request_timeout";
      continue;
    }

    if (!response.ok) {
      if (response.status === 404 || response.status === 429 || response.status >= 500) {
        lastRetryableError = `gemini_request_failed_${response.status}`;
        continue;
      }

      throw new Error(`gemini_request_failed_${response.status}`);
    }

    const payload = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = payload.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!text) {
      throw new Error("gemini_empty_response");
    }

    try {
      return parseModelJson(text);
    } catch {
      throw new Error("gemini_invalid_json");
    }
  }

  throw new Error(lastRetryableError);
}
