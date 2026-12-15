import type { ReactNode } from "react";
import type { Place } from "@/lib/rpg/places";
import type { PackId } from "@/lib/rpg/subject-packs/schema";
import { resolvePlaceBackdrop } from "@/lib/rpg/subject-packs/loader";
import { cn } from "@/lib/utils";
import "@/styles/subjects.css";

/**
 * A place of the skin (docs/primary-rpg-skin.md rule 3): the Forge backdrop fixed behind the
 * page at the phone or desktop aspect, a vignette, and the page content over it. Night mode
 * darkens the backdrop through the stylesheet. With a subject pack the mapped place renders the
 * pack day and night backdrops; an unmapped place, `off`, or no pack renders the base backdrop.
 * @param props.place The Forge scene. It stays the base place.
 * @param props.pack The subject pack id, or `off`. Optional.
 * @param props.dim True blurs and darkens the backdrop, for a reading page.
 * @param props.contained True clips the backdrop to the scene box, for a page inside the staff shell.
 * @param props.className Extra classes for the content wrapper.
 * @param props.children The page content.
 * @returns The scene.
 */
export function Scene({
  place,
  pack = "off",
  dim,
  contained,
  className,
  children,
}: {
  place: Place;
  pack?: PackId | "off";
  dim?: boolean;
  contained?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const resolved = resolvePlaceBackdrop(place, pack);
  return (
    <div className={cn("cq", contained && "cq-scene--staff")} data-place={place}>
      <div className={cn("cq-backdrop", dim && "cq-backdrop--dim", resolved.kind === "pack" && "cq-backdrop--pack")} aria-hidden="true">
        {resolved.kind === "pack" ? (
          <>
            <picture className="subject-backdrop--day">
              <source media="(min-width: 900px)" srcSet={resolved.files.landscapeDay} type="image/webp" />
              <img src={resolved.files.portraitDay} alt="" fetchPriority="high" decoding="async" />
            </picture>
            <picture className="subject-backdrop--night">
              <source media="(min-width: 900px)" srcSet={resolved.files.landscapeNight} type="image/webp" />
              <img src={resolved.files.portraitNight} alt="" loading="lazy" decoding="async" />
            </picture>
          </>
        ) : (
          <picture>
            <source media="(min-width: 900px)" srcSet={resolved.files.desktop} type="image/webp" />
            <img src={resolved.files.phone} alt="" fetchPriority="high" decoding="async" />
          </picture>
        )}
      </div>
      <div className={cn("cq-content flex flex-col gap-5", className)}>{children}</div>
    </div>
  );
}
