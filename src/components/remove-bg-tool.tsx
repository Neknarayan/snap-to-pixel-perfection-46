import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { AlertCircle, Download, ImageUp, Loader2, RefreshCcw, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ACCEPTED_TYPES, MAX_FILE_BYTES } from "@/lib/plans";
import { removeBackground } from "@/lib/remove-bg.functions";
import { useSession } from "@/hooks/use-session";

type Stage = "idle" | "selected" | "processing" | "done";

interface Picked {
  file: File;
  previewUrl: string;
}

function formatSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function readBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("read failed"));
    reader.onload = () => {
      const result = String(reader.result);
      resolve(result.slice(result.indexOf(",") + 1));
    };
    reader.readAsDataURL(file);
  });
}

export function RemoveBgTool() {
  const { user, loading: sessionLoading } = useSession();
  const runRemoval = useServerFn(removeBackground);
  const queryClient = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const previewUrlRef = useRef<string | null>(null);

  const [stage, setStage] = useState<Stage>("idle");
  const [picked, setPicked] = useState<Picked | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [creditsLeft, setCreditsLeft] = useState<number | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    previewUrlRef.current = picked?.previewUrl ?? null;
  }, [picked]);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    };
  }, []);

  const reset = useCallback(() => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewUrlRef.current = null;
    setPicked(null);
    setResult(null);
    setCreditsLeft(null);
    setError(null);
    setStage("idle");
    if (inputRef.current) inputRef.current.value = "";
  }, []);

  const choose = useCallback((file: File | undefined | null) => {
    if (!file) return;
    setError(null);
    if (!ACCEPTED_TYPES.includes(file.type)) {
      setError("Please upload a JPG, JPEG, PNG, or WEBP image.");
      return;
    }
    if (file.size === 0) {
      setError("This file appears to be empty. Please choose another image.");
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setError("This image is too large. Please upload a smaller image.");
      return;
    }
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    const previewUrl = URL.createObjectURL(file);
    previewUrlRef.current = previewUrl;
    setPicked({ file, previewUrl });
    setResult(null);
    setCreditsLeft(null);
    setStage("selected");
  }, []);

  async function process() {
    if (!picked || stage === "processing") return;
    setStage("processing");
    setError(null);
    try {
      const base64 = await readBase64(picked.file);
      const response = await runRemoval({
        data: { fileName: picked.file.name, mimeType: picked.file.type, data: base64 },
      });
      if (!response.ok || !response.resultUrl) {
        setError(response.error ?? "We couldn't process your image right now. Please try again.");
        setStage("selected");
        return;
      }
      setResult(response.resultUrl);
      setCreditsLeft(typeof response.creditsLeft === "number" ? response.creditsLeft : null);
      setStage("done");
      void queryClient.invalidateQueries({ queryKey: ["profile"] });
      void queryClient.invalidateQueries({ queryKey: ["jobs"] });
    } catch (err) {
      console.error(err);
      setError("Connection failed. Please check your internet connection and try again.");
      setStage("selected");
    }
  }

  async function download() {
    if (!result || downloading) return;
    setDownloading(true);
    setError(null);
    let objectUrl: string | null = null;
    try {
      const link = document.createElement("a");
      if (result.startsWith("data:")) {
        link.href = result;
      } else {
        const response = await fetch(result);
        if (!response.ok) throw new Error(`download failed ${response.status}`);
        const blob = await response.blob();
        objectUrl = URL.createObjectURL(blob);
        link.href = objectUrl;
      }
      link.download = `youcut-${(picked?.file.name ?? "image").replace(/\.[^.]+$/, "")}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      console.error(err);
      setError("We couldn't download the PNG right now. Please try again.");
    } finally {
      setDownloading(false);
      if (objectUrl) {
        const urlToRevoke = objectUrl;
        setTimeout(() => URL.revokeObjectURL(urlToRevoke), 1000);
      }
    }
  }

  return (
    <div id="tool" className="card-soft p-4 sm:p-6" style={{ boxShadow: "var(--shadow-lift)" }}>
      {stage === "idle" || !picked ? (
        <div
          role="button"
          tabIndex={0}
          onClick={() => inputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            choose(e.dataTransfer.files?.[0]);
          }}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-14 text-center transition-colors ${
            dragging ? "border-primary bg-primary/5" : "border-border bg-muted/40 hover:bg-muted"
          }`}
        >
          <span className="flex size-14 items-center justify-center rounded-2xl bg-primary/15 text-primary">
            <ImageUp className="size-7" />
          </span>
          <p className="mt-4 font-display text-lg font-semibold">Drag &amp; drop your image here</p>
          <p className="mt-1 text-sm text-muted-foreground">or click to browse</p>
          <p className="mt-4 text-xs text-muted-foreground">
            JPG, JPEG, PNG or WEBP · up to {formatSize(MAX_FILE_BYTES)}
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <figure className="space-y-2">
              <figcaption className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Original
              </figcaption>
              <div className="flex h-64 items-center justify-center overflow-hidden rounded-xl border border-border bg-muted/50">
                <img
                  src={picked.previewUrl}
                  alt={`Original upload: ${picked.file.name}`}
                  className="max-h-full max-w-full object-contain"
                />
              </div>
            </figure>

            <figure className="space-y-2">
              <figcaption className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Transparent result
              </figcaption>
              <div className="checkerboard relative flex h-64 items-center justify-center overflow-hidden rounded-xl border border-border">
                {result ? (
                  <img
                    src={result}
                    alt="Background removed result with transparent background"
                    className="max-h-full max-w-full object-contain"
                  />
                ) : stage === "processing" ? (
                  <div className="flex flex-col items-center gap-2 rounded-xl bg-background/85 px-4 py-3 text-center">
                    <Loader2 className="size-6 animate-spin text-primary" />
                    <p className="text-sm font-semibold">Removing background…</p>
                    <p className="max-w-[16rem] text-xs text-muted-foreground">
                      AI is detecting the subject and removing the background.
                    </p>
                  </div>
                ) : (
                  <p className="px-6 text-center text-sm text-muted-foreground">
                    Your transparent PNG will appear here.
                  </p>
                )}
              </div>
            </figure>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-muted/50 px-4 py-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{picked.file.name}</p>
              <p className="text-xs text-muted-foreground">
                {formatSize(picked.file.size)} ·{" "}
                {picked.file.type.replace("image/", "").toUpperCase()}
              </p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={reset}
              disabled={stage === "processing"}
              className="gap-1"
            >
              <X className="size-4" /> Remove
            </Button>
          </div>

          {stage === "done" ? (
            <div className="space-y-4">
              <p
                role="status"
                className="flex flex-wrap items-center gap-2 text-sm font-semibold text-primary"
              >
                <Sparkles className="size-4" /> Background Removed Successfully
                {creditsLeft !== null ? (
                  <span className="font-normal text-muted-foreground">
                    · {creditsLeft} credit{creditsLeft === 1 ? "" : "s"} remaining
                  </span>
                ) : null}
              </p>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Button size="lg" className="gap-2" onClick={download} disabled={downloading}>
                  {downloading ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Download className="size-4" />
                  )}
                  Download PNG
                </Button>
                <Button size="lg" variant="outline" className="gap-2" onClick={reset}>
                  <RefreshCcw className="size-4" /> Remove Another Image
                </Button>
              </div>
            </div>
          ) : sessionLoading ? null : user ? (
            <Button
              size="lg"
              className="w-full gap-2"
              onClick={process}
              disabled={stage === "processing"}
            >
              {stage === "processing" ? (
                <>
                  <Loader2 className="size-4 animate-spin" /> Removing background…
                </>
              ) : (
                <>
                  <Sparkles className="size-4" /> Remove Background
                </>
              )}
            </Button>
          ) : (
            <div className="space-y-2 text-center">
              <p className="text-sm text-muted-foreground">
                Create a free account to run your first 5 removals.
              </p>
              <Button size="lg" className="w-full" asChild>
                <Link to="/auth" search={{ mode: "signup" }}>
                  Sign up free &amp; Remove Background
                </Link>
              </Button>
            </div>
          )}
        </div>
      )}

      {error ? (
        <p
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </p>
      ) : null}

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_TYPES.join(",")}
        className="hidden"
        onChange={(e) => choose(e.target.files?.[0])}
      />
    </div>
  );
}
