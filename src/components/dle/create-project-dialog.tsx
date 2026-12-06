import { useNavigate, useRouter } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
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
import { service, ServiceError } from "@/services";

const NAME_MAX = 80;
const DESCRIPTION_MAX = 200;

/**
 * Creates an empty project at r0 and opens its designs. Nothing is copied from another project:
 * the design system is entered into it afterwards.
 */
export function CreateProjectDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const navigate = useNavigate();
  const author = useActor();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [owner, setOwner] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const project = await service.projects.create({ name, description, owner }, author);
      await router.invalidate();
      setName("");
      setDescription("");
      setOwner("");
      onOpenChange(false);
      await navigate({ to: "/p/$projectId/designs", params: { projectId: project.id } });
    } catch (cause) {
      setError(cause instanceof ServiceError ? cause.message : "The project could not be created.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New project</DialogTitle>
          <DialogDescription>
            Creates an empty project at contract r0, with no components, artifacts or decisions. Its
            identifier is derived from the name.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-4">
          <Field label="Name">
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={fieldClass}
              placeholder="Kiln Works"
              maxLength={NAME_MAX}
            />
          </Field>
          <Field label="Description">
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={fieldClass}
              maxLength={DESCRIPTION_MAX}
            />
          </Field>
          <Field label="Owner" hint="Leave empty to use the signed-in name.">
            <input
              value={owner}
              onChange={(e) => setOwner(e.target.value)}
              className={fieldClass}
              placeholder={author.name}
            />
          </Field>
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
          <DialogFooter>
            <Button type="submit" disabled={busy}>
              {busy ? "Creating…" : "Create project"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
