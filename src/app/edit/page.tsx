import { isAdminAuthenticated } from "@/lib/auth";
import { listSampleNotes, listVoiceModels } from "@/lib/db";
import { listEvalForms } from "@/lib/evals-db";
import type { EvalFormSummary, SampleNote, VoiceModel } from "@/lib/types";
import { PinGateScreen } from "@/components/PinGateScreen";
import { AdminWorkspace } from "@/components/AdminWorkspace";

export const dynamic = "force-dynamic";

export default async function EditPage() {
  const authenticated = await isAdminAuthenticated();

  if (!authenticated) {
    return <PinGateScreen />;
  }

  let models: VoiceModel[] = [];
  let notes: SampleNote[] = [];
  let evals: EvalFormSummary[] = [];
  let dbError = false;

  try {
    models = await listVoiceModels();
  } catch (error) {
    console.error("[EditPage] Failed to load voice models:", error);
    dbError = true;
  }

  if (!dbError) {
    try {
      notes = await listSampleNotes();
    } catch (error) {
      console.warn("[EditPage] Failed to load sample notes:", error);
    }
    try {
      evals = await listEvalForms();
    } catch (error) {
      console.warn("[EditPage] Failed to load eval forms:", error);
    }
  }

  if (dbError) {
    return (
      <main className="mx-auto flex min-h-screen max-w-xl items-center justify-center px-4 py-12">
        <div className="neu-card w-full rounded-3xl p-8 text-center">
          <h1 className="text-xl font-bold text-[var(--text-main)]">
            Chưa kết nối được cơ sở dữ liệu
          </h1>
          <p className="mt-2 text-sm text-[var(--text-muted)]">
            Vui lòng kiểm tra biến môi trường{" "}
            <code className="rounded bg-[var(--code-bg)] px-1.5 py-0.5 text-xs">
              DATABASE_URL
            </code>{" "}
            và đảm bảo bảng{" "}
            <code className="rounded bg-[var(--code-bg)] px-1.5 py-0.5 text-xs">
              voice_models
            </code>{" "}
            đã được khởi tạo.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen">
      <AdminWorkspace
        initialModels={models}
        initialNotes={notes}
        initialEvals={evals}
      />
    </main>
  );
}
