import { ArrowUpRight } from "lucide-react";
import BlurFade from "@/components/magicui/blur-fade";
import { LISTENING_TO } from "@/data/listening-to";

export function ListeningTo({ delay = 0 }: { delay?: number }) {
  return (
    <section id="listening" aria-labelledby="listening-title">
      <BlurFade delay={delay}>
        <div className="space-y-4">
          <h2 id="listening-title" className="text-xl font-bold">
            Listening to
          </h2>

          <ul className="divide-y divide-border/70">
            {LISTENING_TO.map((song, index) => (
              <li key={song.url}>
                <a
                  href={song.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex min-w-0 items-center gap-3 py-2.5 first:pt-0 last:pb-0"
                  aria-label={`Listen to ${song.title} by ${song.artist} on YouTube Music`}
                >
                  <span className="w-5 shrink-0 text-[10px] tabular-nums text-muted-foreground/50">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="size-12 shrink-0 overflow-hidden rounded-md border border-border/70 bg-muted">
                    <img src={song.artworkUrl} alt="" className="size-full object-cover" loading="lazy" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium leading-snug transition-colors group-hover:text-foreground/70">
                      {song.title}
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-muted-foreground" title={song.artist}>
                      {song.artist}
                    </span>
                  </span>
                  <ArrowUpRight aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground/40 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-foreground" />
                </a>
              </li>
            ))}
          </ul>
        </div>
      </BlurFade>
    </section>
  );
}
