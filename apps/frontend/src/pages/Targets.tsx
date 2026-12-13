import { useState } from "react";
import { motion } from "motion/react";
import { Plus, Server } from "lucide-react";
import { useCreateTarget, useTargets } from "@/lib/queries";
import { ApiError } from "@/lib/api";
import { ago, label } from "@/lib/format";
import { Badge, Button, Card, EmptyState, ErrorState, Input, Modal, PageHeader, Skeleton, Textarea } from "@/components/ui";

export default function Targets() {
  const q = useTargets(); const create = useCreateTarget();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(""); const [endpoint, setEndpoint] = useState(""); const [description, setDescription] = useState(""); const [err, setErr] = useState("");

  async function submit() {
    setErr("");
    try {
      await create.mutateAsync({ name: name.trim(), endpoint: endpoint.trim() || undefined, description: description.trim() || undefined });
      setOpen(false); setName(""); setEndpoint(""); setDescription("");
    } catch (e) { setErr(e instanceof ApiError ? (e.issues ? "Check the fields: the endpoint must be a full URL." : e.message) : "Could not create the target."); }
  }

  return (
    <>
      <PageHeader title="Targets" description="The agents and MCP servers you test. Each scan attacks exactly one target." actions={<Button onClick={() => setOpen(true)}><Plus className="size-4" />New target</Button>} />
      {q.isError ? <ErrorState message={(q.error as Error).message} onRetry={() => q.refetch()} /> : q.isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-32" />)}</div>
      ) : !q.data?.length ? (
        <EmptyState icon={<Server className="size-5" />} title="No targets yet" body="Add the agent or MCP server you want to attack." action={<Button onClick={() => setOpen(true)}>Add a target</Button>} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {q.data.map((t, i) => (
            <motion.div key={t.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * .04 }}>
              <Card className="h-full p-5">
                <div className="flex items-start justify-between gap-3"><div className="flex items-center gap-3"><div className="grid size-9 place-items-center rounded-lg border border-line bg-raised text-accent"><Server className="size-4" /></div><span className="font-medium">{t.name}</span></div><Badge tone={t.status === "ACTIVE" ? "ok" : "neutral"}>{label(t.status)}</Badge></div>
                {t.description && <p className="mt-3 line-clamp-2 text-sm text-muted">{t.description}</p>}
                <div className="mt-4 truncate font-mono text-xs text-faint">{t.endpoint ?? "No endpoint set"}</div>
                <div className="mt-1 text-xs text-faint">Added {ago(t.createdAt)}</div>
              </Card>
            </motion.div>
          ))}
        </div>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title="New target" description="Name it, and optionally point to its endpoint.">
        <div className="space-y-4">
          <Input label="Name" value={name} onChange={(e) => setName(e.target.value)} />
          <Input label="Endpoint (optional)" placeholder="https://agent.example.com/mcp" value={endpoint} onChange={(e) => setEndpoint(e.target.value)} className="font-mono" />
          <Textarea label="Description (optional)" value={description} onChange={(e) => setDescription(e.target.value)} />
          {err && <p role="alert" className="text-sm text-bad">{err}</p>}
          <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button disabled={!name.trim()} loading={create.isPending} onClick={submit}>Create target</Button></div>
        </div>
      </Modal>
    </>
  );
}
