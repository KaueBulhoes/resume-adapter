"use client";

import { useRef, useState } from "react";

import { saveBaseResume } from "@/features/base-resume/actions";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

export function BaseResumeUpload({
    hasResume,
}: {
    hasResume: boolean;
}) {
    const formRef = useRef<HTMLFormElement>(null);
    const [message, setMessage] = useState<string | null>(null);
    const [isSaving, setIsSaving] = useState(false);
    const [pendingPdf, setPendingPdf] = useState<FormData | null>(null);

    async function save(formData: FormData) {
        setIsSaving(true);
        setMessage(null);

        const result = await saveBaseResume(formData);
        setMessage(result.error ?? "Currículo-base salvo com sucesso.");
        setIsSaving(false);

        if (result.success) {
            formRef.current?.reset();
        }
    }

    async function handleSubmit(formData: FormData) {
        const file = formData.get("resume");
        const isPdf =
            file instanceof File &&
            (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf"));

        // For PDFs, warn first and let the user decide before uploading.
        if (isPdf) {
            setPendingPdf(formData);
            return;
        }

        await save(formData);
    }

    return (
        <>
            <form ref={formRef} action={handleSubmit} className="space-y-4">
                <div>
                    <label htmlFor="resume" className="text-sm font-medium">
                        {hasResume ? "Adicionar outro currículo-base" : "Adicionar currículo-base"}
                    </label>
                    <p className="mt-1 text-sm text-muted-foreground">
                        PDF ou DOCX, com no máximo 10 MB. Você pode manter mais de um (ex.: Português e Inglês).
                    </p>
                </div>
                <label className="grid gap-2 text-sm font-medium">
                    Nome do currículo
                    <input
                        name="label"
                        required
                        maxLength={60}
                        placeholder="Ex.: Português, Inglês, Foco em dados"
                        className="h-10 rounded-md border border-input bg-background px-3 font-normal outline-none ring-offset-background placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
                    />
                </label>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                    <input
                        id="resume"
                        name="resume"
                        type="file"
                        accept="application/pdf,.pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,.docx"
                        required
                        className="block w-full rounded-md border border-input bg-background px-3 py-2 text-sm file:mr-4 file:border-0 file:bg-transparent file:text-sm file:font-medium"
                    />
                    <Button type="submit" disabled={isSaving}>
                        {isSaving ? "Salvando..." : "Salvar currículo"}
                    </Button>
                </div>
                {message && (
                    <p className="text-sm text-muted-foreground" role="status">
                        {message}
                    </p>
                )}
            </form>

            <ConfirmDialog
                open={pendingPdf !== null}
                title="Prefira enviar em DOCX"
                description={
                    <p>
                        Você selecionou um arquivo PDF. Nem todo PDF é editável, então a leitura e a
                        adaptação do currículo podem sair incompletas ou mal formatadas. Sempre que
                        possível, envie em <strong>DOCX</strong> para um resultado melhor. Deseja continuar
                        mesmo assim com o PDF?
                    </p>
                }
                confirmLabel="Continuar com PDF"
                cancelLabel="Cancelar"
                onCancel={() => setPendingPdf(null)}
                onConfirm={() => {
                    const data = pendingPdf;
                    setPendingPdf(null);
                    if (data) void save(data);
                }}
            />
        </>
    );
}
