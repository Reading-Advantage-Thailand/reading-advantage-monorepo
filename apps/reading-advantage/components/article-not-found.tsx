import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/routing";
import { getScopedI18n } from "@/locales/server";

/**
 * Builds the view for an address that names no article, with a way back to reading.
 * @returns The not-found view in the request locale.
 */
export async function articleNotFoundView() {
  const [article, profile] = await Promise.all([
    getScopedI18n("pages.student.readPage.article"),
    getScopedI18n("pages.settingsUserProfile"),
  ]);

  return (
    <div className="mt-20 flex flex-col items-center gap-6 text-center">
      <h1 className="text-2xl font-bold">{article("articleNotFound")}</h1>
      <Link href="/student/read" className={buttonVariants()}>
        {profile("backLink")}
      </Link>
    </div>
  );
}
