"use client";

import { useRef, useState } from "react";

import { saveBaseResume } from "@/features/base-resume/actions";
import { Button } from "@/components/ui/button";

export function BaseResumeUpload({
    hasResume,
}: {
    hasResume: boolean;
}) {
    const formRef = useRef<HTMLFormElement>(null);
    const [message, setMessage] = useState<string | null>(null);
    const [isSaving, setIsSaving] = useState(false);

    async function handleSubmit(formData: FormData) {
        setIsSaving(true);
        setMessage(null);

        const result = await saveBaseResume(formData);
        setMessage(result.error ?? "Currículo-base salvo com sucesso.");
        setIsSaving(false);

        if (result.success) {
            formRef.current?.reset();
        }
    }

    return (
        <form ref={formRef} action={handleSubmit} className="space-y-4">
            <div>
                <label htmlFor="resume" className="text-sm font-medium">
                    {hasResume ? "Substituir currículo-base" : "Adicionar currículo-base"}
                </label>
                <p className="mt-1 text-sm text-muted-foreground">
                    PDF ou DOCX, com no máximo 10 MB.
                </p>
            </div>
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
    );
}
