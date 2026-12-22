import type { ReactNode } from "react";
import { TechIcon } from "@/components/TechIcon";

/**
 * A tilted ring of tech logos circling the About photo in 3D: logos pass in front of
 * the photo, then behind it. Pure CSS (no JS). It pauses on hover and stands still for reduced motion.
 * The logos are decoration; the same stack is listed in text right below, so screen readers skip them.
 */
export function TechOrbit({ names, className = "", children }: { names: string[]; className?: string; children: ReactNode }) {
  const items = names.slice(0, 6);
  return (
    <div className={`tech-orbit ${className}`}>
      {children}
      {items.length > 0 && (
        <div aria-hidden="true" className="tech-orbit-ring">
          {items.map((name, i) => (
            <span key={name} className="tech-orbit-slot" style={{ ["--a" as string]: `${(360 / items.length) * i}deg` }}>
              <span className="tech-orbit-chip" title={name}>
                <TechIcon name={name} className="h-4 w-4" />
              </span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
