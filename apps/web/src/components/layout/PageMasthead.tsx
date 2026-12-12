import type { ReactNode } from "react";

import { Photo } from "@/components/ui/Photo";
import type { PhoenixPhoto } from "@/lib/phoenix-media";
import { pick } from "@/lib/localized";

type Tone = "burgundy" | "night" | "plain";

/**
 * The shared opening of every public inner page: a drenched field, the title in the display face at
 * poster scale, the lead, and an optional pair of photographs or custom aside.
 */
export function PageMasthead({
  locale,
  title,
  lead,
  tone = "burgundy",
  photos,
  aside,
  children,
}: {
  locale: string;
  title: string;
  lead?: ReactNode;
  tone?: Tone;
  /** One or two library photographs, shown as an offset pair at the inline end. */
  photos?: PhoenixPhoto[];
  aside?: ReactNode;
  /** Extra content under the lead (actions, notes). */
  children?: ReactNode;
}) {
  const side =
    aside ??
    (photos && photos.length > 0 ? (
      <div className="phx-masthead__photos">
        {photos.slice(0, 2).map((photo, i) => (
          <figure key={photo.url} className="phx-photo">
            <Photo
              src={photo.url}
              alt={pick(locale, photo.altAr, photo.altEn)}
              sizes={i === 0 ? "(min-width: 1024px) 24vw, 60vw" : "(min-width: 1024px) 16vw, 40vw"}
              loading="eager"
            />
          </figure>
        ))}
      </div>
    ) : null);

  return (
    <section className={`phx-masthead phx-masthead--${tone}`}>
      <div className="phx-wrap">
        <div className="phx-masthead__grid" data-has-aside={side ? "true" : "false"}>
          <div>
            <h1 className="phx-display">{title}</h1>
            {lead && <p className="phx-lead phx-masthead__lead">{lead}</p>}
            {children}
          </div>
          {side && <div className="phx-masthead__aside">{side}</div>}
        </div>
      </div>
    </section>
  );
}
