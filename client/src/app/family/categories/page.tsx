import { RequireFamily } from "@/components/auth/require-session";
import { CategoriesPanel } from "@/components/family/categories-panel";

export default function CategoriesPage() {
  return (
    <RequireFamily>
      <main className="flex flex-1 flex-col px-6 py-10">
        <CategoriesPanel />
      </main>
    </RequireFamily>
  );
}
