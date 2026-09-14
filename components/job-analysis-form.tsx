"use client";

import { useEffect, useState } from "react";

import { ApplicationForm, type ApplicationReviewData } from "@/components/application-form";
import { CopyTextButton } from "@/components/copy-text-button";
import { CopyIconButton } from "@/components/copy-icon-button";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { analyzeJobDescription } from "@/features/adaptation/actions";
import { generateAdaptedDocx, generateAdaptedPdf, getPdfConversionCredits, type ApprovedResumeChange } from "@/features/export/actions";
import type { JobAnalysis } from "@/lib/ai/gemini";

const matchLabels = {
    strong: "Experiência forte",
    adjacent: "Experiência próxima",
    missing: "Não identificada",
} as const;

const categoryLabels = {
    professional_experience: "Experiência profissional",
    summary: "Resumo profissional",
    project: "Projeto",
    skills: "Competências",
} as const;

// CloudConvert bills "Office to PDF" at a base of 2 credits per conversion
// (see ADR-0004 and CloudConvert pricing). The free tier resets to 10 credits/day,
// so the real daily ceiling is 5 PDFs, not 10. The counter must translate the raw
// credit balance into PDFs to avoid the "descontou 2 em vez de 1" confusion.
const CREDITS_PER_PDF = 2;
const FREE_TIER_DAILY_CREDITS = 10;
const MAX_PDFS_PER_DAY = Math.floor(FREE_TIER_DAILY_CREDITS / CREDITS_PER_PDF);

export function JobAnalysisForm({
    baseResumeId,
    selectedFormat,
}: {
    baseResumeId?: string;
    selectedFormat?: "pdf" | "docx";
}) {
    const [jobDescription, setJobDescription] = useState("");
    const [analysis, setAnalysis] = useState<JobAnalysis | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [approvedChanges, setApprovedChanges] = useState<ApprovedResumeChange[]>([]);
    const [linkedinMessage, setLinkedinMessage] = useState("");
    const [emailMessage, setEmailMessage] = useState("");
    const [emailSubject, setEmailSubject] = useState("");
    const [downloadingFormat, setDownloadingFormat] = useState<"docx" | "pdf" | null>(null);
    const [downloadMessage, setDownloadMessage] = useState<string | null>(null);
    const [hasDownloaded, setHasDownloaded] = useState(false);
    const [resumeStoragePath, setResumeStoragePath] = useState("");
    const [showPdfWarning, setShowPdfWarning] = useState(false);
    const [pdfCredits, setPdfCredits] = useState<number | null>(null);

    useEffect(() => {
        let active = true;
        void getPdfConversionCredits().then((result) => {
            if (active) setPdfCredits(result.credits);
        });
        return () => {
            active = false;
        };
    }, []);

    function resetFlow() {
        setJobDescription("");
        setAnalysis(null);
        setApprovedChanges([]);
        setLinkedinMessage("");
        setEmailSubject("");
        setEmailMessage("");
        setHasDownloaded(false);
        setResumeStoragePath("");
        setDownloadMessage(null);
        setError(null);
    }

    function handleAnalyze() {
        // Warn once if the selected base resume is a PDF, then let the user proceed.
        if (selectedFormat === "pdf") {
            setShowPdfWarning(true);
            return;
        }
        void runAnalyze();
    }

    async function runAnalyze() {
        setIsAnalyzing(true);
        setError(null);
        setAnalysis(null);

        const result = await analyzeJobDescription(jobDescription, baseResumeId);
        if ("error" in result) {
            setError(result.error);
        } else {
            setAnalysis(result.analysis);
            const orderedChanges = [...result.analysis.resumeChanges].sort((first, second) => {
                const firstIsExperience = first.category === "professional_experience";
                const secondIsExperience = second.category === "professional_experience";
                return Number(secondIsExperience) - Number(firstIsExperience);
            });
            setAnalysis({ ...result.analysis, resumeChanges: orderedChanges });
            setApprovedChanges(orderedChanges.map((change) => ({
                currentText: change.currentText,
                approvedText: change.suggestedText,
            })));
            setLinkedinMessage(result.analysis.linkedinMessage);
            setEmailSubject(result.analysis.emailSubject);
            setEmailMessage(result.analysis.emailMessage);
        }
        setIsAnalyzing(false);
    }

    function updateApprovedText(index: number, approvedText: string) {
        setApprovedChanges((changes) =>
            changes.map((change, changeIndex) =>
                changeIndex === index ? { ...change, approvedText } : change,
            ),
        );
    }

    async function handleDownload(format: "docx" | "pdf" = "docx", resetAfterDownload = false) {
        setDownloadingFormat(format);
        setDownloadMessage(null);

        const result = format === "pdf"
            ? await generateAdaptedPdf(approvedChanges, baseResumeId)
            : await generateAdaptedDocx(approvedChanges, baseResumeId);
        if ("error" in result) {
            setDownloadMessage(result.error);
        } else {
            const mimeType = format === "pdf"
                ? "application/pdf"
                : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
            const binary = atob(result.fileBase64);
            const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
            const url = URL.createObjectURL(new Blob([bytes], { type: mimeType }));
            const link = document.createElement("a");
            link.href = url;
            link.download = result.filename;
            document.body.appendChild(link);
            link.click();
            link.remove();
            URL.revokeObjectURL(url);
            setHasDownloaded(result.replacedCount > 0);
            setResumeStoragePath(result.storagePath);
            const label = format === "pdf" ? "PDF" : "DOCX";
            setDownloadMessage(
                result.replacedCount > 0
                    ? `${label} adaptado baixado. Revise o arquivo antes de enviar.`
                    : `${label} baixado, mas nenhum trecho foi localizado exatamente no arquivo original. Revise antes de enviar.`,
            );
            // A PDF conversion consumes a CloudConvert credit; refresh the counter.
            if (format === "pdf") {
                void getPdfConversionCredits().then((credits) => setPdfCredits(credits.credits));
            }
            if (resetAfterDownload && result.replacedCount > 0) {
                window.setTimeout(resetFlow, 0);
            }
        }
        setDownloadingFormat(null);
    }

    return (
        <>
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
                    className="w-full resize-none rounded-md border border-input bg-background px-3 py-2 text-sm outline-none ring-offset-background placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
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
                            <div className="sm:col-span-2">
                                <dt className="text-xs font-medium uppercase text-muted-foreground">Link do portal</dt>
                                <dd className="mt-1 text-sm break-all">
                                    {analysis.jobUrl ? (
                                        <a href={analysis.jobUrl} target="_blank" rel="noopener noreferrer" className="text-primary underline-offset-4 hover:underline">
                                            {analysis.jobUrl}
                                        </a>
                                    ) : (
                                        "Não identificado"
                                    )}
                                </dd>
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

                    <div className="space-y-4">
                        <div>
                            <h3 className="text-lg font-semibold">Revisão das alterações no currículo</h3>
                            <p className="mt-1 text-sm text-muted-foreground">
                                As experiências profissionais relacionadas aparecem primeiro. O texto sugerido será aplicado ao DOCX original somente depois da sua aprovação.
                            </p>
                        </div>
                        {analysis.resumeChanges.map((change, index) => (
                            <div key={`${change.section}-${index}`} className="rounded-md border p-4">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <p className="text-sm font-medium">{change.section}</p>
                                    <span className="rounded-full bg-secondary px-2.5 py-1 text-xs font-medium">
                                        {categoryLabels[change.category] ?? "Alteração de currículo"}
                                    </span>
                                </div>
                                <div className="mt-3 grid gap-4 lg:grid-cols-2">
                                    <div>
                                        <p className="mb-2 text-xs font-medium uppercase text-muted-foreground">Texto atual</p>
                                        <p className="min-h-24 rounded-md bg-muted p-3 text-sm">{change.currentText || "Trecho não identificado pelo agente."}</p>
                                    </div>
                                    <label className="text-xs font-medium uppercase text-muted-foreground">
                                        <span className="block">Texto aprovado</span>
                                        <span className="relative mt-2 block normal-case">
                                            <textarea
                                                rows={5}
                                                value={approvedChanges[index]?.approvedText ?? change.suggestedText}
                                                onChange={(event) => updateApprovedText(index, event.target.value)}
                                                className="w-full resize-none rounded-md border border-input bg-background pl-3 pr-10 py-2 text-sm font-normal outline-none ring-offset-background focus-visible:ring-2 focus-visible:ring-ring"
                                            />
                                            <CopyIconButton
                                                text={approvedChanges[index]?.approvedText ?? change.suggestedText}
                                                label="Copiar texto aprovado"
                                                className="absolute right-1.5 top-1.5"
                                            />
                                        </span>
                                    </label>
                                </div>
                                <p className="mt-3 text-sm text-muted-foreground">Motivo: {change.rationale}</p>
                            </div>
                        ))}
                    </div>

                    <div className="grid gap-4 lg:grid-cols-2">
                        <div className="rounded-md border p-4">
                            <h3 className="font-semibold">Mensagem para LinkedIn</h3>
                            <div className="relative mt-3">
                                <textarea
                                    rows={6}
                                    value={linkedinMessage}
                                    onChange={(event) => setLinkedinMessage(event.target.value)}
                                    className="w-full resize-none rounded-md border border-input bg-background pl-3 pr-10 py-2 text-sm outline-none ring-offset-background focus-visible:ring-2 focus-visible:ring-ring"
                                />
                                <CopyIconButton
                                    text={linkedinMessage}
                                    label="Copiar mensagem do LinkedIn"
                                    className="absolute right-1.5 top-1.5"
                                />
                            </div>
                        </div>
                        <div className="rounded-md border p-4">
                            <div className="flex items-center justify-between gap-3">
                                <h3 className="font-semibold">Email</h3>
                                <CopyTextButton
                                    text={`${emailSubject}\n\n${emailMessage}`}
                                    label="Copiar email completo"
                                />
                            </div>
                            <div className="mt-3 space-y-3">
                                <label className="relative block">
                                    <span className="text-xs font-medium text-muted-foreground">Assunto</span>
                                    <input
                                        value={emailSubject}
                                        onChange={(event) => setEmailSubject(event.target.value)}
                                        className="mt-1 h-10 w-full rounded-md border border-input bg-background pl-3 pr-10 text-sm outline-none ring-offset-background focus-visible:ring-2 focus-visible:ring-ring"
                                        aria-label="Assunto do email"
                                    />
                                    <CopyIconButton
                                        text={emailSubject}
                                        label="Copiar assunto do email"
                                        className="absolute bottom-1.5 right-1.5"
                                    />
                                </label>
                                <label className="relative block">
                                    <span className="text-xs font-medium text-muted-foreground">Mensagem</span>
                                    <textarea
                                        rows={5}
                                        value={emailMessage}
                                        onChange={(event) => setEmailMessage(event.target.value)}
                                        className="mt-1 w-full resize-none rounded-md border border-input bg-background pl-3 pr-10 py-2 text-sm outline-none ring-offset-background focus-visible:ring-2 focus-visible:ring-ring"
                                        aria-label="Mensagem do email"
                                    />
                                    <CopyIconButton
                                        text={emailMessage}
                                        label="Copiar mensagem do email"
                                        className="absolute right-1.5 top-7"
                                    />
                                </label>
                            </div>
                        </div>
                    </div>

                    <div className="rounded-md border border-primary/30 bg-primary/5 p-5">
                        <h3 className="font-semibold">Gerar currículo adaptado</h3>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Aprove as alterações acima para baixar uma cópia DOCX sem substituir o currículo-base.
                        </p>
                        <div className="mt-4 flex flex-wrap items-center gap-4">
                            <Button
                                type="button"
                                onClick={() => handleDownload("docx")}
                                disabled={downloadingFormat !== null}
                            >
                                {downloadingFormat === "docx" ? "Gerando..." : "Aprovar e baixar DOCX"}
                            </Button>
                            <Button
                                type="button"
                                onClick={() => handleDownload("pdf")}
                                disabled={downloadingFormat !== null || (pdfCredits !== null && pdfCredits < CREDITS_PER_PDF)}
                            >
                                {downloadingFormat === "pdf" ? "Gerando..." : "Aprovar e baixar PDF"}
                            </Button>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => handleDownload("docx", true)}
                                disabled={downloadingFormat !== null}
                            >
                                Baixar sem registrar
                            </Button>
                            {downloadMessage && <p className="text-sm text-muted-foreground" role="status">{downloadMessage}</p>}
                        </div>
                        {pdfCredits !== null && (
                            <p className="mt-3 text-xs text-muted-foreground">
                                {pdfCredits >= CREDITS_PER_PDF
                                    ? `Conversões de PDF restantes hoje: ${Math.min(
                                          Math.floor(pdfCredits / CREDITS_PER_PDF),
                                          MAX_PDFS_PER_DAY,
                                      )} de ${MAX_PDFS_PER_DAY}.`
                                    : "Limite diário de conversões de PDF atingido. Baixe em DOCX ou tente novamente amanhã."}
                            </p>
                        )}
                    </div>

                    <div className="rounded-md border border-dashed p-5">
                        <h3 className="font-semibold">Salvar candidatura depois da revisão</h3>
                        <p className="mt-1 mb-5 text-sm text-muted-foreground">
                            A empresa, o recrutador e as observações podem ser completados ou corrigidos antes de salvar.
                        </p>
                        {hasDownloaded ? (
                            <ApplicationForm
                                baseResumeId={baseResumeId}
                                initialValues={{
                                    roleName: analysis.roleName,
                                    company: analysis.company,
                                    recruiterName: analysis.recruiterName,
                                    recruiterEmail: analysis.recruiterEmail,
                                    jobUrl: analysis.jobUrl,
                                    briefDescription: analysis.briefDescription,
                                }}
                                reviewData={{
                                    changes: approvedChanges,
                                    requirements: analysis.requirements,
                                    linkedinMessage,
                                    emailSubject,
                                    emailMessage,
                                    resumeStoragePath,
                                } satisfies ApplicationReviewData}
                                onSaved={resetFlow}
                            />
                        ) : (
                            <p className="rounded-md bg-muted p-4 text-sm text-muted-foreground">
                                Baixe o currículo adaptado com pelo menos uma alteração real para liberar o salvamento.
                            </p>
                        )}
                    </div>
                </div>
            )}
        </div>

        <ConfirmDialog
            open={showPdfWarning}
            title="Currículo em PDF"
            description={
                <p>
                    O currículo selecionado está em <strong>PDF</strong>. Nem todo PDF é editável, então a
                    análise e a adaptação podem sair incompletas ou mal formatadas. Para um resultado
                    melhor, prefira um currículo em <strong>DOCX</strong>. Deseja analisar mesmo assim?
                </p>
            }
            confirmLabel="Analisar mesmo assim"
            cancelLabel="Cancelar"
            onCancel={() => setShowPdfWarning(false)}
            onConfirm={() => {
                setShowPdfWarning(false);
                void runAnalyze();
            }}
        />
        </>
    );
}
