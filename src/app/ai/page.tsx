import { redirect } from "next/navigation";
import { AiApp } from "@/components/ai/AiApp";
import { aiUser, dailyLimit } from "@/lib/ai";
import { listModels, PROVIDER_LABEL } from "@/lib/aiModels";
import { listThemes } from "@/lib/content";

export const dynamic = "force-dynamic";

export default async function AiPage() {
  const user = await aiUser();
  if (!user) redirect("/admin/login?next=/ai");
  const [models, themes] = await Promise.all([listModels(), listThemes()]);
  return (
    <AiApp
      user={{ name: user.name, email: user.email }}
      limit={dailyLimit(user.role)}
      themes={themes}
      models={models.map((m) => ({ key: m.key, label: m.label, hint: m.hint ?? "", group: PROVIDER_LABEL[m.provider], vision: m.vision, web: m.web }))}
    />
  );
}
