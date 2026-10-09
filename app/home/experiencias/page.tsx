import { redirect } from "next/navigation";
import { Suspense } from "react";

import { ExperiencesView, type ExperienceItem } from "@/components/experiences-view";
import { createClient } from "@/lib/supabase/server";

export default function ExperiencesPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-64 items-center justify-center text-sm text-muted-foreground">
          Carregando experiências...
        </div>
      }
    >
      <ExperiencesData />
    </Suspense>
  );
}

async function ExperiencesData() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login");
  }

  const [{ data: experiences, error }, { count: resumeCount }] = await Promise.all([
    supabase
      .from("experiences")
      .select("id, company, role, period, experience_notes(id, content, position, created_at)")
      .eq("user_id", user.id)
      .order("created_at", { ascending: true }),
    supabase
      .from("base_resumes")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id),
  ]);

  if (error) {
    return <p>Não foi possível carregar suas experiências.</p>;
  }

  const items: ExperienceItem[] = (experiences ?? []).map((experience) => ({
    id: experience.id,
    company: experience.company,
    role: experience.role,
    period: experience.period,
    notes: [...(experience.experience_notes ?? [])]
      .sort(
        (a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at),
      )
      .map((note) => ({ id: note.id, content: note.content })),
  }));

  return <ExperiencesView experiences={items} hasResume={(resumeCount ?? 0) > 0} />;
}
