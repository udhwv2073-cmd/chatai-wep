// ضغط الصور في المتصفح قبل الإرسال — يحافظ على حجم LocalStorage صغيراً.
"use client";

import type { MessageAttachment } from "./types";

export type { MessageAttachment };

const MAX_INPUT_BYTES = 8 * 1024 * 1024; // 8MB قبل الضغط
export const MAX_ATTACHMENTS = 3;

/** يقرأ الصورة ويعيد ضغطها إلى JPEG بعرض أقصى 1280px */
export async function compressImage(file: File): Promise<MessageAttachment> {
  if (!file.type.startsWith("image/")) throw new Error("الملف ليس صورة.");
  if (file.size > MAX_INPUT_BYTES) throw new Error("حجم الصورة أكبر من 8MB.");

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result ?? ""));
    r.onerror = () => reject(new Error("تعذر قراءة الملف."));
    r.readAsDataURL(file);
  });

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("صورة غير صالحة."));
      i.src = dataUrl;
    });
    const maxSide = 1280;
    const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return { name: file.name, contentType: "image/jpeg", url: dataUrl };
    ctx.drawImage(img, 0, 0, w, h);
    const out = canvas.toDataURL("image/jpeg", 0.8);
    // لو الضغط لم يفد (صور صغيرة) نستخدم الأصل
    return {
      name: file.name,
      contentType: "image/jpeg",
      url: out.length < dataUrl.length ? out : dataUrl,
    };
  } catch {
    return { name: file.name, contentType: file.type, url: dataUrl };
  }
}
