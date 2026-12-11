import { redirect } from "next/navigation";
import { AiApp } from "@/components/ai/AiApp";
import { aiKey, aiUser, dailyLimit } from "@/lib/ai";
import { db } from "@/lib/db";
import { listModels, PROVIDER_LABEL } from "@/lib/aiModels";
import { listThemes } from "@/lib/content";

export const dynamic = "force-dynamic";

export default async function AiPage() {
  const user = await aiUser();
  if (!user) redirect("/admin/login?next=/ai");
  const [models, themes] = await Promise.all([listModels(), listThemes()]);
  const sql = await db();
  const k = sql ? await aiKey(sql, user).catch(() => null) : null;
  const own = Boolean(k && "key" in k && k.own);
  return (
    <AiApp
      user={{ name: user.name, email: user.email }}
      limit={dailyLimit(user.role, own)}
      needsKey={Boolean(k && "error" in k && k.error === "need_key")}
      themes={themes}
      models={models.map((m) => ({ key: m.key, label: m.label, hint: m.hint ?? "", group: PROVIDER_LABEL[m.provider], vision: m.vision, web: m.web }))}
    />
  );
}
