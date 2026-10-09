import { type ExtractedExperience, sanitizeExtracted } from "@/lib/experiences/normalize";

export type RequirementMatch = "strong" | "adjacent" | "missing";

export type JobAnalysis = {
  roleName: string | null;
  company: string | null;
  recruiterName: string | null;
  recruiterEmail: string | null;
  jobUrl: string | null;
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

function stripCodeFences(text: string): string {
  return text
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "");
}

function parseModelJson(text: string): JobAnalysis {
  const analysis = JSON.parse(stripCodeFences(text)) as JobAnalysis;
  const meaningfulChanges = analysis.resumeChanges?.filter(
    (change) =>
      change.currentText?.trim() &&
      change.suggestedText?.trim() &&
      change.currentText.trim() !== change.suggestedText.trim(),
  );

  if (!meaningfulChanges?.length) {
    throw new Error("gemini_no_adaptations");
  }

  return { ...analysis, resumeChanges: meaningfulChanges };
}

export async function analyzeWithGemini(
  resumeText: string,
  jobDescription: string,
  experienceNotes?: string | null,
): Promise<JobAnalysis> {
  // User-confirmed facts per company (ADR-0005). Only added when present so the
  // prompt is unchanged for users without notes.
  const notesRules = experienceNotes
    ? `
- A seção FATOS ADICIONAIS CONFIRMADOS PELO USUÁRIO traz fatos que o próprio usuário confirmou sobre o que fez em cada empresa (métricas, sistemas, resultados). Eles são verdadeiros e podem ser usados no suggestedText.
- Use cada fato adicional SOMENTE em bullets da mesma empresa a que ele pertence; nunca o atribua a outra empresa.
- Os fatos adicionais servem para enriquecer bullets EXISTENTES: currentText continua sendo um trecho copiado literalmente do currículo-base, nunca dos fatos adicionais. Não crie bullets novos.`
    : "";
  const notesBlock = experienceNotes
    ? `

FATOS ADICIONAIS CONFIRMADOS PELO USUÁRIO (por empresa):
${experienceNotes}`
    : "";

  const prompt = `Você é um especialista em adaptação de currículos e comunicação profissional.

Analise o currículo-base e a descrição da vaga abaixo. Retorne SOMENTE JSON válido, sem markdown, seguindo exatamente este formato:
{
  "roleName": string|null,
  "company": string|null,
  "recruiterName": string|null,
  "recruiterEmail": string|null,
  "jobUrl": string|null,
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
- suggestedText deve ser uma reescrita MATERIALMENTE diferente de currentText, preservando os fatos e enfatizando tecnologias, integrações, APIs, bancos, arquitetura ou resultados já comprovados no currículo que sejam relevantes para a vaga.
- Nunca retorne uma alteração quando suggestedText for igual ou quase igual a currentText.
- Para o título/objetivo profissional e o resumo, gere alterações concretas quando o foco da vaga for diferente do título/resumo atual.
- Para competências, reorganize e destaque primeiro as tecnologias pedidas pela vaga somente quando elas existirem no currículo.
- Só gere alterações de summary, project ou skills depois de cobrir as experiências profissionais relacionadas.
- A resposta final deve conter mudanças reais em todas as áreas do currículo que possam ser adaptadas com segurança, não apenas uma análise de requisitos.
- Se uma experiência profissional não tiver relação suficiente com a vaga, não invente relação; registre isso em requirements, mas priorize as experiências relacionadas.
- Se empresa, recrutador ou email não aparecerem, use null.
- jobUrl deve ser a URL do anúncio da vaga (Gupy, Indeed, LinkedIn, Solides, etc.) se aparecer no texto; caso contrário use null. Não invente URLs.
- briefDescription deve ser um resumo curto da vaga, preservando os requisitos mais relevantes.
- A mensagem de LinkedIn deve ser curta, humana e ter um call to action simples.
- O email deve ser breve, contextualizado e ter assunto.${notesRules}

Checklist antes de responder:
1. Liste as experiências profissionais do currículo e escolha as relacionadas à vaga.
2. Crie alterações de bullets para cada experiência relacionada.
3. Adapte título/objetivo e resumo quando fizer sentido.
4. Revise projetos e competências apenas com fatos existentes.
5. Remova qualquer alteração cujo texto sugerido não seja diferente do original.

CURRÍCULO-BASE:
${resumeText}${notesBlock}

DESCRIÇÃO DA VAGA:
${jobDescription}`;

  const text = await callGemini(prompt);

  try {
    return parseModelJson(text);
  } catch {
    throw new Error("gemini_invalid_json");
  }
}

export async function extractExperiencesWithGemini(
  resumeText: string,
): Promise<ExtractedExperience[]> {
  const prompt = `Você extrai dados de currículos.

Liste TODAS as experiências profissionais (empregos, estágios, trabalhos como autônomo/PJ) do currículo abaixo. Retorne SOMENTE JSON válido, sem markdown, exatamente neste formato:
{"experiences": [{"company": string, "role": string|null, "period": string|null}]}

Regras:
- company é o nome da empresa exatamente como aparece no currículo.
- role é o cargo; period é o período como aparece no currículo (ex.: "jan/2021 – atual"). Use null se não aparecer.
- Não inclua formação acadêmica, cursos, certificações nem projetos pessoais.
- Não invente empresas, cargos ou datas.
- Se não houver experiências, retorne {"experiences": []}.

CURRÍCULO:
${resumeText}`;

  const text = await callGemini(prompt);

  try {
    return sanitizeExtracted(JSON.parse(stripCodeFences(text)));
  } catch {
    throw new Error("gemini_invalid_json");
  }
}

async function callGemini(prompt: string): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  const configuredModel = process.env.GEMINI_MODEL ?? "gemini-3.5-flash";

  if (!apiKey) {
    throw new Error("gemini_key_missing");
  }

  const models = Array.from(
    new Set([configuredModel, "gemini-3.5-flash", "gemini-flash-lite-latest"]),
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
          signal: AbortSignal.timeout(model === models[0] ? 30_000 : 15_000),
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

    return text;
  }

  throw new Error(lastRetryableError);
}
