import { useRouter } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Field, fieldClass } from "@/components/dle/primitives";
import { useActor } from "@/components/dle/project";
import { readImage } from "@/components/dle/register-artifact-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { ComponentContract, ComponentState } from "@/domain/types";
import { service } from "@/services";

const message = (cause: unknown, fallback: string) =>
  cause instanceof Error ? cause.message : fallback;

/** New state definitions change the contract, so this opens a proposal rather than editing the component. */
export function ProposeStateDialog({
  projectId,
  component,
  open,
  onOpenChange,
}: {
  projectId: string;
  component: ComponentContract;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const author = useActor();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [motivation, setMotivation] = useState("");
  const [required, setRequired] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const proposal = await service.components.proposeState(projectId, {
        componentId: component.id,
        name,
        description,
        motivation,
        required,
        author,
      });
      await router.invalidate();
      toast(`Opened ${proposal.id}`, {
        description: "The state is added when a reviewer approves the proposal.",
        action: {
          label: "Review",
          onClick: () =>
            void router.navigate({
              to: "/p/$projectId/proposals/$proposalId",
              params: { projectId, proposalId: proposal.id },
            }),
        },
      });
      setName("");
      setDescription("");
      setMotivation("");
      onOpenChange(false);
    } catch (cause) {
      setError(message(cause, "The proposal could not be opened."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Propose a state for {component.name}</DialogTitle>
          <DialogDescription>
            Approved contracts are protected. This opens a change proposal; the contract changes
            only when a reviewer approves it.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-4">
          <Field label="State name">
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={fieldClass}
              placeholder="Selected"
              maxLength={40}
            />
          </Field>
          <Field label="Description">
            <input
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={fieldClass}
              placeholder="What the user sees in this state"
              maxLength={160}
            />
          </Field>
          <Field label="Motivation">
            <textarea
              required
              value={motivation}
              onChange={(e) => setMotivation(e.target.value)}
              className={`${fieldClass} h-20 py-2`}
              placeholder="Why the contract needs this state"
              maxLength={500}
            />
          </Field>
          <label className="flex items-center gap-2 text-[13px]">
            <input
              type="checkbox"
              checked={required}
              onChange={(e) => setRequired(e.target.checked)}
              className="size-4 accent-foreground"
            />
            Required state (counts towards coverage)
          </label>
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
              {busy ? "Opening…" : "Open proposal"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Registers a visual reference for one state. It is recorded as declared until it is reviewed. */
export function RegisterReferenceDialog({
  projectId,
  component,
  state,
  onClose,
}: {
  projectId: string;
  component: ComponentContract;
  state: ComponentState | null;
  onClose: () => void;
}) {
  const router = useRouter();
  const author = useActor();
  const [file, setFile] = useState<File | null>(null);
  const [ref, setRef] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!state || !file) return;
    setBusy(true);
    setError(null);
    try {
      const media = await readImage(file);
      const record = await service.evidence.registerStateReference(projectId, {
        componentId: component.id,
        stateId: state.id,
        media,
        ref: ref.trim() || `upload://${file.name}`,
        author,
      });
      await router.invalidate();
      toast(`Registered ${record.id}`, {
        description: `${component.name} · ${state.name} · design is now declared, not verified`,
      });
      setFile(null);
      setRef("");
      onClose();
    } catch (cause) {
      setError(message(cause, "The reference could not be registered."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={state !== null} onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Register visual reference</DialogTitle>
          <DialogDescription>
            {component.name} · {state?.name}. The reference is recorded as design evidence with
            status “declared”. It becomes verified only after review by the service.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-4">
          <Field label="Image" hint="Shown uncropped on the specimen sheet.">
            <input
              required
              type="file"
              accept="image/*"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="block w-full text-[13px] file:mr-3 file:h-9 file:cursor-pointer file:border file:border-solid file:border-input file:bg-paper file:px-3 file:text-[13px] file:font-medium"
            />
          </Field>
          <Field
            label="Source reference"
            hint="Optional locator of the design in its source system."
          >
            <input
              value={ref}
              onChange={(e) => setRef(e.target.value)}
              className={fieldClass}
              placeholder="artifact://ART-010@r1#data-table"
              maxLength={200}
            />
          </Field>
          {error ? (
            <p role="alert" className="text-[13px] text-vermilion-ink">
              {error}
            </p>
          ) : null}
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "Registering…" : "Register reference"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
