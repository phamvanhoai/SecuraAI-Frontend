"use client";

import Image from "next/image";
import { Minus, Plus, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import type { NotificationImageReference } from "../types/notification-image";

type PreviewImage = NotificationImageReference & { source: string };

const MIN_ZOOM = 50;
const MAX_ZOOM = 300;
const ZOOM_STEP = 25;

export function NotificationImages({
  notificationId,
  images,
}: {
  notificationId: string;
  images: NotificationImageReference[];
}) {
  const previewDialog = useRef<HTMLDialogElement>(null);
  const [preview, setPreview] = useState<PreviewImage | null>(null);
  const [zoom, setZoom] = useState(100);

  useEffect(() => {
    const dialog = previewDialog.current;
    if (preview && dialog && !dialog.open) dialog.showModal();
  }, [preview]);

  if (!images.length) return null;
  return (
    <>
      <div className="mt-3 grid max-w-3xl gap-3 sm:grid-cols-2">
        {images.map((image) => {
          const source =
            "/api/notifications/" +
            encodeURIComponent(notificationId) +
            "/images/" +
            image.index;
          return (
            <button
              key={image.index}
              type="button"
              onClick={() => {
                setZoom(100);
                setPreview({ ...image, source });
              }}
              className="border-border focus-visible:outline-brand hover:bg-neutral-soft block min-h-11 cursor-zoom-in overflow-hidden rounded-lg border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
              aria-label={"Preview image " + image.name}
            >
              <Image
                src={source}
                alt={image.name}
                width={640}
                height={400}
                unoptimized
                className="max-h-64 w-full object-contain"
              />
            </button>
          );
        })}
      </div>

      <Dialog
        dialogRef={previewDialog}
        title={preview?.name ?? "Image preview"}
        onCancel={(event) => {
          event.preventDefault();
          previewDialog.current?.close();
        }}
        onClose={() => setPreview(null)}
        className="max-h-[calc(100dvh-2rem)] w-[min(72rem,calc(100%-2rem))] overflow-y-auto"
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div
            className="flex items-center gap-2"
            aria-label="Image zoom controls"
          >
            <Button
              type="button"
              variant="secondary"
              className="size-11 px-0"
              aria-label="Zoom out"
              disabled={zoom <= MIN_ZOOM}
              onClick={() =>
                setZoom((current) => Math.max(MIN_ZOOM, current - ZOOM_STEP))
              }
            >
              <Minus aria-hidden="true" className="size-4" />
            </Button>
            <output
              className="min-w-14 text-center text-sm font-semibold tabular-nums"
              aria-live="polite"
            >
              {zoom}%
            </output>
            <Button
              type="button"
              variant="secondary"
              className="size-11 px-0"
              aria-label="Zoom in"
              disabled={zoom >= MAX_ZOOM}
              onClick={() =>
                setZoom((current) => Math.min(MAX_ZOOM, current + ZOOM_STEP))
              }
            >
              <Plus aria-hidden="true" className="size-4" />
            </Button>
          </div>
          <Button
            type="button"
            variant="secondary"
            disabled={zoom === 100}
            onClick={() => setZoom(100)}
          >
            <RotateCcw aria-hidden="true" className="size-4" />
            Reset
          </Button>
        </div>
        <div className="border-border bg-neutral-soft max-h-[calc(100dvh-14rem)] overflow-auto rounded-lg border p-2">
          {preview ? (
            <Image
              src={preview.source}
              alt={preview.name}
              width={1600}
              height={1000}
              unoptimized
              style={{ width: `${zoom}%` }}
              className="mx-auto h-auto max-w-none object-contain"
            />
          ) : null}
        </div>
        <div className="mt-4 flex justify-end">
          <Button type="button" onClick={() => previewDialog.current?.close()}>
            Close
          </Button>
        </div>
      </Dialog>
    </>
  );
}
