'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export interface UploadItem {
  id: string;
  name: string;
  /** In bytes. */
  size: number;
  status: 'queued' | 'uploading' | 'done' | 'error';
  /** 0 to 100. Leave out while the total is unknown. */
  progress?: number;
  /** Why it failed, and what to do: "The connection dropped. Try again." Without one, `FileUpload` says that it did not upload. */
  error?: string;
  /** A picture to show beside the name. */
  previewUrl?: string;
  /** The file itself, when it was chosen in this session. */
  file?: File;
}

export interface UseFileUploadOptions {
  /**
   * Sends one file. Report progress from 0 to 100, stop when `signal`
   * aborts, and throw an `Error` whose message can be shown to the user.
   */
  upload: (file: File, options: { onProgress: (percent: number) => void; signal: AbortSignal }) => Promise<void>;
  /** Files already stored, shown as done. */
  defaultFiles?: UploadItem[];
}

let count = 0;

/**
 * Runs the uploads for a `FileUpload`: starts each file as it is added,
 * tracks progress, and handles failure, retry and removal. Spread the
 * result on the component.
 */
export function useFileUpload({ upload, defaultFiles = [] }: UseFileUploadOptions) {
  const [files, setFiles] = useState<UploadItem[]>(defaultFiles);
  const running = useRef(new Map<string, AbortController>());
  const previews = useRef(new Map<string, string>());
  const send = useRef(upload);
  useEffect(() => { send.current = upload; });

  useEffect(() => {
    const controllers = running.current;
    const urls = previews.current;
    return () => {
      for (const controller of controllers.values()) controller.abort();
      for (const url of urls.values()) URL.revokeObjectURL(url);
    };
  }, []);

  const patch = useCallback((id: string, change: Partial<UploadItem>) => {
    setFiles((all) => all.map((item) => (item.id === id ? { ...item, ...change } : item)));
  }, []);

  const start = useCallback(async (id: string, file: File) => {
    const controller = new AbortController();
    running.current.set(id, controller);
    patch(id, { status: 'uploading', progress: 0, error: undefined });
    try {
      await send.current(file, {
        signal: controller.signal,
        onProgress: (progress) => { if (!controller.signal.aborted) patch(id, { progress }); },
      });
      if (!controller.signal.aborted) patch(id, { status: 'done', progress: 100 });
    } catch (error) {
      if (!controller.signal.aborted) {
        patch(id, { status: 'error', progress: undefined, error: error instanceof Error && error.message ? error.message : undefined });
      }
    } finally {
      if (running.current.get(id) === controller) running.current.delete(id);
    }
  }, [patch]);

  const onSelect = useCallback((chosen: File[]) => {
    const items = chosen.map((file): UploadItem => {
      const id = `upload-${(count += 1)}`;
      const previewUrl = /^image\/(png|jpe?g|webp|gif|avif|svg\+xml)$/.test(file.type) ? URL.createObjectURL(file) : undefined;
      if (previewUrl) previews.current.set(id, previewUrl);
      return { id, name: file.name, size: file.size, status: 'queued', previewUrl, file };
    });
    setFiles((all) => [...all, ...items]);
    for (const item of items) void start(item.id, item.file!);
  }, [start]);

  const onRemove = useCallback((id: string) => {
    running.current.get(id)?.abort();
    running.current.delete(id);
    const url = previews.current.get(id);
    if (url) URL.revokeObjectURL(url);
    previews.current.delete(id);
    setFiles((all) => all.filter((item) => item.id !== id));
  }, []);

  const onRetry = useCallback((id: string) => {
    const file = files.find((item) => item.id === id)?.file;
    if (file) void start(id, file);
  }, [files, start]);

  return { files, onSelect, onRemove, onRetry };
}
