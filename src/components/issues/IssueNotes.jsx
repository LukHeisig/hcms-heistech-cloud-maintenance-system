import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, MessageSquarePlus } from "lucide-react";
import IssueNoteItem from "@/components/issues/IssueNoteItem";

const MANAGING_ROLES = ["manager", "admin", "superAdmin"];

export default function IssueNotes({ issueId, companyId, user }) {
  const queryClient = useQueryClient();
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["issueNotes", issueId] });

  const { data: notes = [], isLoading } = useQuery({
    queryKey: ["issueNotes", issueId],
    queryFn: () => base44.entities.IssueNote.filter({ issue_id: issueId }, "created_date", 500),
  });

  const addNote = useMutation({
    mutationFn: () => base44.entities.IssueNote.create({
      issue_id: issueId,
      company_id: companyId,
      text: text.trim(),
      author_name: user.custom_display_name || user.full_name || user.email,
    }),
    onSuccess: () => { setText(""); setError(""); refresh(); },
    onError: () => setError("Poznámku se nepodařilo uložit. Nemáte oprávnění k tomuto podniku."),
  });

  const deleteNote = useMutation({
    mutationFn: (id) => base44.entities.IssueNote.delete(id),
    onSuccess: refresh,
  });

  return (
    <Card className="issue-detail-card">
      <CardHeader className="issue-detail-card-header">
        <CardTitle className="text-lg">Poznámky ({notes.length})</CardTitle>
      </CardHeader>
      <CardContent className="issue-detail-card-content space-y-3">
        {isLoading && <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />}
        {!isLoading && notes.length === 0 && <p className="text-sm text-muted-foreground">Zatím bez poznámek.</p>}
        {notes.map((note) => (
          <IssueNoteItem
            key={note.id}
            note={note}
            canDelete={note.created_by_id === user?.id || MANAGING_ROLES.includes(user?.user_type)}
            onDelete={() => window.confirm("Opravdu smazat poznámku?") && deleteNote.mutate(note.id)}
          />
        ))}
        <Textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder="Napište poznámku k závadě..." />
        {error && <p className="text-sm text-destructive">{error}</p>}
        <div className="flex justify-end">
          <Button onClick={() => addNote.mutate()} disabled={!text.trim() || !companyId || !user || addNote.isPending}>
            {addNote.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <MessageSquarePlus className="h-4 w-4" />}
            Přidat poznámku
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}