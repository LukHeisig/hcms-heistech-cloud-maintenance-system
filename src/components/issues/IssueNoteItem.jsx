import React from "react";
import { Button } from "@/components/ui/button";
import { Trash2, User } from "lucide-react";
import { format } from "date-fns";
import { cs } from "date-fns/locale";

export default function IssueNoteItem({ note, canDelete, onDelete }) {
  return (
    <div className="rounded-lg border border-border bg-muted p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
          <User className="h-3 w-3" />
          <span className="font-medium text-foreground">{note.author_name || note.created_by}</span>
          <span>{format(new Date(note.created_date), "d. M. yyyy HH:mm", { locale: cs })}</span>
        </div>
        {canDelete && (
          <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0 text-destructive" aria-label="Smazat poznámku" onClick={onDelete}>
            <Trash2 className="h-4 w-4" />
          </Button>
        )}
      </div>
      <p className="mt-2 whitespace-pre-wrap text-sm text-foreground">{note.text}</p>
    </div>
  );
}