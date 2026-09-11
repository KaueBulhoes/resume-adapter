"use client";

import { useState } from "react";

import { ApplicationForm } from "@/components/application-form";
import { Button } from "@/components/ui/button";
import { analyzeJobDescription } from "@/features/adaptation/actions";
import type { JobAnalysis } from "@/lib/ai/gemini";

const matchLabels = {
    strong: "Experiência forte",
    adjacent: "Experiência próxima",
    missing: "Não identificada",
} as const;

export function JobAnalysisForm() {
    const [jobDescription, setJobDescription] = useState("");
    const [analysis, setAnalysis] = useState<JobAnalysis | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [isAnalyzing, setIsAnalyzing] = useState(false);

    async function handleAnalyze() {
        setIsAnalyzing(true);
        setError(null);
        setAnalysis(null);

        const result = await analyzeJobDescription(jobDescription);
        if ("error" in result) {
            setError(result.error);
        } else {
            setAnalysis(result.analysis);
        }
        setIsAnalyzing(false);
    }

    return (
        <div className="space-y-6">
            <div className="space-y-2">
                <label htmlFor="job-description" className="text-sm font-medium">
                    Descrição da vaga
                </label>
                <textarea
                    id="job-description"
                    rows={10}
                    value={jobDescription}
                    onChange={(event) => setJobDescription(event.target.value)}
                    placeholder="Cole aqui a descrição completa da vaga, incluindo email ou contato quando aparecerem."
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none ring-offset-background placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
                />
            </div>
            <Button
                type="button"
                onClick={handleAnalyze}
                disabled={isAnalyzing || jobDescription.trim().length < 80}
            >
                {isAnalyzing ? "Analisando vaga..." : "Analisar vaga"}
            </Button>

            {error && (
                <p className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive" role="alert">
                    {error}
                </p>
            )}

            {analysis && (
                <div className="space-y-8 border-t pt-6">
                    <div>
                        <div className="mb-4">
                            <h3 className="text-lg font-semibold">Dados encontrados</h3>
                            <p className="mt-1 text-sm text-muted-foreground">
                                Revise as sugestões antes de salvar a candidatura.
                            </p>
                        </div>
                        <dl className="grid gap-4 rounded-md border bg-background p-4 sm:grid-cols-2">
                            <div>
                                <dt className="text-xs font-medium uppercase text-muted-foreground">Vaga</dt>
                                <dd className="mt-1 text-sm">{analysis.roleName ?? "Não identificada"}</dd>
                            </div>
                            <div>
                                <dt className="text-xs font-medium uppercase text-muted-foreground">Empresa</dt>
                                <dd className="mt-1 text-sm">{analysis.company ?? "Não identificada"}</dd>
                            </div>
                            <div>
                                <dt className="text-xs font-medium uppercase text-muted-foreground">Recrutador</dt>
                                <dd className="mt-1 text-sm">{analysis.recruiterName ?? "Não identificado"}</dd>
                            </div>
                            <div>
                                <dt className="text-xs font-medium uppercase text-muted-foreground">Email</dt>
                                <dd className="mt-1 text-sm">{analysis.recruiterEmail ?? "Não identificado"}</dd>
                            </div>
                        </dl>
                    </div>

                    <div>
                        <h3 className="mb-3 text-lg font-semibold">Leitura dos requisitos</h3>
                        <div className="space-y-3">
                            {analysis.requirements.map((item) => (
                                <div key={item.requirement} className="rounded-md border p-4">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <p className="font-medium">{item.requirement}</p>
                                        <span className="rounded-full bg-secondary px-2.5 py-1 text-xs font-medium">
                                            {matchLabels[item.match]}
                                        </span>
                                    </div>
                                    <p className="mt-2 text-sm text-muted-foreground">{item.evidence}</p>
                                    {item.suggestedChange && (
                                        <p className="mt-2 text-sm">Sugestão: {item.suggestedChange}</p>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>

                    <div>
                        <h3 className="mb-3 text-lg font-semibold">Sugestões para o currículo</h3>
                        <div className="space-y-3">
                            {analysis.resumeChanges.map((change) => (
                                <div key={`${change.section}-${change.suggestedText}`} className="rounded-md border p-4">
                                    <p className="text-sm font-medium">{change.section}</p>
                                    <p className="mt-2 text-sm">{change.suggestedText}</p>
                                    <p className="mt-2 text-sm text-muted-foreground">{change.rationale}</p>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="grid gap-4 lg:grid-cols-2">
                        <div className="rounded-md border p-4">
                            <h3 className="font-semibold">Mensagem para LinkedIn</h3>
                            <p className="mt-3 whitespace-pre-wrap text-sm text-muted-foreground">{analysis.linkedinMessage}</p>
                        </div>
                        <div className="rounded-md border p-4">
                            <h3 className="font-semibold">Email: {analysis.emailSubject}</h3>
                            <p className="mt-3 whitespace-pre-wrap text-sm text-muted-foreground">{analysis.emailMessage}</p>
                        </div>
                    </div>

                    <div className="rounded-md border border-dashed p-5">
                        <h3 className="font-semibold">Salvar candidatura depois da revisão</h3>
                        <p className="mt-1 mb-5 text-sm text-muted-foreground">
                            A empresa, o recrutador e as observações podem ser completados ou corrigidos antes de salvar.
                        </p>
                        <ApplicationForm
                            initialValues={{
                                roleName: analysis.roleName,
                                company: analysis.company,
                                recruiterName: analysis.recruiterName,
                                recruiterEmail: analysis.recruiterEmail,
                                briefDescription: analysis.briefDescription,
                            }}
                        />
                    </div>
                </div>
            )}
        </div>
    );
}
