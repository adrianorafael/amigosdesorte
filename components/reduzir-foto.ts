/** Reduz a foto no navegador para no máximo 1600 px antes de enviar (RN-14). */
export async function reduzirFoto(arquivo: File): Promise<File> {
  try {
    const bitmap = await createImageBitmap(arquivo);
    const escala = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    if (escala === 1 && arquivo.size <= 2 * 1024 * 1024) return arquivo;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * escala);
    canvas.height = Math.round(bitmap.height * escala);
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/jpeg', 0.86));
    return blob ? new File([blob], 'capa.jpg', { type: 'image/jpeg' }) : arquivo;
  } catch {
    return arquivo;
  }
}
