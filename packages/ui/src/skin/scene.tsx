import type { ReactNode } from "react";
import { cn } from "@reading-advantage/utils";
import { PLACES, type Place } from "./places";

/** The files of a base backdrop. */
export type BackdropFiles = { phone: string; desktop: string };

/** The files of a subject pack backdrop. */
export type PackBackdropFiles = { portraitDay: string; landscapeDay: string; portraitNight: string; landscapeNight: string };

/** What the scene draws behind the page. */
export type Backdrop = { kind: "base"; files: BackdropFiles } | { kind: "pack"; files: PackBackdropFiles };

/**
 * A place of the skin (docs/primary-rpg-skin.md rule 3): the Forge backdrop fixed behind the
 * page at the phone or desktop aspect, a vignette, and the page content over it. Night mode
 * darkens the backdrop through the stylesheet. The backdrop files come from the
 * `resolveBackdrop` prop, so the skin imports no subject pack loader.
 * @param props.place The Forge scene. It stays the base place.
 * @param props.places The places of the consuming app; the base list by default.
 * @param props.pack The subject pack id, or `off`. Optional.
 * @param props.dim True blurs and darkens the backdrop, for a reading page.
 * @param props.contained True clips the backdrop to the scene box, for a page inside the staff shell.
 * @param props.resolveBackdrop Resolves the backdrop files of a place and pack.
 * @param props.className Extra classes for the content wrapper.
 * @param props.children The page content.
 * @returns The scene.
 */
export function Scene({
  place,
  places = PLACES,
  pack = "off",
  dim,
  contained,
  resolveBackdrop,
  className,
  children,
}: {
  place: Place;
  places?: readonly Place[];
  pack?: string;
  dim?: boolean;
  contained?: boolean;
  resolveBackdrop: (place: Place, pack: string) => Backdrop;
  className?: string;
  children: ReactNode;
}) {
  const resolved = places.includes(place) ? resolveBackdrop(place, pack) : null;
  return (
    <div className={cn("cq", contained && "cq-scene--staff")} data-place={place}>
      <div className={cn("cq-backdrop", dim && "cq-backdrop--dim", resolved?.kind === "pack" && "cq-backdrop--pack")} aria-hidden="true">
        {resolved?.kind === "pack" ? (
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
        ) : resolved ? (
          <picture>
            <source media="(min-width: 900px)" srcSet={resolved.files.desktop} type="image/webp" />
            <img src={resolved.files.phone} alt="" fetchPriority="high" decoding="async" />
          </picture>
        ) : null}
      </div>
      <div className={cn("cq-content flex flex-col gap-5", className)}>{children}</div>
    </div>
  );
}
