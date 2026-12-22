'use client';

import { useState } from 'react';
import { ChevronLeft, ChevronRight, ZoomIn } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import type { TaskAttachmentWithUrl } from '@/types/database';

export function TaskImageGallery({
  attachments,
}: {
  attachments: TaskAttachmentWithUrl[];
}) {
  const valid = attachments.filter((a) => Boolean(a.signed_url));
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  if (valid.length === 0) return null;

  const current = activeIndex !== null ? valid[activeIndex] : null;

  return (
    <>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {valid.map((att, idx) => (
          <button
            key={att.id}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setActiveIndex(idx);
            }}
            aria-label={`Xem phóng to ảnh ${att.file_name}`}
            className="group relative aspect-video overflow-hidden rounded-xl border border-slate-200 bg-slate-100 cursor-pointer dark:border-slate-800 dark:bg-slate-800"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={att.signed_url!}
              alt={att.file_name}
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
            />
            <span className="absolute bottom-2 right-2 flex h-7 w-7 items-center justify-center rounded-lg bg-slate-900/65 text-white opacity-0 transition-opacity group-hover:opacity-100">
              <ZoomIn className="h-3.5 w-3.5" />
            </span>
          </button>
        ))}
      </div>

      <Dialog
        open={activeIndex !== null}
        onOpenChange={(open) => {
          if (!open) setActiveIndex(null);
        }}
      >
        <DialogContent className="max-w-4xl p-3 sm:p-5 bg-slate-950 text-white border-slate-800">
          <DialogTitle className="text-sm font-medium text-slate-200 truncate pr-8">
            {current?.file_name} ({(activeIndex ?? 0) + 1}/{valid.length})
          </DialogTitle>
          {current?.signed_url ? (
            <div className="relative flex items-center justify-center min-h-[260px] max-h-[75vh]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={current.signed_url}
                alt={current.file_name}
                className="max-h-[72vh] w-auto max-w-full rounded-lg object-contain"
              />

              {valid.length > 1 ? (
                <>
                  <Button
                    type="button"
                    variant="secondary"
                    size="icon"
                    aria-label="Ảnh trước"
                    onClick={() =>
                      setActiveIndex((prev) =>
                        prev === null ? 0 : (prev - 1 + valid.length) % valid.length
                      )
                    }
                    className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-slate-900/80 text-white hover:bg-slate-800"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="icon"
                    aria-label="Ảnh tiếp theo"
                    onClick={() =>
                      setActiveIndex((prev) =>
                        prev === null ? 0 : (prev + 1) % valid.length
                      )
                    }
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-slate-900/80 text-white hover:bg-slate-800"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </Button>
                </>
              ) : null}
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
