"use client";

import { useRef, useState } from "react";

import { createApplication } from "@/features/applications/actions";
import { Button } from "@/components/ui/button";

export type ApplicationInitialValues = {
    roleName?: string | null;
    company?: string | null;
    recruiterName?: string | null;
    recruiterEmail?: string | null;
    jobUrl?: string | null;
    briefDescription?: string | null;
};

export type ApplicationReviewData = {
    changes: Array<{ currentText: string; approvedText: string }>;
    requirements: unknown[];
    linkedinMessage: string;
    emailSubject: string;
    emailMessage: string;
    resumeStoragePath: string;
};

export function ApplicationForm({
    initialValues,
    reviewData,
    baseResumeId,
    onSaved,
}: {
    initialValues?: ApplicationInitialValues;
    reviewData: ApplicationReviewData;
    baseResumeId?: string;
    onSaved?: () => void;
}) {
    const formRef = useRef<HTMLFormElement>(null);
    const [message, setMessage] = useState<string | null>(null);
    const [isSaving, setIsSaving] = useState(false);

    async function handleSubmit(formData: FormData) {
        setIsSaving(true);
        setMessage(null);

        const result = await createApplication(formData);
        setMessage(result.error ?? "Candidatura registrada com sucesso.");
        setIsSaving(false);

        if (result.success) {
            formRef.current?.reset();
            onSaved?.();
        }
    }

    return (
        <form ref={formRef} action={handleSubmit} className="space-y-5">
            <input type="hidden" name="downloadConfirmed" value="true" />
            <input type="hidden" name="baseResumeId" value={baseResumeId ?? ""} />
            <input type="hidden" name="adaptationPayload" value={JSON.stringify(reviewData)} />
            <div className="grid gap-5 sm:grid-cols-2">
                <label className="grid gap-2 text-sm font-medium">
                    Nome da vaga
                    <input
                        name="roleName"
                        required
                        defaultValue={initialValues?.roleName ?? ""}
                        placeholder="Desenvolvedor Full Stack"
                        className="h-10 rounded-md border border-input bg-background px-3 font-normal outline-none ring-offset-background placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
                    />
                </label>
                <label className="grid gap-2 text-sm font-medium">
                    Empresa
                    <input
                        name="company"
                        defaultValue={initialValues?.company ?? ""}
                        placeholder="Nome da empresa"
                        className="h-10 rounded-md border border-input bg-background px-3 font-normal outline-none ring-offset-background placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
                    />
                </label>
                <label className="grid gap-2 text-sm font-medium">
                    Nome do recrutador
                    <input
                        name="recruiterName"
                        defaultValue={initialValues?.recruiterName ?? ""}
                        placeholder="Opcional"
                        className="h-10 rounded-md border border-input bg-background px-3 font-normal outline-none ring-offset-background placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
                    />
                </label>
                <label className="grid gap-2 text-sm font-medium">
                    Email do recrutador
                    <input
                        name="recruiterEmail"
                        type="email"
                        defaultValue={initialValues?.recruiterEmail ?? ""}
                        placeholder="Opcional"
                        className="h-10 rounded-md border border-input bg-background px-3 font-normal outline-none ring-offset-background placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
                    />
                </label>
                <label className="grid gap-2 text-sm font-medium sm:col-span-2">
                    Data de envio
                    <input
                        name="submissionDate"
                        type="date"
                        required
                        defaultValue={new Date().toISOString().slice(0, 10)}
                        className="h-10 rounded-md border border-input bg-background px-3 font-normal outline-none ring-offset-background focus-visible:ring-2 focus-visible:ring-ring"
                    />
                </label>
                <label className="grid gap-2 text-sm font-medium sm:col-span-2">
                    Link do portal da vaga
                    <input
                        name="jobUrl"
                        type="url"
                        defaultValue={initialValues?.jobUrl ?? ""}
                        placeholder="https://... (Gupy, Indeed, LinkedIn, Solides)"
                        className="h-10 rounded-md border border-input bg-background px-3 font-normal outline-none ring-offset-background placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
                    />
                </label>
                <label className="grid gap-2 text-sm font-medium sm:col-span-2">
                    Breve descrição da vaga
                    <textarea
                        name="briefDescription"
                        required
                        defaultValue={initialValues?.briefDescription ?? ""}
                        rows={4}
                        placeholder="Resumo dos requisitos e do contexto da vaga"
                        className="resize-none rounded-md border border-input bg-background px-3 py-2 font-normal outline-none ring-offset-background placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
                    />
                </label>
                <label className="grid gap-2 text-sm font-medium sm:col-span-2">
                    Observações gerais
                    <textarea
                        name="notes"
                        rows={3}
                        placeholder="Anotações para acompanhar esta candidatura"
                        className="resize-none rounded-md border border-input bg-background px-3 py-2 font-normal outline-none ring-offset-background placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
                    />
                </label>
            </div>
            <div className="flex items-center gap-4">
                <Button type="submit" disabled={isSaving}>
                    {isSaving ? "Salvando..." : "Registrar candidatura"}
                </Button>
                {message && (
                    <p className="text-sm text-muted-foreground" role="status">
                        {message}
                    </p>
                )}
            </div>
        </form>
    );
}
