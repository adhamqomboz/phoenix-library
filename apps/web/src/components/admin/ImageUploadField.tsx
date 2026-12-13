"use client";

import type { UploadFolder, UploadResult } from "@phoenix/shared";
import { Upload, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLocalized } from "@/lib/use-localized";

interface ImageUploadFieldProps {
  label: string;
  folder: UploadFolder;
  url: string | null;
  publicId: string | null;
  onChange: (next: { url: string | null; publicId: string | null }) => void;
}

export function ImageUploadField({ label, folder, url, publicId, onChange }: ImageUploadFieldProps) {
  const { l } = useLocalized();
  const [uploading, setUploading] = useState(false);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch(`/api/admin/uploads?folder=${encodeURIComponent(folder)}`, {
        method: "POST",
        credentials: "same-origin",
        body: form,
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        const code: string | undefined = json?.error?.code;
        const known: Record<string, string> = {
          CLOUDINARY_AUTH_FAILED: l(
            "خدمة تخزين الصور رفضت بيانات الاعتماد. راجع إعدادات Cloudinary على الخادم.",
            "Image storage rejected the server's credentials. Check the Cloudinary settings.",
          ),
          CLOUDINARY_FORBIDDEN: l(
            "مفتاح Cloudinary لا يملك صلاحية رفع الصور. عدّل صلاحيات المفتاح في لوحة Cloudinary.",
            "The Cloudinary API key is not allowed to upload images. Update its permissions in Cloudinary.",
          ),
          CLOUDINARY_NOT_CONFIGURED: l("رفع الصور غير مُفعّل على الخادم.", "Image uploads are not configured on the server."),
          UPLOAD_REJECTED: l("تعذّرت معالجة الصورة، جرّب ملفًا آخر.", "The image could not be processed; try another file."),
          PAYLOAD_TOO_LARGE: l("حجم الصورة يتجاوز 5 ميغابايت.", "The image exceeds the 5 MB limit."),
        };
        throw new Error((code && known[code]) || json?.error?.message || l("تعذّر رفع الصورة", "Upload failed"));
      }
      const uploaded = json as UploadResult;
      onChange({ url: uploaded.url, publicId: uploaded.publicId });
      toast.success(l("تم رفع الصورة بنجاح", "Image uploaded"));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : l("تعذّر رفع الصورة", "Upload failed"));
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <div className="d-flex flex-wrap items-center gap-3">
        <Input
          type="url"
          value={url ?? ""}
          onChange={(e) => onChange({ url: e.target.value || null, publicId: e.target.value ? publicId : null })}
          placeholder="https://..."
          className="flex-1 min-w-48"
        />
        <label className="d-inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-border bg-secondary px-3 py-2 text-xs fw-medium hover:bg-secondary/80">
          <Upload className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{uploading ? l("جاري الرفع...", "Uploading...") : l("رفع صورة", "Upload")}</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="d-none"
            disabled={uploading}
            onChange={(e) => {
              void handleFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
        {url && (
          <Button type="button" size="sm" variant="ghost" onClick={() => onChange({ url: null, publicId: null })}>
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        )}
      </div>
      {url && (
        <div className="mt-2 overflow-hidden rounded-lg border border-border bg-secondary w-36 h-24">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt={label} className="h-100 w-100 object-cover" />
        </div>
      )}
    </div>
  );
}
