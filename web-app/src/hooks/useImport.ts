import { useMutation, useQueryClient, type UseMutationResult } from "@tanstack/react-query";
import { preparePhoto } from "../letter/photos";
import type { ImportResult } from "../models/importing";
import { useServices } from "../services/ServicesContext";

export interface ImportInput {
  file: Blob;
  title: string;
  onProgress: (fraction: number) => void;
}

/** Prepares the photo, uploads it with purpose IMPORT, and reads it into a new letter. */
export function useImportPhoto(): UseMutationResult<ImportResult, Error, ImportInput> {
  const { uploads, letters } = useServices();
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ file, title, onProgress }: ImportInput) => {
      const photo = await preparePhoto(file);
      const uploadId = await uploads.upload(photo, onProgress, "IMPORT");
      return letters.importPhoto(uploadId, title);
    },
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["letters"] });
    },
  });
}
