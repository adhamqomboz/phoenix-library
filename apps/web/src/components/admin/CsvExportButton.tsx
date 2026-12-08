"use client";

import { Download } from "lucide-react";

import { Button } from "@/components/ui/button";

export function CsvExportButton({ resource }: { resource: string }) {
  return (
    <Button asChild size="sm" variant="outline">
      <a href={`/api/admin/export/${resource}`} download>
        <Download className="h-4 w-4" aria-hidden="true" />
        <span>CSV</span>
      </a>
    </Button>
  );
}
