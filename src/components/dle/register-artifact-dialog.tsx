import { useRouter } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { ARTIFACT_TYPE_LABEL } from "@/components/dle/artifact-meta";
import { Field, fieldClass } from "@/components/dle/primitives";
import { useActor } from "@/components/dle/project";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ARTIFACT_TYPES, type ArtifactType, type Media } from "@/domain/types";
import { service } from "@/services";

/** Reads an image file into a media reference with its natural size. */
export function readImage(file: File): Promise<Media> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("The file could not be read."));
    reader.onload = () => {
      const url = String(reader.result);
      const image = new Image();
      image.onerror = () => reject(new Error("The file is not an image the browser can display."));
      image.onload = () =>
        resolve({ kind: "image", url, width: image.naturalWidth, height: image.naturalHeight });
      image.src = url;
    };
    reader.readAsDataURL(file);
  });
}

export function RegisterArtifactDialog({
  projectId,
  open,
  onOpenChange,
}: {
  projectId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const author = useActor();
  const [name, setName] = useState("");
  const [type, setType] = useState<ArtifactType>("mockup");
  const [group, setGroup] = useState("");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!file) {
      setError("Choose the image of the design.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const media = await readImage(file);
      const artifact = await service.artifacts.register(projectId, {
        name,
        type,
        group,
        description,
        media,
        author,
      });
      await router.invalidate();
      toast(`Registered ${artifact.id}`, {
        description: `${artifact.name} · revision r1 · not validated`,
      });
      setName("");
      setGroup("");
      setDescription("");
      setFile(null);
      onOpenChange(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The artifact could not be registered.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Register artifact</DialogTitle>
          <DialogDescription>
            Adds a saved design to the archive as revision r1. Without a structured representation
            it stays not validated.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-4">
          <Field label="Name">
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={fieldClass}
              placeholder="Shift handover report"
              maxLength={80}
            />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Type">
              <select
                value={type}
                onChange={(e) => setType(e.target.value as ArtifactType)}
                className={fieldClass}
              >
                {ARTIFACT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {ARTIFACT_TYPE_LABEL[t]}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Group">
              <input
                value={group}
                onChange={(e) => setGroup(e.target.value)}
                className={fieldClass}
                placeholder="Operations"
                maxLength={40}
              />
            </Field>
          </div>
          <Field label="Description">
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={fieldClass}
              maxLength={200}
            />
          </Field>
          <Field
            label="Image"
            hint="PNG, JPEG, WebP or SVG. Shown uncropped at its own aspect ratio."
          >
            <input
              required
              type="file"
              accept="image/*"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="block w-full text-[13px] file:mr-3 file:h-9 file:cursor-pointer file:border file:border-solid file:border-input file:bg-paper file:px-3 file:text-[13px] file:font-medium"
            />
          </Field>
          {error ? (
            <p role="alert" className="text-[13px] text-vermilion-ink">
              {error}
            </p>
          ) : null}
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "Registering…" : "Register artifact"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
