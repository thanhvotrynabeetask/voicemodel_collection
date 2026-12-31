import { Lock } from "lucide-react";
import { getPublicEvalFormByToken } from "@/lib/evals-db";
import { PublicEvalForm } from "@/components/PublicEvalForm";
import { ThemeToggle } from "@/components/ThemeToggle";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ token: string }>;
};

export default async function EvalFormPage({ params }: PageProps) {
  const { token } = await params;

  let form = null;
  try {
    form = await getPublicEvalFormByToken(token);
  } catch (error) {
    console.error("[EvalFormPage] Failed to load eval form:", error);
  }

  if (!form) {
    return (
      <main className="relative mx-auto flex min-h-screen max-w-lg items-center justify-center px-4 py-12">
        <div className="absolute right-5 top-5">
          <ThemeToggle />
        </div>
        <div className="neu-card w-full rounded-3xl p-8 text-center space-y-3">
          <div className="neu-inset mx-auto flex h-14 w-14 items-center justify-center rounded-2xl text-[var(--text-subtle)]">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold text-[var(--text-main)]">
            Không tìm thấy form đánh giá
          </h1>
          <p className="text-sm text-[var(--text-muted)]">
            Link tạm này không tồn tại hoặc đã bị xóa.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen">
      <PublicEvalForm form={form} />
    </main>
  );
}
