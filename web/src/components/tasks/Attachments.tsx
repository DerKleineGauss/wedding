import { useQuery } from "@tanstack/react-query";
import { DownloadIcon, FileIcon, FileImageIcon, FileSpreadsheetIcon, FileTextIcon, PaperclipIcon, XIcon } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { ConfirmButton } from "@/components/common/ConfirmButton";
import { api, useWrite } from "@/lib/queries";
import { MAX_FILES_PER_TASK, checkUploads, formatBytes, isPreviewable } from "@/lib/tasks";
import type { TaskFile } from "@/lib/api/types";
import { cn } from "@/lib/utils";
import { inv } from "./common";

const plural = (n: number) => (n === 1 ? "1 Datei" : `${n} Dateien`);

/** Lädt Dateien nacheinander hoch; auch nach dem Schließen des Dialogs. */
export function useUploadFiles() {
  return useWrite(
    async ({ taskId, files }: { taskId: string; files: File[] }) => {
      for (const f of files) await api().uploadTaskFile(taskId, f);
    },
    { ok: ({ files }) => `${plural(files.length)} hochgeladen.`, invalidate: inv },
  );
}

/** Nur zulässige Dateien durchlassen, den Rest melden. */
function accept(list: FileList | File[] | null, existing: number): File[] {
  const files = Array.from(list ?? []);
  const { ok, rejected } = checkUploads(files, existing);
  if (rejected.length) toast.error(`Nicht übernommen: ${rejected.join("; ")}`);
  return ok.map((i) => files[i]);
}

function TypeIcon({ mime, className }: { mime: string; className?: string }) {
  const I = mime.startsWith("image/") ? FileImageIcon
    : /pdf|text|word|document/.test(mime) ? FileTextIcon
    : /sheet|excel|csv/.test(mime) ? FileSpreadsheetIcon
    : FileIcon;
  return <I className={className} />;
}

/**
 * Anhänge im Aufgaben-Dialog. Bestehende Aufgabe: sofort hochladen.
 * Neue Aufgabe (taskId null): Dateien vormerken, sie werden nach dem Anlegen hochgeladen.
 */
export function Attachments({ taskId, files, pending, onPending }: {
  taskId: string | null; files: TaskFile[]; pending: File[]; onPending: (f: File[]) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const upload = useUploadFiles();
  const del = useWrite((f: TaskFile) => api().deleteTaskFile(f), { ok: "Anhang entfernt.", invalidate: inv });
  const urls = useQuery({
    queryKey: ["taskFileUrls", files.map((f) => f.id).join(",")],
    queryFn: () => api().taskFileUrls(files),
    enabled: files.length > 0,
    staleTime: 50 * 60_000,
    refetchInterval: false,
    refetchOnWindowFocus: false,
  });
  const count = files.length + pending.length;

  const add = (list: FileList | File[] | null) => {
    const ok = accept(list, count);
    if (!ok.length) return;
    if (taskId) upload.mutate({ taskId, files: ok });
    else onPending([...pending, ...ok]);
  };

  const downloadHref = (f: TaskFile, url: string) =>
    api().demo ? url : `${url}${url.includes("?") ? "&" : "?"}download=${encodeURIComponent(f.name)}`;

  return (
    <div className="grid gap-1.5">
      <span className="text-[13px] font-semibold">
        Anhänge {count > 0 && <span className="tabular font-normal text-muted-foreground">({count})</span>}
      </span>
      {(files.length > 0 || pending.length > 0) && (
        <ul className="grid gap-1">
          {files.map((f) => {
            const url = urls.data?.[f.id];
            return (
              <li key={f.id} className="flex items-center gap-2.5 rounded-lg border bg-background p-1.5 pr-2">
                <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-md bg-secondary text-muted-foreground">
                  {url && isPreviewable(f.mime) ? <img src={url} alt="" className="size-full object-cover" loading="lazy" /> : <TypeIcon mime={f.mime} className="size-5" />}
                </span>
                <div className="grid min-w-0 flex-1">
                  {url ? (
                    <a href={url} target="_blank" rel="noopener noreferrer" className="truncate text-sm font-medium hover:underline">{f.name}</a>
                  ) : (
                    <span className="truncate text-sm font-medium">{f.name}</span>
                  )}
                  <span className="tabular text-xs text-muted-foreground">{formatBytes(f.size)} · {new Date(f.createdAt).toLocaleDateString("de-DE")}</span>
                </div>
                {url && (
                  <a href={downloadHref(f, url)} download={f.name} className="inline-flex size-8 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground" aria-label={`${f.name} herunterladen`}>
                    <DownloadIcon className="size-4" />
                  </a>
                )}
                <ConfirmButton size="sm" variant="ghost" onConfirm={() => del.mutate(f)} armedLabel={`${f.name} wirklich entfernen?`}>
                  <XIcon /><span className="sr-only">{f.name} entfernen</span>
                </ConfirmButton>
              </li>
            );
          })}
          {pending.map((f, i) => (
            <li key={`p${i}`} className="flex items-center gap-2.5 rounded-lg border border-dashed bg-background p-1.5 pr-2">
              <span className="grid size-10 shrink-0 place-items-center rounded-md bg-secondary text-muted-foreground"><TypeIcon mime={f.type} className="size-5" /></span>
              <div className="grid min-w-0 flex-1">
                <span className="truncate text-sm font-medium">{f.name}</span>
                <span className="text-xs text-muted-foreground">{formatBytes(f.size)} · wird beim Anlegen hochgeladen</span>
              </div>
              <button type="button" className="inline-flex size-8 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary" aria-label={`${f.name} entfernen`} onClick={() => onPending(pending.filter((_, k) => k !== i))}>
                <XIcon className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {count < MAX_FILES_PER_TASK && (
        <div
          onDragOver={(e) => { e.preventDefault(); setOver(true); }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); add(e.dataTransfer.files); }}
          className={cn("flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-dashed px-3 py-2.5 text-[13px] text-muted-foreground transition-colors", over && "border-sanddorn bg-sanddorn-tint")}
        >
          <button
            type="button"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border bg-background px-3 font-medium text-foreground hover:border-sanddorn disabled:opacity-60"
            onClick={() => input.current?.click()}
            disabled={upload.isPending}
          >
            <PaperclipIcon className="size-4" /> {upload.isPending ? "Lädt hoch …" : "Datei anhängen"}
          </button>
          <span>oder hierher ziehen · bis 25 MB</span>
          <input
            ref={input}
            type="file"
            multiple
            className="sr-only"
            tabIndex={-1}
            aria-label="Dateien anhängen"
            onChange={(e) => { add(e.target.files); e.target.value = ""; }}
          />
        </div>
      )}
    </div>
  );
}
